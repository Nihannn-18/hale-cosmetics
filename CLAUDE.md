# Hale Cosmetics: salon management system

University group project (Digital Business Environment module) for Hale Cosmetics, a cosmetics and aesthetic salon in Sri Lanka. One platform: a public website (online store plus consultation and treatment booking requests) and a login-protected owner dashboard (orders, appointments, raw materials, invoices).

Full spec: the `docs/` folder (start with `docs/README.md`, then `docs/01-specification.md`): requirements C1–C10 and A1–A18, API design, database design, design and brand, decisions. Read the relevant file before starting each phase. If this file and the docs disagree, ask the team; do not guess.

## Stack

- **Frontend** (`frontend/`): Next.js App Router, TypeScript, Tailwind CSS, `src/` directory, import alias `@/*`. React Compiler is ON. Cache Components is OFF; do not enable it. Planned: shadcn/ui, React Hook Form, Zod, TanStack Query, Framer Motion.
- **Backend** (`backend/`): Spring Boot, Java 21, Maven (`./mvnw`). Spring Web, Spring Data JPA, Spring Security, Bean Validation, Actuator, Flyway. Base package `lk.halecosmetics.backend`. Config is `application.properties` (not YAML).
- **Database**: PostgreSQL 17 in Docker (`docker-compose.yml`, container `hale-db`), host port **5433**, database `hale`, user `hale`.
- **Tests**: JUnit 5, Spring Boot Test, Testcontainers (backend); Vitest and Playwright (frontend).

## Run locally (macOS)

Short commands (type `make` to list them): `make setup` (creates the local secrets in `.env`: a JWT key and the owner login), `make db` (PostgreSQL), `make backend` (API on :8080, runs `make setup` and starts the database first), `make frontend` (site on :3000), `make test` (backend and frontend tests; the backend tests start their own throwaway PostgreSQL in Docker, so they never touch your development database), `make e2e` (the four browser journeys, Playwright, against a throwaway copy of the whole system; needs Docker, and stop `make frontend` first because it builds the site into `frontend/.next`) and `make stop`. They are defined in the `Makefile` and are shortcuts for the commands below, which still work on their own:

```bash
docker compose up -d                      # PostgreSQL on localhost:5433
cd backend && ./mvnw spring-boot:run      # API on :8080
cd frontend && npm install && npm run dev # site on :3000
cd backend && ./mvnw test                 # backend tests (own PostgreSQL container)
cd frontend && npm test                   # frontend tests (Vitest)
bash scripts/e2e.sh                       # browser journeys (Playwright), own database, API and site on ports 5435, 8200, 3200
```

## Backend structure

Modular monolith: one Spring Boot app, packages by feature, each with controller, service, repository, entity and DTO.

