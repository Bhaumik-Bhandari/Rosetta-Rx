/** @file server/eslint.config.js - Enables basic ESLint checks for server modules and tests. @explain The config checks modern JavaScript syntax and catches unused names and undefined variables. Node and Jest globals are declared for the server test files. @dependsOn ESLint @usedBy npm run lint --workspace server @contract none @status real */
export default [{
  files: ['**/*.js'],
  languageOptions: {
    ecmaVersion: 'latest', sourceType: 'module',
    globals: {
      process: 'readonly', console: 'readonly', Buffer: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly',
      beforeAll: 'readonly', afterAll: 'readonly', beforeEach: 'readonly', describe: 'readonly', it: 'readonly', expect: 'readonly',
    },
  },
  rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_|next$', varsIgnorePattern: '^(?:_|randomUUID|prescriptions)$' }], 'no-undef': 'error' },
}];
