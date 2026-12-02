# Running the suite

Everything runs on **this machine against the local dev stack**, in **Chrome**. Nothing here can reach prod: the suite checks `UI_URL`, `API_URL` and `PROD_IMAGE_URL` when it starts and refuses any host that isn't `localhost`, `127.0.0.1`, `::1`, the Docker network names (`music-ui`, `music-ui-prod`, `music-api`) or `host.docker.internal`.

## 1. Once

```bash
nvm use            # Node from .nvmrc (22.12+ works)
make install       # npm ci; the Cypress binary is downloaded once to its cache folder
make env           # .env from .env.example; copies APP_ADMIN_* from ../restapi-spring-runlist/.env (not shown)
```

Google Chrome must be installed. The suite runs on Chrome only: `cypress open` lists only Chrome, and `--browser` accepts nothing else.

npm 11 asks before running install scripts. `package.json` → `allowScripts` approves the two that are needed (`cypress` downloads its binary, `esbuild` its platform build). After upgrading either, approve the new version: `npm install-scripts approve cypress esbuild`.

## 2. The dev stack

The app's three repositories, cloned next to this one, run in Docker:

| Command              | What it does                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| `make stack-up`      | Starts what isn't running: PostgreSQL, the API (`:8081`), the UI dev server (`:5173`). Waits until both answer. |
| `make stack-up-prod` | Also the UI's production image (nginx, `:8082`) for the `prodimage` cases                                       |
| `make stack-status`  | The containers and what answers                                                                                 |
| `make stack-down`    | Stops them (the data volume stays)                                                                              |

`DB_REPO`, `API_REPO` and `UI_REPO` point at other clones. The script never resets the database: the suite doesn't need a clean one (§3).

## 3. Headless, headed or interactive

| Command            | Chrome           | Use it for                                                                                                          |
| ------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `make test`        | headless         | the full run, what CI does                                                                                          |
| `make test-headed` | a visible window | watching a run                                                                                                      |
| `make open`        | the Cypress app  | writing and debugging: pick a spec, re-run on save, time-travel through every command, inspect the DOM of each step |

Any `make` target that runs tests also takes `HEADED=--headed` where it makes sense (`make one CASE=UT-PL-04 HEADED=--headed`). With npm: `npm test`, `npm run test:headed`, `npm run open`. Plain Cypress works too: `npx cypress run --browser chrome --spec cypress/e2e/auth/ut-auth-01-log-in.cy.js`.

## 4. Choosing what runs

Variables (in the environment or `.env`), combined with AND. Inside one variable, commas mean OR.

| Variable       | Example                             | Selects                                                                           |
| -------------- | ----------------------------------- | --------------------------------------------------------------------------------- |
| `PRIORITY`     | `p1`, `p1,p2`                       | by priority (§9): p1 = every H1, p3 = slow / special setup                        |
| `AREA`         | `auth,home`                         | by area: `auth sign nav home song add cre disc pl edit fav prof role resp a11y x` |
| `CATEGORY`     | `failure`                           | `happy unauth invalid empty notfound role limit stale failure`                    |
| `TAGS`         | `intercept`, `phone`                | tests with any of these tags                                                      |
| `EXCLUDE_TAGS` | `mock,known-issue`                  | leaves these out                                                                  |
| `CASE`         | `UT-AUTH-01`, `UT-PL-04-H1;UT-X-03` | by ID prefix (a prefix also matches longer IDs: `UT-SONG-02-H1` includes `-H10`)  |
| `PRODIMAGE`    | `true`                              | also the `prodimage` cases (needs `make stack-up-prod`)                           |
| `SEED`         | `true`                              | also the `seed` cases (needs `APP_ADMIN_PASSWORD`; they only read)                |

The Make targets wrap the usual ones: `make smoke`, `make regression`, `make full`, `make area AREA=…`, `make one CASE=…`, `make tags TAGS=…`, `make category CATEGORY=…`.

