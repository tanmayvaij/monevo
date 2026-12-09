.DEFAULT_GOAL := help

.PHONY: help install dev start migrate makemigrations init-db check clean

help: ## Show available make targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies with uv
	uv sync

dev: ## Run FastAPI dev server with auto-reload
	uv run uvicorn main:app --reload --host 0.0.0.0 --port 8000

start: ## Run FastAPI production server
	uv run uvicorn main:app --host 0.0.0.0 --port 8000

migrate: ## Apply Alembic database migrations
	uv run alembic upgrade head

makemigrations: ## Create a new Alembic migration (usage: make makemigrations m="message")
	@test -n "$(m)" || (echo 'Usage: make makemigrations m="description"' && exit 1)
	uv run alembic revision --autogenerate -m "$(m)"

init-db: ## Initialize database tables via init_db.py
	uv run python init_db.py

check: ## Verify backend imports and configuration
	uv run python -c "import main; from api import ai, scheduler, routes, mail; print('Backend OK')"

clean: ## Remove Python cache directories
	find . -type d -name "__pycache__" -exec rm -rf {} +
	find . -type f -name "*.pyc" -delete
