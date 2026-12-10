import fs from 'node:fs'
import path from 'node:path'
import { defineNuxtConfig } from 'nuxt/config'
import Aura from '@primeuix/themes/aura'

const localeDir = 'i18n/locales'
const locales = fs.readdirSync(localeDir).map((file) => ({
  code: path.basename(file, '.ts'),
  file,
}))

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  app: {
    head: {
      htmlAttrs: { class: 'p-dark' },
    },
  },
  runtimeConfig: {
    dbPath: '../bdat/dist/data.db', // dev path
  },
  modules: ['@nuxt/eslint', '@nuxtjs/i18n', '@primevue/nuxt-module', '@nuxtjs/tailwindcss', '@vueuse/nuxt'],
  css: ['primeicons/primeicons.css'],
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
  },
  i18n: {
    langDir: 'locales',
    locales,
    defaultLocale: 'en',
    detectBrowserLanguage: { useCookie: false },
  },
  primevue: {
    options: {
      theme: {
        preset: Aura,
        options: {
          // The app is dark-only, so `<html>` permanently carries the dark selector.
          darkModeSelector: '.p-dark',
          cssLayer: { name: 'primevue', order: 'tailwind-base, primevue, tailwind-utilities' },
        },
      },
    },
  },
})
