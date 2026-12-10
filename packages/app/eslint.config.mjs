import withNuxt from './.nuxt/eslint.config.mjs'
import prettierRecommended from 'eslint-plugin-prettier/recommended'

export default withNuxt(prettierRecommended, {
  rules: {
    'vue/block-lang': ['error', { script: { lang: ['ts', 'tsx'] } }],
    'vue/multi-word-component-names': 'off',
    'vue/component-name-in-template-casing': ['warn', 'PascalCase', { registeredComponentsOnly: false }],
    'vue/v-on-event-hyphenation': ['warn', 'always', { autofix: true }],
    'vue/attribute-hyphenation': ['warn', 'always'],
    'vue/no-unused-vars': ['warn', { ignorePattern: '^_' }],
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
})
