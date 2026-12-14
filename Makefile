# Makefile — thin wrapper around the npm scripts in package.json.
# npm scripts stay the single source of truth; this only adds short aliases.
# Run `make` or `make help` to list targets.

.DEFAULT_GOAL := help
SHELL := /bin/bash

MODE ?= coming-soon   # site mode: coming-soon | live  (e.g. `make dev MODE=live`)
NPM  := npm

.PHONY: help install ci-install dev build preview typecheck lint format format-check check clean reinstall

help: ## List available targets
	@awk 'BEGIN {FS = ":.*##"; printf "Usage: make <target> [MODE=coming-soon|live]\n\n"} \
		/^[a-zA-Z_-]+:.*##/ {printf "  \033[33m%-14s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

node_modules: package.json package-lock.json
	$(NPM) ci
	@touch node_modules

install: ## Install dependencies (npm install — may update package-lock.json)
	$(NPM) install

ci-install: ## Clean install exactly what package-lock.json pins (npm ci)
	$(NPM) ci

dev: node_modules ## Start the dev server (http://localhost:5335)
	VITE_SITE_MODE=$(strip $(MODE)) $(NPM) run dev

build: node_modules ## Type-check and build for production into dist/
	VITE_SITE_MODE=$(strip $(MODE)) $(NPM) run build

preview: build ## Build, then serve dist/ locally
	$(NPM) run preview

typecheck: node_modules ## Run the TypeScript compiler (tsc -b)
	$(NPM) run typecheck

lint: node_modules ## Run ESLint
	$(NPM) run lint

format: node_modules ## Format all files with Prettier (writes changes)
	$(NPM) run format

format-check: node_modules ## Check formatting without writing (for CI)
	$(NPM) run format:check

check: typecheck lint format-check build ## Run every check before a commit/PR

clean: ## Remove build output and caches
	rm -rf dist node_modules/.vite node_modules/.tmp *.tsbuildinfo

reinstall: ## Delete node_modules and do a clean install
	rm -rf node_modules
	$(NPM) ci
