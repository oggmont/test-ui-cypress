# test-ui-cypress

End-to-end tests of the **Runlist web UI** ([ui-react-runlist](https://github.com/oggmont/ui-react-runlist)) in **Cypress 16**, on **Chrome only**, built from the test design [UI-Test-Design.md](https://github.com/oggmont/design-system-runlist/blob/main/UI-Test-Design.md) of [design-system-runlist](https://github.com/oggmont/design-system-runlist).

Every case of the design (§11 and §12, **256 cases**, 268 tests) has a test, named after its ID (`UT-SONG-02-H1 Search as you type`) and tagged with its priority, category and area. Page objects hold every locator; tests read like the design's tables.

> **Dev only.** The suite runs against the local Docker stack (UI `:5173`, API `:8081`) or a throwaway stack inside a GitHub Actions runner. It refuses to start if any URL points anywhere else, so prod (GCP, free tier, real data) is never touched.

## Contents

- [Quick start](#quick-start)
- [What's in it](#whats-in-it)
- [Running](#running)
- [CI (GitHub Actions)](#ci-github-actions)
- [Project layout](#project-layout)
- [Documentation](#documentation)

## Quick start

Needs Node.js 22.12+ ([.nvmrc](.nvmrc)), Google Chrome and Docker, with the three app repositories cloned next to this one (`../db-postgresql-runlist`, `../restapi-spring-runlist`, `../ui-react-runlist`).

```bash
make install      # npm ci (also downloads the Cypress binary once)
make env          # .env from .env.example (+ the seed admin from ../restapi-spring-runlist/.env)
make stack-up     # start the dev stack in Docker, or reuse the one that's running
make smoke        # p1: the happy path of every flow, headless Chrome (~2 min)
make test         # everything but the opt-in groups (~20 min)
make test-headed  # the same in a visible Chrome window
make open         # the Cypress app: pick a spec, watch it, time-travel through each step
make report       # Allure report of the last run → reports/allure-report/index.html
```

`make help` lists every command. [docs/RUNNING.md](docs/RUNNING.md) explains them.

## What's in it

| Concern         | Choice                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runner          | **Cypress 16**, Chrome only (`config.browsers` is filtered to Chrome; headless in `cypress run`, headed with `--headed` or `cypress open`)        |
| Locators        | **Testing Library** (`@testing-library/cypress`): role + accessible name, label, then text inside a located container. No CSS classes, no testids |
| Design pattern  | **Page objects** ([cypress/pages](cypress/pages)): one per screen, plus shared components (header, toast, song table, cards, add menu, dialogs)   |
| Test data       | Created per run and per test **through the API** in Node tasks; every user the run creates is **deleted** (after each test, and at the end)       |
| Login           | **Fast login** (§5.4): a new refresh token from the API, put into `sessionStorage` before the app starts. Only Login and Sign up use the forms    |
| Network         | `cy.intercept`: `req.destroy()` for real network failures (status 0), canned JSON for the `mock` cases                                            |
| Chrome DevTools | `cypress-real-events` (real keys, hover, double click) and CDP for clipboard permission and a real **new tab** (UT-AUTH-03-U1)                    |
| Selection       | `@cypress/grep` tags (`@p1`, `@auth`, `@intercept`…), driven by `PRIORITY`, `AREA`, `TAGS`, `CASE`…; specs without a match aren't even opened     |
| Accessibility   | **axe-core** injected into the page (UT-A11Y-01)                                                                                                  |
| Reports         | **Allure 3**, JUnit XML, screenshots of failures, optional video, and a Markdown summary with a **quality gate** that knows the known issues      |
| CI              | GitHub Actions, **manual only**, free tier: the whole dev stack in the runner, optional **parallel shards** with `cypress-split` (no paid cloud)  |
| Quality         | ESLint (+ `eslint-plugin-cypress`), Prettier, actionlint; a **coverage check** that every design case has a test and every test is tagged right   |

Where the UI differs from the design, the tests still assert the design, carry the tags `@known-issue` and `@F-nn`, and are listed in [docs/FINDINGS.md](docs/FINDINGS.md). Their failure doesn't fail the run, and their passing does ("fixed? remove the tag"). The suite found seven such differences; six have been fixed in the UI, one (F-03) is open.

## Running

| Command                    | What runs                                                                |
| -------------------------- | ------------------------------------------------------------------------ |
| `make smoke`               | `@p1`: every H1                                                          |
| `make regression`          | `@p1` + `@p2`: what every UI build should pass                           |
| `make test`                | everything but `prodimage` and `seed`                                    |
| `make full`                | everything (needs `make stack-up-prod` and the admin password in `.env`) |
| `make area AREA=fav`       | one area                                                                 |
| `make one CASE=UT-PL-04`   | one flow or case by ID prefix (`HEADED=--headed` to watch)               |
| `make tags TAGS=intercept` | by tag                                                                   |
| `make pipeline`            | the CI pipeline on this machine: checks, stack, tests, report, gate      |

More in [docs/RUNNING.md](docs/RUNNING.md).

## CI (GitHub Actions)

[.github/workflows/ui-tests.yml](.github/workflows/ui-tests.yml) runs **only when started by hand**: **Actions → UI tests → Run workflow**, or

```bash
gh workflow run ui-tests.yml                         # everything but prodimage
gh workflow run ui-tests.yml -f priority=p1          # smoke
gh workflow run ui-tests.yml -f shards=3             # 3 runners in parallel
gh run watch                                         # follow it
```

Each runner checks out the database, API and UI repositories, builds them in Docker, and tests `http://localhost:5173` inside the runner. That's dev, never prod. Step-by-step instructions, every input, the free-tier budget and how to read the results: [docs/CI.md](docs/CI.md).

## Project layout

```
cypress.config.js           Chrome only, timeouts, reporters, selection, plugins (split, grep, allure)
cypress/
├── e2e/<area>/ut-*.cy.js   one spec per flow, one test per design case
├── pages/
│   ├── screens.js          page objects: login, signup, home, songs, discover, playlist, profile, not found
│   └── components.js       header, tab bar, toast, song table, card list, add menu, dialogs
├── support/                browser side: global hooks, commands (fastLogin, atPath, CDP), API helpers,
│                           network blocks and mocks, axe, viewports
└── tasks/                  Node side: dev-only guard, API client, test users, run data, selection
scripts/                    dev-stack.sh, pipeline.sh, coverage.js, results-summary.js
docs/                       RUNNING, CI, ARCHITECTURE, WRITING-TESTS, FINDINGS, COVERAGE
```

## Documentation

| Document                                       | For                                                                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [docs/RUNNING.md](docs/RUNNING.md)             | Running locally: stack, selection, headless / headed / interactive, reports, cleanup, troubleshooting |
| [docs/CI.md](docs/CI.md)                       | The GitHub Actions pipeline: how to start it, inputs, shards, free tier, results, act                 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)   | How the suite is built and why: data, login, locators, cleanup, the dev guard                         |
| [docs/WRITING-TESTS.md](docs/WRITING-TESTS.md) | Adding or changing a test: naming, tags, page objects, data, rules                                    |
| [docs/FINDINGS.md](docs/FINDINGS.md)           | Where the UI differs from the design, with causes and proposed fixes                                  |
| [docs/COVERAGE.md](docs/COVERAGE.md)           | Every design case and its spec (generated: `make coverage`)                                           |
