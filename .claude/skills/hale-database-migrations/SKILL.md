---
name: hale-database-migrations
description: Use when creating or changing database tables, columns, constraints, indexes or seed data for Hale Cosmetics. Covers Flyway naming, PostgreSQL types, integrity rules and how to verify a migration.
---

# Hale database migrations (PostgreSQL 17 + Flyway)

## Rules
- Schema changes ONLY through Flyway files in `backend/src/main/resources/db/migration`, named `V<number>__<description>.sql` (two underscores, increasing numbers).
- Never edit a migration that has been merged to `development` or `main`. Add a new one.
- `spring.jpa.hibernate.ddl-auto=validate`. Hibernate never creates or alters tables.
- Never change the schema by hand in DBeaver. If a local database is out of step, run `docker compose down -v` and start again.

## Standards
- Every table: `id` (bigint identity or UUID, pick one and stay consistent), `created_at`, `updated_at` (timestamptz).
- Money: `NUMERIC(12,2)`, LKR.
- Order, booking and invoice numbers come from database sequences; invoice numbers are unique and never reused.
- Foreign keys on every relationship; add indexes for foreign keys and common filters.
- Constraints belong in the database as well as the code:
  - an invoice links to exactly one of an order or an appointment (CHECK constraint)
  - `raw_materials.current_stock` always equals the sum of its `stock_movements`, updated in the same transaction
  - enum-like columns (status, type, method) use CHECK constraints or PostgreSQL enums matching the Java enums
- Order items and invoice lines copy product name and unit price at creation time (R7).
- The 17 tables and their columns are in `docs/03-database-design.md`. Keep them in step with it; update that file in the same pull request when the design changes.

## Verify
1. `docker compose up -d`, then `./mvnw spring-boot:run` or the tests; Flyway must apply cleanly on an empty database.
2. Check `flyway_schema_history` shows the new version with success = true.
3. Run the Testcontainers integration tests, which start a fresh database every time.
