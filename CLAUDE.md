# Hale Cosmetics: salon management system

University group project (Digital Business Environment module) for Hale Cosmetics, a cosmetics and aesthetic salon in Sri Lanka. One platform: a public website (online store plus consultation and treatment booking requests) and a login-protected owner dashboard (orders, appointments, raw materials, invoices).

Full spec: the "Hale Cosmetics – Final Project Document" (requirements C1–C10 and A1–A16, API outline, data model, design brief). Read the relevant section before starting each phase. If this file and the document disagree, ask the team; do not guess.

## Stack

- **Frontend** (`frontend/`): Next.js App Router, TypeScript, Tailwind CSS, `src/` directory, import alias `@/*`. React Compiler is ON. Cache Components is OFF; do not enable it. Planned: shadcn/ui, React Hook Form, Zod, TanStack Query, Framer Motion.
- **Backend** (`backend/`): Spring Boot, Java 21, Maven (`./mvnw`). Spring Web, Spring Data JPA, Spring Security, Bean Validation, Actuator, Flyway. Base package `lk.halecosmetics.backend`. Config is `application.properties` (not YAML).
- **Database**: PostgreSQL 17 in Docker (`docker-compose.yml`, container `hale-db`), host port **5433**, database `hale`, user `hale`.
- **Tests**: JUnit 5, Spring Boot Test, Testcontainers (backend); Vitest and Playwright (frontend).

## Run locally (macOS)

```bash
docker compose up -d                      # PostgreSQL on localhost:5433
cd backend && ./mvnw spring-boot:run      # API on :8080
cd frontend && npm install && npm run dev # site on :3000
cd backend && ./mvnw test                 # backend tests
```

## Backend structure

Modular monolith: one Spring Boot app, packages by feature, each with controller, service, repository, entity and DTO.

`auth`, `catalog`, `orders`, `booking`, `inventory`, `billing`, `reports`, `common` (errors, money type, audit fields, configuration).

- Controllers stay thin: no business logic. Rules live in services and run inside transactions.
- Never expose entities from the API; use DTOs.
- All endpoints live under `/api/v1` and return JSON. One error shape: `{ code, message, fieldErrors[] }`.
- Roles: `OWNER` and `CUSTOMER`. Admin endpoints are under `/api/v1/admin/**` and need `OWNER`.

## Database rules

- Schema changes ONLY through Flyway migrations in `backend/src/main/resources/db/migration`, named `V<number>__<description>.sql` (two underscores). Never edit a migration that has been merged; add a new one.
- `spring.jpa.hibernate.ddl-auto=validate`. Hibernate never creates or alters tables.
- Every table has `id`, `created_at`, `updated_at`. Money is `NUMERIC(12,2)` in LKR, `BigDecimal` in Java, never `float` or `double`.
- Order, booking and invoice numbers come from database sequences. Invoice numbers are unique and never reused.
- An invoice links to exactly one of an order or an appointment (check constraint). `raw_materials.current_stock` always equals the sum of its stock movements and is updated in the same transaction.

## Business rules (enforce in the backend, not just the UI; each needs an automated test)

- **R1 Consultation gate:** a treatment request is rejected unless the customer has a non-revoked consultation record with outcome SUITABLE, recorded by the owner. Booking a consultation never unlocks treatment.
- **R2 A request is not a booking:** every appointment starts as Requested; only the owner's Confirm moves it to Confirmed.
- **R3 No double booking:** confirming fails if it overlaps another confirmed appointment for the same resource (staff or room). The check runs inside the confirm transaction.
- **R4 An invoice is not a payment:** invoices start Unpaid; only owner-recorded payments change status (Partially paid, Paid). Status is derived from the payments total.
- **R5 Purchases are not consumption:** the monthly report is labelled raw material purchase expenditure. No usage or cost-of-goods figure in v1.
- **R6 Sales are not profit:** never show a profit figure anywhere. Sales totals and purchase totals only.
- **R7 Server-side prices:** order and invoice totals are calculated on the server from stored prices. Ignore any client-submitted total. Order items copy product name and unit price at order time.

