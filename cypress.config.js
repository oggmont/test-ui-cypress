/**
 * Cypress configuration. Chrome only; headless with `cypress run` (make test), a visible window
 * with `--headed` (make test-headed) or the interactive app (make open).
 * Every setting is an environment variable (or .env): see .env.example and docs/RUNNING.md.
 *
 * Selection (all optional, combined with AND; lists are comma-separated, OR inside one):
 *   PRIORITY=p1|p1,p2   AREA=auth,home   CATEGORY=happy,failure   TAGS=intercept
 *   EXCLUDE_TAGS=mock   CASE=UT-AUTH-01 (an ID prefix)
 * Opt-in groups, off unless enabled: PRODIMAGE=true (needs `make stack-up-prod`), SEED=true
 * (needs APP_ADMIN_USERNAME / APP_ADMIN_PASSWORD).
 */
import { defineConfig } from 'cypress';
import cypressOnFix from 'cypress-on-fix';
import cypressSplit from 'cypress-split';
import { plugin as grepPlugin } from '@cypress/grep/plugin';
import { allureCypress } from 'allure-cypress/reporter';
import { env } from './cypress/tasks/env.js'; // also refuses any non-dev URL
import { registerTasks } from './cypress/tasks/index.js';
import { selectionFromEnv, selectedSpecs } from './cypress/tasks/selection.js';

const CI = Boolean(process.env.CI);

export default defineConfig({
  projectId: null,
  reporter: 'cypress-multi-reporters',
  reporterOptions: {
    reporterEnabled: 'spec, mocha-junit-reporter',
    mochaJunitReporterReporterOptions: {
      mochaFile: 'reports/junit/results-[hash].xml',
      testCaseSwitchClassnameAndName: false,
    },
  },
  screenshotsFolder: 'reports/screenshots',
  videosFolder: 'reports/videos',
  downloadsFolder: 'reports/downloads',
  trashAssetsBeforeRuns: true,
  // Videos of the run (VIDEO=true); screenshots of failures are always taken.
  video: process.env.VIDEO === 'true',
  screenshotOnRunFailure: true,

  // Waits for conditions, never sleeps (§4.7). A cold dev server can take a while on the first page.
  defaultCommandTimeout: 10_000,
  requestTimeout: 15_000,
  responseTimeout: 30_000,
  pageLoadTimeout: 60_000,
  // RETRIES=1 retries a failed test once in `cypress run` (flaky checks show up in the summary).
  retries: { runMode: Number(process.env.RETRIES || 0), openMode: 0 },

  viewportWidth: 1280,
  viewportHeight: 800,

  // Public values for the browser side (Cypress.expose). Secrets (the admin password) stay in Node.
  expose: {
    UI_URL: env.UI_URL,
    API_URL: env.API_URL,
    PROD_IMAGE_URL: env.PROD_IMAGE_URL,
    grepOmitFiltered: true,
  },

  e2e: {
    baseUrl: env.UI_URL,
    specPattern: 'cypress/e2e/**/*.cy.js',
    supportFile: 'cypress/support/e2e.js',
    // A new, empty page and storage for every test: a session never leaks into the next (§4.2).
    testIsolation: true,
    // before:run / after:run in `cypress open` too, so interactive runs clean up after themselves.
    experimentalInteractiveRunEvents: true,
    // Interactive: run every spec from the sidebar, as in CI.
    experimentalRunAllSpecs: true,

    setupNodeEvents(cypressOn, config) {
      // Several plugins listen to after:spec / after:run; Cypress alone keeps only the last one.
      const on = cypressOnFix(cypressOn);

      // Chrome only (§3): the browser list of `cypress open` and `--browser` accept nothing else.
      config.browsers = config.browsers.filter((b) => b.family === 'chromium' && b.name === 'chrome');
      if (!config.browsers.length) throw new Error('Google Chrome is not installed: this suite runs on Chrome only.');
      on('before:browser:launch', (browser, launchOptions) => {
        launchOptions.args.push('--lang=en-US', '--disable-search-engine-choice-screen', '--no-first-run');
        if (CI) launchOptions.args.push('--disable-dev-shm-usage');
        return launchOptions;
      });

      registerTasks(on);

      // Selection: PRIORITY/AREA/… → a grep tag expression, and only the specs that have a match.
      // `--expose grep=…` / `--expose grepTags=…` on the command line win over the variables.
      const selection = selectionFromEnv();
      if (config.expose.grepTags) selection.grepTags = String(config.expose.grepTags);
      if (config.expose.grep) selection.grep = String(config.expose.grep);
      config.expose.grepTags = selection.grepTags;
      config.expose.grep = selection.grep;
      const { specs, count } = selectedSpecs(selection);
      if (config.isTextTerminal) {
        // `cypress run`: open only the selected specs (an empty list would run everything).
        config.specPattern = specs.length ? specs : ['cypress/e2e/__nothing_selected__.cy.js'];
        console.log(
          `\x1b[34m[runlist]\x1b[0m selection: ${selection.describe} → ${count} tests in ${specs.length} specs`,
        );
      }
      grepPlugin(config);

      // SPLIT=n SPLIT_INDEX=i: this machine runs its share of the selected specs (CI shards).
      cypressSplit(on, config);

      allureCypress(on, config, {
        resultsDir: 'reports/allure-results',
        environmentInfo: {
          UI_URL: env.UI_URL,
          API_URL: env.API_URL,
          run: env.RUN,
          selection: selection.describe,
          knownIssues: env.KNOWN_ISSUES,
        },
      });

      return config;
    },
  },
});
