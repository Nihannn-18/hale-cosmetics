# Hale Cosmetics

Salon management system: Next.js frontend, Spring Boot backend, PostgreSQL.

## Run locally
1. `docker compose up -d` (PostgreSQL on port 5433)
2. Backend: `cd backend && ./mvnw spring-boot:run`
3. Frontend: `cd frontend && npm install && npm run dev`

cp .env.example .env     # optional: only if you need different values
docker compose up -d
cd backend && ./mvnw spring-boot:run