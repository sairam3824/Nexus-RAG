.PHONY: up down logs migrate seed test web-lint web-typecheck verify smoke

up:
	docker compose up --build

down:
	docker compose down -v

logs:
	docker compose logs -f

migrate:
	docker compose exec backend alembic upgrade head

seed:
	docker compose exec backend python scripts/seed_demo.py

test:
	docker compose exec backend python -m pytest

web-lint:
	docker compose exec web npm run lint

web-typecheck:
	docker compose exec web npm run typecheck

verify:
	npm run verify

smoke:
	bash ./scripts/smoke.sh
