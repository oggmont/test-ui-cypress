#!/usr/bin/env bash
# The CI pipeline on this machine: the same steps as .github/workflows/ui-tests.yml, against the
# local dev stack (started here if it isn't running). Never anything but dev.
#
#   scripts/pipeline.sh                      everything but the opt-in groups
#   PRIORITY=p1 scripts/pipeline.sh          a selection (also AREA=, CASE=, TAGS=, CATEGORY=)
#   PRODIMAGE=true scripts/pipeline.sh       the production-image cases too (starts it on :8082)
#   KNOWN_ISSUES=fail scripts/pipeline.sh    the known UI differences fail the run
#   HEADED=true scripts/pipeline.sh          watch it in a Chrome window
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n\033[1;35m▶ %s\033[0m\n' "$*"; }

step "1/6 Install the pinned dependencies (package-lock.json)"
npm ci --no-audit --no-fund

step "2/6 Static checks: lint, format, design coverage and tag rules"
npx eslint .
npx prettier . --check
node scripts/coverage.js || { echo "Coverage or tag check failed (or the design isn't next to this repo): see above"; }

step "3/6 Dev stack"
if [[ "${PRODIMAGE:-false}" == true ]]; then scripts/dev-stack.sh up-prod; else scripts/dev-stack.sh up; fi

step "4/6 UI tests (Cypress, Chrome ${HEADED:+headed}${HEADED:-headless})"
rm -rf reports/allure-results reports/screenshots reports/results*.json reports/junit
# A failing test must not stop the report: the quality gate below decides.
npx cypress run --browser chrome ${HEADED:+--headed} || true

step "5/6 Allure report"
npx --yes allure@3 generate reports/allure-results || echo "Allure report skipped (npx failed)"

step "6/6 Summary and quality gate"
node scripts/results-summary.js
