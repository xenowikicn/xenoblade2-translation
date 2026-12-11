import fsp from 'node:fs/promises'
import path from 'node:path'
import ProgressBar from 'progress'
import Database from 'better-sqlite3'
import { languages, type Language } from '../src/share'

// The dump ships as JSON under data/; BDAT_DUMP_DIR is for trying a fresher unpack without
// touching the committed data.
const dumpDir = path.resolve(process.env.BDAT_DUMP_DIR ?? 'data')
const databaseFile = path.resolve(process.cwd(), 'dist/data.db')
const textColumn = 'name'

type BdatTable = {
  schema: { name: string; type: number }[]
  rows: ({ $id: number } & Record<string, unknown>)[]
}

const assertDumpExists = async () => {
  const exists = await fsp.stat(dumpDir).then(
    () => true,
    () => false,
  )
  if (!exists) {
    throw new Error(`bdat dump not found at ${dumpDir}, set BDAT_DUMP_DIR to an unpacked s2e dump`)
  }
}

const collectTables = async (languageRoot: string) => {
  const tables = new Map<string, string>()
  const walk = async (dir: string) => {
    for (const entry of await fsp.readdir(dir, { withFileTypes: true })) {
      const entryPath = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(entryPath)
      } else if (entry.name.endsWith('.json')) {
        tables.set(path.basename(entry.name, '.json'), entryPath)
      }
    }
  }
  await walk(languageRoot)
  return tables
}

// Rows from all languages merge on (file, id), so a table present in only some languages would
// silently hide those rows from the other languages' search results. Reject the dump up front.
const assertSameTables = (tablesByLanguage: Map<Language, Map<string, string>>) => {
  const referenceTables = tablesByLanguage.get(languages[0])!
  for (const [language, tables] of tablesByLanguage) {
    const missing = [...referenceTables.keys()].filter((table) => !tables.has(table))
    const unexpected = [...tables.keys()].filter((table) => !referenceTables.has(table))
    if (missing.length || unexpected.length) {
      throw new Error(`${language} table set differs from ${languages[0]}: ${missing.length} missing, ${unexpected.length} unexpected`)
    }
  }
}

const readLocalizedRows = async (tableFile: string) => {
  const table: BdatTable = JSON.parse(await fsp.readFile(tableFile, 'utf-8'))
  if (!table.schema.some((column) => column.name === textColumn)) {
    throw new Error(`${tableFile} has no ${textColumn} column to index`)
  }
  return new Map(table.rows.map((row) => [row.$id, String(row[textColumn] ?? '')]))
}

const main = async () => {
  await assertDumpExists()
  const tablesByLanguage = new Map<Language, Map<string, string>>()
  for (const language of languages) {
    tablesByLanguage.set(language, await collectTables(path.join(dumpDir, language)))
  }
  assertSameTables(tablesByLanguage)
  const tableNames = [...tablesByLanguage.get(languages[0])!.keys()].sort()

  await fsp.mkdir(path.dirname(databaseFile), { recursive: true })
  await fsp.rm(databaseFile, { force: true })
  const db = new Database(databaseFile)
  db.exec(`
    CREATE TABLE ms (
      file TEXT,
      id INTEGER,
      ${languages.map((language) => `${language} TEXT`).join(', ')},
      PRIMARY KEY(file, id))
  `)

  const insertRow = db.prepare(`
    INSERT INTO ms (file, id, ${languages.join(', ')})
    VALUES ($file, $id, ${languages.map((language) => `$${language}`).join(', ')})
  `)
  const bar = new ProgressBar('[:bar] :rate/s :percent :current/:total :etas :elapseds', {
    total: tableNames.length,
  })

  for (const tableName of tableNames) {
    const rowsById = new Map<number, Partial<Record<Language, string>>>()
    for (const language of languages) {
      const rows = await readLocalizedRows(tablesByLanguage.get(language)!.get(tableName)!)
      for (const [id, text] of rows) {
        const texts = rowsById.get(id) ?? {}
        texts[language] = text
        rowsById.set(id, texts)
      }
    }
    const insertTable = db.transaction((entries: [number, Partial<Record<Language, string>>][]) => {
      for (const [id, texts] of entries) {
        insertRow.run({ file: tableName, id, ...texts })
      }
    })
    insertTable([...rowsById.entries()])
    bar.tick()
  }
  db.close()
}

main()
