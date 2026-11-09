# Hale Cosmetics

Salon management system: Next.js frontend, Spring Boot backend, PostgreSQL.

## Run locally

You need Docker Desktop, Java 21 and Node 22. Type `make` to list the short commands below.

1. `cp .env.example .env` (optional: only if you need different values)
2. `make backend` starts PostgreSQL in Docker (port 5433) and the API on http://localhost:8080
3. `make frontend` in a second terminal starts the site on http://localhost:3000
4. `make test` runs the backend and frontend tests (the backend tests start their own PostgreSQL in Docker, so Docker must be running)
5. `make stop` stops PostgreSQL (your data is kept)

These are shortcuts for the commands behind them: `docker compose up -d`, `cd backend && ./mvnw spring-boot:run` and `cd frontend && npm install && npm run dev`.
