# Short commands for running Hale Cosmetics locally. Type `make` to see the list.
#
# Each target is a shortcut for a longer command, so nothing here is magic:
#   make backend   =   cd backend && ./mvnw spring-boot:run
# The lines under a target are what it runs. Make needs a TAB, not spaces, before each one.

.DEFAULT_GOAL := help

# Targets are commands, not files (the folders backend/ and frontend/ already exist).
.PHONY: help setup db backend frontend test e2e deploy-check stop

help: ## Show this list
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  make %-9s %s\n", $$1, $$2}'

setup: ## Create the local secrets in .env (a JWT key and the owner login). Safe to repeat
	bash scripts/setup-env.sh .env

db: ## Start PostgreSQL in Docker and wait until it is ready
	docker compose up -d
	@for i in $$(seq 1 30); do \
		docker exec hale-db pg_isready -U hale -d hale >/dev/null 2>&1 && echo "PostgreSQL is ready on localhost:5433" && exit 0; \
		sleep 1; \
	done; echo "PostgreSQL did not become ready in 30 seconds"; exit 1

backend: setup db ## Start the API on http://localhost:8080 (creates missing secrets and starts the database first)
	cd backend && ./mvnw spring-boot:run

frontend: ## Start the site on http://localhost:3000 (installs packages the first time)
	@[ -d frontend/node_modules ] || npm --prefix frontend ci
	npm --prefix frontend run dev

test: ## Run the backend and frontend tests (the backend tests start their own PostgreSQL)
	cd backend && ./mvnw -B test
	npm --prefix frontend test

e2e: ## Run the four browser journeys against a throwaway copy of the system (needs Docker; stop `make frontend` first)
	bash scripts/e2e.sh

deploy-check: ## Try the production setup (Docker Compose, HTTPS, backup and restore) on this computer and remove it again (needs Docker; minutes)
	bash scripts/deploy-smoke.sh

stop: ## Stop PostgreSQL (your data is kept)
	docker compose stop