`auth`, `catalog`, `orders`, `booking`, `inventory`, `billing`, `customers` (the owner's read-only customer directory), `reports`, `common` (errors, money type, audit fields, configuration).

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

- **R1 Consultation gate:** a treatment request is rejected unless the customer is logged in and their most recent non-revoked consultation record has outcome SUITABLE, recorded by the owner (a later FOLLOW_UP or NOT_SUITABLE removes access until a new SUITABLE record). Booking a consultation never unlocks treatment.
- **R2 A request is not a booking:** every appointment starts as Requested; only the owner's Confirm moves it to Confirmed.
- **R3 No double booking:** confirming fails if it overlaps another confirmed appointment for the same resource (staff or room). The check runs inside the confirm transaction.
- **R4 An invoice is not a payment:** invoices start Unpaid; only owner-recorded payments change status (Partially paid, Paid). Status is derived from the payments total.
- **R5 Purchases are not consumption:** the monthly report is labelled raw material purchase expenditure. No usage or cost-of-goods figure in v1.
- **R6 Sales are not profit:** never show a profit figure anywhere. Sales totals and purchase totals only.
- **R7 Server-side prices:** order and invoice totals are calculated on the server from stored prices. Ignore any client-submitted total. Order items copy product name and unit price at order time.

## Status lifecycles

- Order: Placed, Confirmed, Ready (collection) or Dispatched (delivery), Completed. Cancelled only from Placed or Confirmed.
- Appointment: Requested, Confirmed, Completed. Rejected or Cancelled from Requested. Cancelled from Confirmed. Rescheduling is an action, not a status: the owner picks a new time, the clash check runs, and the appointment stays Confirmed.
- Invoice: Unpaid, Partially paid, Paid. Void.
- Consultation outcomes: SUITABLE, NOT_SUITABLE, FOLLOW_UP (a new consultation is needed before treatment).

## Scope: do not build these in v1

Online card payments or any payment gateway; profit or total-cost reporting; raw material usage or production recording; payroll; multi-branch; email or SMS notifications; loyalty programme; finished-goods stock counts (products only have an in-stock flag). Template leftovers from the old website are NOT wanted: ratings and review counts, wishlist, compare, countdown offers, blog.

Customer accounts are optional: guests can order and request bookings. Guest order lookup needs both the reference number and the phone number. Normalise phone and email on save so returning guests link to the same customer record. A new account links to an existing guest record only when both the normalised email and phone match; otherwise it gets a fresh record. Treatment requests need a logged-in customer.

## Conventions

- Currency LKR, time zone `Asia/Colombo`, English UI.
- Never put secrets in Git: no real passwords, keys or tokens in any committed file. Shared non-secret config lives in `application.properties`. Secrets come from environment variables, locally and when deployed; there is no `local.properties`. Locally, put them in the git-ignored repo-root `.env` (template: `.env.example`, plain `KEY=VALUE` lines without quotes). Docker Compose reads it, and Spring imports it through `spring.config.import=optional:file:../.env[.properties]` in `application.properties`. A real environment variable still wins over the file, and deployed environments set real variables and have no `.env`.
- Frontend never talks to the database; it only calls the API. Do not trust client-side validation; the API validates every input.
- Splash: the landing page (`/` only) opens with the design's splash once per browser session (session cookie `hale-splash-seen`), never with reduced motion, and never without JavaScript. A browser journey that opens `/` must set the cookie first (`skipSplash(context)` in `frontend/e2e/support.ts`; `guestContext` does it), or the cover hides the page from the test. Details: `docs/04` (the splash) and `docs/05` (decision log, phase 7, pull request 9).
- Landing motion: the landing page's sections after the hero are hidden until scrolled into view (only with scripts and without reduced motion), and the prices count up. A browser check that reads the landing page below the fold must scroll to the section (or use `reducedMotion: "reduce"`, as the axe run does), and must read computed opacity, because Playwright treats opacity 0 as visible. Details: `docs/04` (the landing page's motion) and `docs/05` (decision log, phase 7, pull request 10).
- Accessibility: responsive from 360 px, WCAG AA contrast, 44 px touch targets (`pointer-coarse`). The "Browser journeys" check runs axe on every page; muted text is brown at 68 percent or darker (60 percent on the dark ground), see `docs/04` section 9 and `contrast.test.ts`. Visual design follows the approved designs in `design/claude-design/` (see "Frontend designs" below): warm ivory, espresso and champagne gold accent, HALE wordmark, calm and minimal. Reuse the owner's logo files; do not redraw the logo.

## Frontend designs (source of truth)

The approved designs are in `design/claude-design/`. Implement every frontend screen to match them exactly: layout, spacing, colour, typography, copy, motion and every state shown (loading, empty, error, disabled, focus, locked). Do not restyle, simplify or "improve" a screen. If a screen, state or detail is missing from the designs, ask the team instead of inventing it. Do not edit files in `design/`; they are the reference, and design changes come from the team.

Files are in `design/claude-design/Landing page with 3D splash/` unless stated:

| File | What it shows |
| --- | --- |
| `Hale Design System.dc.html` | Start here. Tokens and components: colour, type, space and grid, radius and elevation, motion, product plates, buttons, inputs, controls, status badges, table, toast, empty, error and loading states, and the list of placeholders to swap. |
| `Hale Landing.dc.html` | Home page: hero with the 3D splash (`hale-scene.js`) and its still fallback, serum showcase, treatments and consultation section, four trust points, visit us, mobile menu, cart drawer. |
| `Hale Public Screens.dc.html` | Public site. A switcher at the top changes screen: Shop (loading, empty, error, ready), Product, Cart, Checkout (delivery and collection), Order confirmed, Track an order (found, not found), Treatments, Treatment detail (consultation gate open and locked), Consultation request, Booking sent, Account (orders, bookings), 404. |
| `Hale Dashboard.dc.html` | Owner dashboard: sign in, Overview, Appointments (list, detail, and the Confirm, Reject, Reschedule, Cancel and Complete dialogs; Confirm has a clash warning), Calendar, Orders (list, detail), Products (list, form), Services, Raw materials (list, low stock, movements, monthly report), Invoices (list, detail), Customers (list, detail). |
| `Hale Invoice.dc.html` | The branded A4 invoice. |
| `ProductPlate.dc.html` | The code-drawn product plate component. |
| `../Hale Landing (offline).html` | Offline bundled version of the landing page. |
| `uploads/logo.png`, `uploads/logo-white.png` | The owner's logo files (dark and white). Reuse them; never redraw. |

