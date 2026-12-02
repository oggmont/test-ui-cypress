# Architecture

How the suite is built, and why. The rules come from [UI-Test-Design.md](https://github.com/oggmont/design-system-runlist/blob/main/UI-Test-Design.md) §3–§9. This page says how they're met in Cypress.

## Two halves: Node and the browser

Cypress runs test code in the browser and plugin code in Node. The suite uses both on purpose:

| Side    | Where                                                                                      | Holds                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Node    | [cypress/tasks/](../cypress/tasks)                                                         | The dev guard, the API client, the test users with their API sessions, the run's data, the selection, the results file |
| Browser | [cypress/support/](../cypress/support), [pages/](../cypress/pages), [e2e/](../cypress/e2e) | Tests, page objects, commands; they reach Node through `cy.task`                                                       |

`cypress run` keeps one Node process for all specs, so the run's data is created once (on the first `run:data` task) and shared by every spec. API tokens and passwords of the API sessions stay in Node. The page only ever gets a refresh token through fast login, which the app would get from a real login too.

## Dev only

[cypress/tasks/env.js](../cypress/tasks/env.js) reads `UI_URL`, `API_URL` and `PROD_IMAGE_URL` (environment, then `.env`) and throws when the config loads if any host isn't on the local machine or the Docker network. Every API request checks its URL again. `scripts/dev-stack.sh` has its own copy of the check. In CI, the URLs are fixed to the runner's `localhost`.

## Test data (§5)

- **Run data** ([run-data.js](../cypress/tasks/run-data.js)): the catalog (`{t1}`…`{t5}` from Abbey Road, `{t_many}`, `{q_many}`), the fixture users (`owner` Ana García, `fan`, `stranger`, `editor`, `viewer`) and playlists (`pl_private`, `pl_public`, `pl_fanned`, `pl_empty`, `pl_shared`). It is created through the API and is **read-only** for every test.
- **Fresh users** (`fresh()`, `fresh2()`): a new user for one test. Every case that changes something works on fresh users. Where the design lets a case change a fixture (`stranger` owning a playlist, `fan` favoriting one), the suite uses a fresh user in that role instead, so fixtures really stay read-only.
- **Arrangements** (`api.playlist`, `api.favorite`, `api.fill`, `api.touch`, `api.rename`, `api.fiveFavorites`, `api.playlistsUpTo`…) build a case's state through the API (§5.3), never by clicking through other screens.
- **Polling the API** (`until(getter, predicate)`): after a UI action, its request may still be in flight. `until` re-reads the API until the state holds. It's a condition wait, never a fixed sleep.

## Cleanup

Every user the suite signs up is in a registry in Node, from **before** its sign-up request: a sign-up that times out on the test's side may still be created by a slow API, so only a definite refusal (4xx) takes it off the list. Deleting one that was never created is harmless (its login answers 401). A global `afterEach` deletes the test's own users (`DELETE /me` cascades), passed or failed; form sign-ups are logged into and deleted too. `after:run` deletes the fixture users and anything left over. `experimentalInteractiveRunEvents` makes that happen in `cypress open` as well. `make leftovers` and `make sweep` handle runs that were killed before the end, and CI runs `leftovers` after the tests.

## Fast login (§5.4)

`cy.fastLogin(user, path)` asks Node for a refresh token nobody has used and calls `cy.visit(path, { onBeforeLoad })`, which puts it into `sessionStorage['runlist.refresh_token']` before the app's code runs. The app starts signed in on the first page load. Refresh tokens are single use, so the suite never uses `cy.session` or saved storage: replaying a token makes the API revoke the whole session. Cypress's test isolation clears storage between tests anyway.

Node logs each user in once per 10 minutes for its own API calls and hands the refresh token of that same session to the first fast login. That saves one bcrypt check on the API per test.

## Locators (§7)

- **Testing Library** queries (`findByRole`, `findByLabelText`) by role and accessible name. They leave out what's hidden from assistive tech, so the header nav and the phone tab bar never mix, and an open modal hides the page behind it, as it does for a screen reader.
- Text without a role (a badge, a meta line, a count) is read with `cy.contains` **inside a located container** (a region, a list item, a dialog, a row), or by its place next to a located element (the badge is the line above the `h1`).
- **No CSS classes** (CSS Modules hash them per build) and **no `data-testid`**: the UI's `main` has none, and design §7 locates everything by role. (The TestCafe suite proposed testids for ui-react-runlist; this suite doesn't need them.)
- Every locator lives in a page object. Tests never write a selector.

