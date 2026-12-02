# CI: the GitHub Actions pipeline

[.github/workflows/ui-tests.yml](../.github/workflows/ui-tests.yml) runs the suite in GitHub Actions against a **dev stack built inside the runner**. Nothing in it can reach prod.

## What it does

```
plan ──► ui-tests (shard 0) ─┐
     ├─► ui-tests (shard 1) ─┼──► report (merge, Allure, summary, quality gate)
     └─► …                   ─┘
```

Each `ui-tests` shard is one `ubuntu-latest` runner that:

1. Checks out this repo and, next to it under `stack/`, **db-postgresql-runlist**, **restapi-spring-runlist** and **ui-react-runlist** (branch/tag/SHA from the inputs, `main` by default).
2. Writes throwaway `.env` files: a random JWT secret, a random admin password (masked in the logs). None of it is prod's.
3. Builds the API and UI images with a Docker layer cache (the free GitHub Actions cache), then starts PostgreSQL, the API and the UI dev server with `scripts/dev-stack.sh`.
4. Installs the pinned dependencies and the cached Cypress binary. Shard 0 also runs the static checks (ESLint, Prettier, every design case has a test, tag rules).
5. Runs `cypress run --browser chrome` (headless) on its share of the selected specs. `cypress-split` spreads the specs over the shards, with no paid service.
6. Checks that no test user is left in its database, uploads its results and stops the stack (`down -v`).

The `report` job merges every shard's results, builds the **Allure report**, writes the **summary** on the run page and applies the **quality gate**:

- a failed test fails the workflow, unless it's a known issue ([FINDINGS.md](FINDINGS.md));
- a known issue that now passes fails it too (fixed? remove its tags);
- with `fail_on_known_issues`, known issues fail it like any test.

The URLs are fixed to `localhost` in the workflow, and the suite refuses any non-local host (`cypress/tasks/env.js`), so a mistake can't point it at prod.

## How to start it

It never runs on push or pull request: **only by hand**.

**From the browser:** the repository on GitHub → **Actions** → **UI tests** (left) → **Run workflow** → choose the branch and the inputs → **Run workflow**.

**From the terminal** ([GitHub CLI](https://cli.github.com/)):

```bash
gh workflow run ui-tests.yml                                   # everything but prodimage (~30 min)
gh workflow run ui-tests.yml -f priority=p1                    # smoke (~8 min with the stack build)
gh workflow run ui-tests.yml -f priority=p1,p2 -f shards=2     # every-build set on 2 runners
gh workflow run ui-tests.yml -f area=fav,pl                    # two areas
gh workflow run ui-tests.yml -f case=UT-AUTH-01                # one flow
gh workflow run ui-tests.yml -f prodimage=true                 # also the production-image cases
gh workflow run ui-tests.yml -f ui_ref=my-branch               # test a UI branch before merging it
gh run watch                                                   # follow the run
gh run download --name allure-report                           # the report, to open locally
```

The workflow file must be on the default branch (`main`) for the **Run workflow** button to show. After the first push of this repository it's there.

## Inputs

| Input                         | Default | Meaning                                                                                                                                 |
| ----------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `priority`                    | (all)   | `p1` smoke, `p1,p2` every build, empty = everything                                                                                     |
| `area`                        | (all)   | `auth`, `sign`, `nav`, `home`, `song`, `add`, `cre`, `disc`, `pl`, `edit`, `fav`, `prof`, `role`, `resp`, `a11y`, `x` (comma-separated) |
| `case`                        | (all)   | ID prefixes: `UT-PL-04`, or several: `UT-AUTH-01;UT-SIGN-01`                                                                            |
| `tags`                        | (all)   | Only tests with one of these tags: `intercept`, `mock`, `phone`, `known-issue`…                                                         |
| `shards`                      | `1`     | Parallel runners, each with its own stack (more shards = shorter wall time, more minutes)                                               |
| `prodimage`                   | off     | Also build the UI's production image (nginx, `:8082`) and run the `prodimage` cases                                                     |
| `seed`                        | on      | Run the `seed` cases (they read the seed's admin; this stack's password is random and masked)                                           |
| `fail_on_known_issues`        | off     | Known UI differences fail the run too                                                                                                   |
| `retries`                     | `0`     | Retry a failed test; a pass on retry is listed as **flaky** in the summary                                                              |
| `ui_ref`, `api_ref`, `db_ref` | `main`  | Branch, tag or SHA of each app repository                                                                                               |

## Results

On the run's page:

- **Summary**: a table per area (passed, failed, known issues, skipped), the failures with their first error line, the known issues, and anything flaky.
- **Artifacts** (kept 14 days):
  - `allure-report`: download, unzip, open `index.html` (or `npx allure@3 open allure-report`). Steps, screenshots, the environment, and the axe results of the a11y cases.
  - `results-<shard>`: raw Allure results, JUnit XML, `results-<shard>.json` (one row per test with its tags), screenshots of failures, the run's fixture data.
- On a failure, the shard's log shows the last lines of the API and UI containers.

## Free tier

The pipeline uses only free things: GitHub-hosted `ubuntu-latest` runners, the Actions cache (Docker layers, the Cypress binary, npm) and artifacts. It doesn't use Cypress Cloud or any paid service.

- This repository is public, so its Actions minutes on standard runners are free and unlimited. (A private fork on the free plan gets **2,000 minutes a month**.) One run with 1 shard takes about 25–35 minutes. Each extra shard adds a runner with its own stack build (about 6–10 minutes) plus its share of the tests, so `shards=3` costs more minutes in total than `shards=1`, though it finishes sooner. A smoke run (`priority=p1`) takes about 8 minutes.
- Artifacts are kept 14 days, and the cache is evicted by GitHub when it outgrows 10 GB. Neither costs anything on the free plan.
- `concurrency` keeps one run per branch at a time, so a second click queues instead of doubling the minutes.

## Running the same thing locally

- `make pipeline`: the same steps on this machine, against the local dev stack (started if needed).
- `make act`: the workflow file itself, through [nektos/act](https://github.com/nektos/act) in Docker (`.actrc` picks the runner image). The job joins your `music-db_default` network and tests your running stack (`make stack-up` first). One shard; the gate runs inside the job because act can't pass artifacts between jobs.
- `make act-list`: the jobs as act sees them.

## When it fails

| Symptom                       | Look at                                                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| "Start the dev stack" fails   | The step's log, then "Stack logs on failure". Usually an app repo's `main` doesn't build.                                     |
| Many tests fail with timeouts | The UI or API didn't answer: "Check the dev stack answers", and the container logs.                                           |
| One test fails                | Its screenshot in `results-<shard>`, its steps in the Allure report. Reproduce locally: `make one CASE=<ID> HEADED=--headed`. |
| "Known issues that now pass"  | The UI fixed something in FINDINGS.md: remove the test's `@known-issue` / `@F-nn` tags and update FINDINGS.md.                |
| Static checks fail            | `make lint` and `make coverage` locally.                                                                                      |