How to use them:

- **Read the source for exact values.** Each `.dc.html` is a clickable prototype whose inline styles hold the exact hex colours, pixel sizes, font settings and easing. Read them instead of estimating from a screenshot.
- **Tokens.** Take colour, type, spacing, radius and motion values from the Design System page. They are defined once in `frontend/src/app/globals.css` (Tailwind `@theme`), for example `bg-ivory`, `text-espresso-900`, `font-display text-h1`, `rounded-md` and `ease-hale`. Use those classes and never hard-code hex values in components (see `hale-frontend`). `frontend/src/lib/design-tokens.test.ts` checks the values against the Design System file, so a token that changes in the design must change there too.
- **See a screen rendered.** Open the files through a local server, because they may not render when opened straight from disk. From the repo root run `python3 -m http.server 8765 --directory "design/claude-design/Landing page with 3D splash"`, then browse to `http://localhost:8765/Hale%20Public%20Screens.dc.html` (or any other file above). They need internet for Google Fonts and unpkg scripts. `support.js` and the React and Babel scripts belong to the prototypes only; do not copy them into the app, which uses Next.js, Tailwind and React Three Fiber.

Rules while implementing:

- The business rules (R1 to R7), the status lifecycles and the v1 scope in this file win over the designs. If a design shows something that conflicts, say so in your plan instead of building it. Example: the appointment dialogs say "The customer is told once you confirm", but v1 sends no notifications. Decided wording: the customer checks the status with their reference number, and the owner gets a "Message on WhatsApp" button that opens a pre-filled chat. In the same way the Reschedule dialog keeps the appointment Confirmed instead of moving it to a Rescheduled status.
- Placeholder content in the designs is not real data: address, hours, bank details, testimonials, trust wording, lifestyle imagery and the "Rs. 0" prices on the landing page. Never hard-code it. Prices, totals and stock come from the API (R7); business details come from configuration the owner confirms. Only details the Design System marks as real may be used as they are.
- The designs are the brief for the `frontend-design` skill. Its advice to avoid generic choices (ALL-CAPS labels, numbered section markers, serif display type) applies only where the designs leave a choice open; where the designs show them, follow the designs.

## How to work in this repo

- The developer is learning Spring Boot. When you use an annotation or pattern for the first time, explain it in one or two lines. Prefer clear code over clever code.
- Start each phase by reading the relevant file in `docs/`, then propose a short plan and wait for approval before writing code.
- Build one vertical slice at a time: migration, entity, repository, service, controller, test, then the frontend page.
- For each business rule (R1 to R7), write the failing test first, then the code.
- Branches: `main` is stable, demo-ready code. `development` is the integration branch. Never commit directly to `main` or `development`.
- Branch from `development` for every change (`feature/...`, `fix/...`, `chore/...`, `docs/...`, `ci/...`) and open the pull request into `development`. Short, present-tense commit messages ("Add product entity").
- When a phase is complete and CI is green on `development`, merge `development` into `main` through a pull request.
- CI (`.github/workflows/ci.yml`) runs on every pull request and every push to `development` and `main`. It has four checks: "Backend tests", "Frontend build", "Browser journeys" (the four main journeys in a real browser, the same command as `make e2e`) and "Repo rules". All four must be green before merging. Run the repo rules locally with `BASE_REF=development bash .github/scripts/check-repo-rules.sh`.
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

## Project documentation

Full project documentation lives in `docs/`. Read it before starting any task; do not ask the developer to re-explain the project.

1. `docs/README.md`: index and how to use the docs.
2. `docs/01-specification.md`: scope, business rules R1 to R7, requirements, lifecycles.
3. `docs/02-api-design.md`: endpoints, payloads, error codes.
4. `docs/03-database-design.md`: tables, constraints, migrations plan.
5. `docs/04-design-and-brand.md`: brand, UI direction, product imagery, motion.
6. `docs/05-decisions-and-open-questions.md`: decisions, assumptions to confirm, phases, risks.
7. `docs/06-demo-script.md`: the step-by-step demo of every owner workflow. Keep it true when a screen or a label it names changes.
8. `docs/07-deployment.md`: the production setup in `deploy/` (one server, Docker Compose, Caddy, nightly backups, restore). `make deploy-check` tries it locally.
9. `docs/08-handover-guide.md`: the owner's guide in plain language. It names buttons and fields exactly as the screens do; keep it true when a label changes.

When behaviour, an endpoint, or a table changes, update the matching doc in the same pull request. If code and docs disagree, say so and ask before choosing.