The run starts by printing what it selected, e.g. `selection: p1, without prodimage, seed → 35 tests in 33 specs`. Spec files without a selected test aren't opened at all. `@cypress/grep` syntax also works directly: `npx cypress run --browser chrome --expose grepTags="@fav+@limit"`.

Other settings: `KNOWN_ISSUES=fail` (known differences fail the gate), `RETRIES=1` (retry a failed test once), `VIDEO=true` (record the run).

## 5. Results

| Where                        | What                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------- |
| the terminal                 | Cypress's spec reporter, then `[runlist]` lines: run ID, selection, cleanup       |
| `make summary`               | Markdown summary of the last run + the quality gate (exit 1 on a real failure)    |
| `make report` / `make serve` | Allure 3 HTML report in `reports/allure-report` (steps, screenshots, axe results) |
| `reports/screenshots/`       | a screenshot of every failure                                                     |
| `reports/junit/`             | JUnit XML, one file per spec                                                      |
| `reports/results.json`       | one row per test: state, tags, known issues, first error line                     |
| `reports/run-data.json`      | the run's ID, fixture users and playlists                                         |

**Known issues.** A test tagged `@known-issue @F-nn` asserts the design where the UI differs ([FINDINGS.md](FINDINGS.md)). Cypress reports it as failed. The summary lists it under "Known issues", and it doesn't fail the gate. If it starts passing, the gate fails with "fixed?", and you remove its tags.

## 6. Cleanup

Each run creates its own users (`t<run>.owner`, `t<run>.f12`…; `<run>` is 6 hex characters) and deletes them:

- after **every test**, the users that test created (fresh users and sign-ups through the form), passed or failed;
- at the **end of the run** (`after:run`, also in `cypress open` when you close it), the fixture users and anything left.

`DELETE /me` cascades to their playlists and favorites. The seed's data (its admin account and that account's playlists) is only ever read.

A run you **interrupt** (Ctrl+C, closing the terminal, killing the process, or piping the output into `head`) skips the final cleanup. To check and clean:

```bash
make leftovers     # counts t<6 hex>.* users in the dev database (read-only)
make sweep         # deletes them (dev database only; also other e2e suites' leftovers)
```

## 7. Troubleshooting

| Problem                                                           | Fix                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UI_URL=… is not the local dev stack`                             | The guard. Point the URLs at localhost or the Docker names; never at prod.                                                                                                                                                                                           |
| `The UI doesn't answer at http://localhost:5173`                  | `make stack-up`, then `make stack-status`.                                                                                                                                                                                                                           |
| `Google Chrome is not installed`                                  | Install Chrome; the suite doesn't run elsewhere.                                                                                                                                                                                                                     |
| The first tests time out, later ones pass                         | A cold dev server or API: the first page and the first logins are slow. Run again, or `make smoke` once to warm up.                                                                                                                                                  |
| `cy.task('run:data') failed … Unexpected catalog`                 | The database isn't the Runlist seed (Abbey Road must start with _Come Together_).                                                                                                                                                                                    |
| Cypress says the binary is missing                                | `npx cypress install` (or `npm install-scripts approve cypress && npm rebuild cypress`).                                                                                                                                                                             |
| Many timeouts at once; the run is several times slower than usual | The machine or Docker's VM is overloaded (`uptime`, `docker stats`). Every timeout is then a symptom, not a finding. Rerun the failed areas when it's quiet: `make area AREA=…`. Cleanup still runs, and slow sign-ups are deleted too; check with `make leftovers`. |
| A `seed` case doesn't run                                         | `SEED=true` and `APP_ADMIN_PASSWORD` in `.env` (`make env` copies it).                                                                                                                                                                                               |
| A `prodimage` case doesn't run                                    | `PRODIMAGE=true` and `make stack-up-prod`.                                                                                                                                                                                                                           |
