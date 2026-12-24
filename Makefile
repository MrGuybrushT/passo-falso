PORT ?= 5173
export PORT

COMPOSE := docker compose

.DEFAULT_GOAL := help
.PHONY: help up down restart logs test build

help: ## Elenca i comandi
	@awk -F ':.*## ' '/^[a-z]+:.*## / { printf "  make %-9s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

up: ## Avvia il gioco e attende che risponda
	$(COMPOSE) up --detach --build --renew-anon-volumes --wait
	@echo "Passo Falso: http://localhost:$(PORT)"

down: ## Ferma e rimuove il container
	$(COMPOSE) down --volumes --remove-orphans

restart: ## Ferma e riavvia, ricostruendo se servono nuove dipendenze
	@$(MAKE) --no-print-directory down
	@$(MAKE) --no-print-directory up

logs: ## Segue i log
	$(COMPOSE) logs --follow

test: ## Esegue i test nel container
	$(COMPOSE) run --rm --build --no-deps game npm test

build: ## Genera il sito statico in dist/
	$(COMPOSE) run --rm --build --no-deps game npm run build
