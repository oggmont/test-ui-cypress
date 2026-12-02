// ESLint: recommended JS rules, Cypress rules for the specs and support code, Prettier for format.
import js from '@eslint/js';
import globals from 'globals';
import pluginCypress from 'eslint-plugin-cypress';
import prettier from 'eslint-config-prettier';

export default [
  { ignores: ['node_modules/', 'reports/', 'stack/'] },
  js.configs.recommended,
  {
    files: ['cypress.config.js', 'cypress/tasks/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['cypress/e2e/**/*.js', 'cypress/support/**/*.js', 'cypress/pages/**/*.js'],
    ...pluginCypress.configs.recommended,
    languageOptions: {
      globals: { ...globals.browser, ...globals.mocha, cy: 'readonly', Cypress: 'readonly', expect: 'readonly' },
    },
    rules: {
      ...pluginCypress.configs.recommended.rules,
      // Waits are for conditions (§4.7). The few fixed waits (toast timing, "no reload within 10 s",
      // the rate limiter) are the assertion itself, and each says so.
      'cypress/no-unnecessary-waiting': 'warn',
    },
  },
  prettier,
];
