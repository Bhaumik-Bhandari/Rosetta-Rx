/** @file client/eslint.config.js - Enables basic ESLint checks for client JavaScript and JSX. @owner A @author A (written with ChatGPT during the foundation task) @explain The client lint command checks syntax and common JavaScript mistakes without adding a separate React lint package. Browser and module globals are listed explicitly. @dependsOn ESLint @usedBy npm run lint --workspace client @contract none @status real */
export default [{
  ignores: ['dist/**'],
}, {
  files: ['**/*.{js,jsx}'],
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
    globals: {
      window: 'readonly', document: 'readonly', navigator: 'readonly', console: 'readonly', Headers: 'readonly',
      crypto: 'readonly', fetch: 'readonly', FormData: 'readonly', URL: 'readonly', Blob: 'readonly',
      setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly',
    },
  },
  rules: {
    'no-unused-vars': 'off',
    'no-undef': 'error',
  },
}];
