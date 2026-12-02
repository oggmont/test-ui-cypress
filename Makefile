# Runlist UI tests (Cypress, Chrome). `make help` lists the commands; docs/RUNNING.md explains them.
# Needs Node.js 22.12+ (.nvmrc), Google Chrome and Docker (the dev stack). Dev only, never prod.
SHELL := /bin/bash
CYPRESS := npx cypress run --browser chrome
REPORT := reports/allure-report/index.html

.DEFAULT_GOAL := help
.PHONY: help install env stack-up stack-up-prod stack-status stack-down leftovers sweep \
        test test-headed open smoke regression full area one tags category \
        report serve summary coverage lint format pipeline act act-list clean

help: ## List the commands
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

install: ## Install the pinned dependencies (npm ci; downloads the Cypress binary once)
	npm ci --no-audit --no-fund

env: ## Create .env, taking the admin credentials from ../restapi-spring-runlist/.env
	@test ! -f .env || { echo ".env already exists"; exit 1; }
	@{ echo "# Local settings (git-ignored). See .env.example."; \
	   grep -E '^(UI_URL|API_URL|PROD_IMAGE_URL)=' .env.example; \
	   grep -E '^APP_ADMIN_(USERNAME|PASSWORD)=' ../restapi-spring-runlist/.env 2>/dev/null || grep -E '^APP_ADMIN_' .env.example; } > .env
	@chmod 600 .env && echo "Created .env (admin password copied, not shown)."

# ---- dev stack ---------------------------------------------------------------------------------
stack-up: ## Start the dev stack (DB + API + UI in Docker), or reuse what is running
	scripts/dev-stack.sh up

stack-up-prod: ## Also start the UI's production image on :8082 (prodimage cases)
	scripts/dev-stack.sh up-prod

stack-status: ## Show the containers and what answers
	scripts/dev-stack.sh status

stack-down: ## Stop the dev stack (keeps the data)
	scripts/dev-stack.sh down

leftovers: ## Count test users (t<6 hex>.*) still in the dev DB (read-only; 0 after a clean run)
	scripts/dev-stack.sh leftovers

sweep: ## Delete leftover test users of interrupted runs (dev DB only; any e2e suite's)
	scripts/dev-stack.sh sweep

# ---- tests (Chrome only) -----------------------------------------------------------------------
test: ## Everything but the opt-in groups (prodimage, seed), headless: the default run
	$(CYPRESS)

test-headed: ## The same in a visible Chrome window (watch it run)
	$(CYPRESS) --headed

open: ## The Cypress app: pick and re-run specs in Chrome, time-travel through each step
	npx cypress open --e2e --browser chrome

smoke: ## p1: the happy path of every flow
	PRIORITY=p1 $(CYPRESS)

regression: ## p1 + p2: every UI build
	PRIORITY=p1,p2 $(CYPRESS)

full: ## Everything, the opt-in groups too (needs make stack-up-prod and APP_ADMIN_PASSWORD)
	PRODIMAGE=true SEED=true $(CYPRESS)

area: ## One area: make area AREA=auth (auth sign nav home song add cre disc pl edit fav prof role resp a11y x)
	AREA=$(AREA) $(CYPRESS)

one: ## A case or flow by ID prefix: make one CASE=UT-AUTH-01-H1 (add HEADED=--headed to watch)
	CASE='$(CASE)' $(CYPRESS) $(HEADED)

tags: ## By tag: make tags TAGS=intercept (mock, phone, tablet, collab, known-issue…)
	TAGS=$(TAGS) $(CYPRESS)

category: ## By category: make category CATEGORY=failure (happy unauth invalid empty notfound role limit stale)
	CATEGORY=$(CATEGORY) $(CYPRESS)

# ---- reports -----------------------------------------------------------------------------------
report: ## Build the Allure 3 report from the last run (reports/allure-report)
	npx --yes allure@3 generate reports/allure-results
	@echo "Open: $(REPORT)   Also: reports/junit/, reports/results.json, reports/screenshots/"

serve: report ## Build the Allure report and open it
	open $(REPORT) 2>/dev/null || xdg-open $(REPORT)

summary: ## Markdown summary of the last run + quality gate
	node scripts/results-summary.js

coverage: ## Map every design case to its spec (docs/COVERAGE.md) and check the tag rules
	node scripts/coverage.js --write docs/COVERAGE.md

# ---- quality -----------------------------------------------------------------------------------
lint: ## ESLint + Prettier check (+ yamllint and actionlint for the workflow, if installed)
	npx eslint .
	npx prettier . --check
	@command -v yamllint >/dev/null && yamllint -s .github || echo "yamllint not installed: skipped"
	@command -v actionlint >/dev/null && actionlint || echo "actionlint not installed: skipped"

format: ## Prettier (write) + ESLint fixes
	npx prettier . --write
	npx eslint . --fix

# ---- pipeline ----------------------------------------------------------------------------------
pipeline: ## Run the CI pipeline locally: checks, stack, tests, report, summary + gate
	scripts/pipeline.sh

act: ## Run the GitHub workflow itself locally with act (stack must be up); results land in reports/
	act workflow_dispatch -W .github/workflows/ui-tests.yml \
	  --input priority="$(PRIORITY)" --input shards=1 \
	  --network music-db_default --env-file .env --bind

act-list: ## Show the workflow's jobs as act sees them
	act workflow_dispatch -W .github/workflows/ui-tests.yml -l

clean: ## Delete reports
	rm -rf reports