## Status lifecycles

- Order: Placed, Confirmed, Ready (collection) or Dispatched (delivery), Completed. Cancelled only from Placed or Confirmed.
- Appointment: Requested, Confirmed, Completed. Rejected or Cancelled from Requested. Cancelled or Rescheduled from Confirmed.
- Invoice: Unpaid, Partially paid, Paid. Void.
- Consultation outcomes: SUITABLE, NOT_SUITABLE, FOLLOW_UP (a new consultation is needed before treatment).

## Scope: do not build these in v1

Online card payments or any payment gateway; profit or total-cost reporting; raw material usage or production recording; payroll; multi-branch; email or SMS notifications; loyalty programme; finished-goods stock counts (products only have an in-stock flag). Template leftovers from the old website are NOT wanted: ratings and review counts, wishlist, compare, countdown offers, blog.

Customer accounts are optional: guests can order and request bookings. Guest order lookup needs both the reference number and the phone number. Normalise phone and email on save so returning guests link to the same customer record.

## Conventions

- Currency LKR, time zone `Asia/Colombo`, English UI.
- Never put secrets in Git: no real passwords, keys or tokens in any committed file. Shared non-secret config lives in `application.properties`. Secrets go in the git-ignored `backend/src/main/resources/local.properties` (template: `local.properties.example`) or in environment variables. `.env` is git-ignored; `.env.example` is committed.
- Frontend never talks to the database; it only calls the API. Do not trust client-side validation; the API validates every input.
- Accessibility: responsive from 360 px, WCAG AA contrast. Visual design follows the Claude Design output and the brand (sage green accent, HALE wordmark, calm and minimal). Reuse the owner's logo files; do not redraw the logo.

## How to work in this repo

- The developer is learning Spring Boot. When you use an annotation or pattern for the first time, explain it in one or two lines. Prefer clear code over clever code.
- Start each phase by reading the relevant section of the project document, then propose a short plan and wait for approval before writing code.
- Build one vertical slice at a time: migration, entity, repository, service, controller, test, then the frontend page.
- For each business rule (R1 to R7), write the failing test first, then the code.
- Branches: `main` is stable, demo-ready code. `development` is the integration branch. Never commit directly to `main` or `development`.
- Branch from `development` for every change (`feature/...`, `fix/...`, `chore/...`, `docs/...`, `ci/...`) and open the pull request into `development`. Short, present-tense commit messages ("Add product entity").
- When a phase is complete and CI is green on `development`, merge `development` into `main` through a pull request.
- CI (`.github/workflows/ci.yml`) runs on every pull request and every push to `development` and `main`. It has three checks: "Backend tests", "Frontend build" and "Repo rules". All three must be green before merging. Run the repo rules locally with `BASE_REF=development bash .github/scripts/check-repo-rules.sh`.
- Before committing, run `git status` and check that no `.env`, `local.properties`, `node_modules`, `target` or `.next` is staged.
- Do not run `npm audit fix --force` or upgrade major dependency versions without asking.
- Update this file when a decision changes.

## Skills (use them)

Project skills live in `.claude/skills/` and are committed so everyone gets the same behaviour. Use the matching skill before starting work:

- `frontend-design` (Anthropic's official skill): distinctive, non-generic UI. Use for every page, component and animation, together with `hale-frontend`.
- `hale-frontend`: Next.js conventions, design tokens, motion and 3D rules, accessibility.
- `hale-product-imagery`: product tiles, product plates, image upload rules. Never use the owner's AI-generated posters as product images.
- `hale-backend-feature`: Spring Boot vertical-slice workflow and conventions.
- `hale-database-migrations`: Flyway and PostgreSQL rules.
- `hale-business-rules`: rules R1 to R7, lifecycles and the tests each needs.
- `hale-auth-security`: login, roles, cookies, CORS, rate limiting, secrets.
- `hale-invoice-pdf`: the branded invoice and PDF generation.

When a task spans areas (for example a new endpoint plus its page), read every matching skill before planning.
