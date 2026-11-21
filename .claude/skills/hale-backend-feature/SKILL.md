---
name: hale-backend-feature
description: Use when adding or changing anything in the Spring Boot backend (entity, repository, service, controller, DTO, endpoint, test) for Hale Cosmetics. Enforces the package-by-feature layout, DTO and error conventions, and the test-first vertical-slice workflow.
---

# Hale backend feature workflow

Read CLAUDE.md and the relevant file in `docs/` first (`docs/02-api-design.md` for endpoints, `docs/03-database-design.md` for tables). Then propose a short plan and wait for approval.

## Build one vertical slice at a time
1. Flyway migration (see the hale-database-migrations skill).
2. Entity and repository in the feature package (`auth`, `catalog`, `orders`, `booking`, `inventory`, `billing`, `customers`, `reports`, `common`). Base package `lk.halecosmetics.backend`.
3. Write the failing test for the rule or endpoint FIRST (see hale-business-rules for R1 to R7), then the service code.
4. Service: business rules and transactions live here (`@Transactional` on methods that change more than one row or table).
5. Controller: thin. Validates input with Bean Validation, calls the service, returns a DTO. Endpoints under `/api/v1`; admin endpoints under `/api/v1/admin/**`.
6. Integration test with Testcontainers (real PostgreSQL), not an in-memory database.

## Conventions
- Never return entities from controllers; use DTOs (Java records are fine).
- Money is `BigDecimal`, scale 2, LKR. Never `double`.
- One error shape for every failure: `{ code, message, fieldErrors[] }`, produced by a single `@RestControllerAdvice` in `common`.
- Use constructor injection. No field injection.
- Validate every request body and path or query parameter. Do not trust client-sent totals or prices (R7).
- Paginate list endpoints.
- Document endpoints with springdoc-openapi annotations only where the default is unclear.
- Times are stored as UTC instants; business display time zone is Asia/Colombo.

## Learning mode
The developer is learning Spring Boot. The first time an annotation or pattern appears (for example `@Transactional`, `@RestControllerAdvice`, a JPA relationship), explain it in one or two lines in your reply, not in code comments.
