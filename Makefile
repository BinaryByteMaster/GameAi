# Dev commands. See README.md.
DB_URL ?= postgres://gameakashic:gameakashic-dev@localhost:5432/gameakashic?sslmode=disable
# A separate database: the integration tests drop and recreate its schema.
TEST_DB_URL ?= postgres://gameakashic:gameakashic-dev@localhost:5432/gameakashic_test?sslmode=disable

.PHONY: up down db api web test test-api lint

up:          ## Everything in Docker (db, redis, api, web). Redis is not used yet.
	docker compose up --build
down:
	docker compose down
db:          ## Only Postgres + Redis in Docker (Redis is reserved for later phases)
	docker compose up -d db redis
api:         ## Go API on :8080 (reads .env)
	cd backend && set -a && . ../.env && set +a && DATABASE_URL="$(DB_URL)" go run ./cmd/api
web:         ## Next.js on :3000
	cd frontend && npm run dev
test: test-api lint
test-api:    ## Go tests (creates the separate test database if needed)
	-docker compose exec -T db createdb -U gameakashic gameakashic_test 2>/dev/null
	cd backend && TEST_DATABASE_URL="$(TEST_DB_URL)" go test -p 1 ./...
lint:
	cd backend && go vet ./...
	cd frontend && npm run lint && npm run typecheck
