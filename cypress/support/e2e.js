/**
 * Loaded before every spec. Global setup and the hooks every test shares:
 *
 *   before      the run's data (fixture users and playlists, created once per run in Node)
 *   afterEach   delete the users the test created (passed or failed)
 *
 * Storage, cookies and the page are reset between tests by Cypress (testIsolation), so a
 * session never leaks from one test into the next.
 */
import '@testing-library/cypress/add-commands';
import 'cypress-real-events';
import 'allure-cypress';
import { register as registerGrep } from '@cypress/grep';
import { configure } from '@testing-library/cypress';
import { loadRunData } from './data.js';
import './commands.js';

// PRIORITY, AREA, TAGS, CASE… → @cypress/grep (see cypress/tasks/selection.js).
registerGrep();

// Testing Library waits as long as Cypress does.
configure({ asyncUtilTimeout: Cypress.config('defaultCommandTimeout') });

before(() => {
  loadRunData();
});

afterEach(() => {
  cy.task('test:cleanup', null, { log: false, timeout: 60_000 });
});