### Page objects

[screens.js](../cypress/pages/screens.js) has one object per screen (S1–S8 and not found). [components.js](../cypress/pages/components.js) has the parts several screens share: `header`, `guestHeader`, `tabBar`, `toast`, `SongTable`, `CardList`, `AddMenu`, `PlaylistFormDialog`, `replaceDialog`, `loginPrompt`, `discardDialog`. Getters return Cypress chains to assert on; actions do what a person does.

Reads that turn elements into data (`titles()`, `cards()`, `list()`, `status()`) are built on two custom **queries**, `mapTo` and `derive` ([commands.js](../cypress/support/commands.js)). Unlike `.then()`, a query re-runs until the assertion after it passes, so `songs.titles().should('include', 'Something')` waits for the list to update.

## Network (§8)

- `block(matcher)` → `cy.intercept(matcher, req => req.destroy())`: the app's `fetch` rejects as if the connection dropped (status 0), until `unblock()`. Pass `method` to block a write without breaking the page's reads.
- `mockJson(matcher, body)`: canned answers for the `mock` cases (empty lists, the stale-build chunk `404`).
- Both live for one test and survive reloads.

## Chrome specifics

The suite runs on Chrome only, so it uses Chrome DevTools where a person's browser would differ from a simulation:

- `cypress-real-events`: real key presses (Tab, Enter, Esc, arrows), hover (the toast's pause) and a real double click (UT-FAV-01-H4).
- `Browser.grantPermissions` for the clipboard (UT-PL-04). A real click focuses the page, which the Clipboard API needs.
- `Target.createTarget` for a real **new tab** with its own `sessionStorage` (UT-AUTH-03-U1).

## Selection

Each test carries static tags: priority, category, area (on the `describe`), and the special ones (`@intercept`, `@mock`, `@phone`, `@prodimage`, `@seed`, `@known-issue`, `@F-nn`…). [selection.js](../cypress/tasks/selection.js) turns `PRIORITY`/`AREA`/`TAGS`/… into a `@cypress/grep` tag expression, adds `-@prodimage` and `-@seed` unless they're enabled, and pre-filters the spec files with the same expression, using `find-test-names` (the parser `@cypress/grep` uses). `cypress-split` then shares the remaining specs out among the CI shards. `cypress-on-fix` lets the plugins that listen to `after:spec` / `after:run` (Allure, split, the suite's cleanup) coexist, because Cypress alone keeps only the last listener.

Tags must be literal in the test's options, not in a variable, or the static parser can't see them. `scripts/coverage.js` checks the tag rules on every run of `make coverage` and in CI.

## Known issues and the quality gate

Cypress 16 no longer lets a test turn its own failure into a pass, so known issues are handled outside the run. A test tagged `@known-issue @F-nn` fails normally. [results-summary.js](../scripts/results-summary.js) reads `reports/results*.json` (one row per test, with tags, written in `after:run`) and:

- counts a failed known issue as expected, and a passing one as "fixed?" (a failure of the gate), except for intermittent findings (F-05 depends on generated usernames);
- fails on any other failure;
- with `KNOWN_ISSUES=fail`, fails on known issues too.

## Reports

Allure 3 (`allure-cypress`), JUnit (`mocha-junit-reporter` through `cypress-multi-reporters`), the spec reporter in the terminal, failure screenshots, optional videos, and the Markdown summary (also on the GitHub run page).
