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
- Splash: the landing page (`/` only) opens with the design's splash once per browser session (session cookie `hale-splash-seen`), never with reduced motion, and never without JavaScript. A browser journey that opens `/` must set the cookie first (`skipSplash(context)` in `frontend/e2e/support.ts`; `guestContext` does it), or the cover hides the page from the test. In v2 the page beneath it is a photograph hero with no 3D scene: the splash keeps its bottle and opens onto the photograph. Details: `docs/04` (the splash) and `docs/05` (decision log, phase 7, pull request 9).
- Landing motion: the landing page's sections after the hero are hidden until scrolled into view (only with scripts and without reduced motion), and the prices count up. A browser check that reads the landing page below the fold must scroll to the section (or use `reducedMotion: "reduce"`, as the axe run does), and must read computed opacity, because Playwright treats opacity 0 as visible. Details: `docs/04` (the landing page's motion) and `docs/05` (decision log, phase 7, pull request 10).
- Accessibility: responsive from 360 px, WCAG AA contrast, 44 px touch targets (`pointer-coarse`). The "Browser journeys" check runs axe on every page; in v2 muted text is `ink-3` (`#6B6B6B`) or darker, see `docs/04` section 9 and the contrast tests. The browser check draws every page at 1440, 1024, 768 and 390 px. Visual design follows the v2 designs in `design/claude-design-v2/` (see "Frontend designs" below): neutral ink, grey and white with no coloured accent (the owner's dashboard adds one deep fern green for its charts and highlights, decided 2026-11-23, `docs/04`), Manrope with IBM Plex Mono for reference numbers, liquid glass on overlays, photographs, calm and minimal. Reuse the owner's logo files; do not redraw the logo.

## Frontend designs (source of truth)

The frontend was rebuilt to the v2 designs, one step at a time (`docs/redesign/build-plan.md`, decided 2026-11-22; the last step removed everything of the first round). The approved designs are in `design/claude-design-v2/` (the Claude Design project "Hale Cosmetics v2"). The first round in `design/claude-design/` is superseded and is kept only as history (and for the invoice PDF's reference below); no code reads it, and `frontend/src/lib/no-first-round.test.ts` fails if its colours, fonts, classes or deleted components come back.

Implement every frontend screen to match the v2 boards exactly: layout, spacing, colour, typography, copy, motion and every state shown (loading, empty, error, disabled, focus, locked). Do not restyle, simplify or "improve" a screen. If a screen, state or detail is missing from the designs, ask the team instead of inventing it. Do not edit files in `design/`; they are the reference, and design changes come from the team. Team decisions that already differ from the boards: the right-hand side of the customer Log in and Create an account pages is a slideshow with the shop's line and three glass cards, and the owner's sign in uses the same frame with a dark form (both decided 2026-11-23, `docs/04` "v2 auth showcase" and "v2 owner sign in, redesigned"); the boards `Public-v2-SignIn` and `Admin-v2-SignIn` still show the earlier single photograph and glass card.

Files are in `design/claude-design-v2/`:

| File | What it shows |
| --- | --- |
| `Handover-v2-Notes.dc.html` | Start here. The coverage map (all 36 routes, and the board and states that show each), the final tokens (colour, shape, heights, glass, motion, photograph tone), every contrast measurement, every invented price, name and detail, what to swap before launch, and what the build must remove from the first round. |
| `DS-v2-Foundations`, `DS-v2-Glass`, `DS-v2-Components`, `DS-v2-Motion`, `DS-v2-Pictures` (`.dc.html`) | The design system: colour, type, spacing, the radius ladder, the focus ring and buttons; the glass recipes with their fallbacks and measured ratios; every component and status chip; the motion catalogue; the 3:4 photograph standard, its crops and the tone. |
| `ProductPlate2.dc.html` | The code-drawn product plate on the cream set, used where a photograph is missing. |
| `Public-v2-Landing-1440`, `Public-v2-Landing-390` | The landing page at full width and on a phone (the splash, Visit us on and off). |
| `Public-v2-Shopping` | Shop, product, cart drawer, cart, checkout, order confirmed, track an order and the site 404, with their states. |
| `Public-v2-Booking` | Treatments, treatment detail (seven gate states), treatment request, consultation request, request received, account, order detail. |
| `Public-v2-SignIn` | Log in and Create an account. |
| `Admin-v2-SignIn`, `Admin-v2-Core`, `Admin-v2-Calendar`, `Admin-v2-Catalogue`, `Admin-v2-Materials`, `Admin-v2-Billing` | Owner sign in; the shell, Overview, Appointments with all five dialogs, Orders, the dashboard 404 and could-not-load; Calendar; Products and Services with their forms; Raw materials with the monthly report; Invoices and Customers. |
| `photo-credits.md`, `assets/` | The photographs and logos. The export hashed the file names; `photo-credits.md` maps each one to its name at build, its slot, its source and its photographer. The owner's logo files (dark and white) are in `assets/` too: reuse them, never redraw. |
| `canvas.json`, `_runtime/` | Where each board sits on the canvas, and what runs the boards in a browser (not part of the design). |

The printed A4 invoice is a PDF made by the backend and is not redesigned; the first round's `design/claude-design/Landing page with 3D splash/Hale Invoice.dc.html` stays its reference.

How to use them:

- **Read the source for exact values.** Each `.dc.html` is a clickable prototype whose inline styles hold the exact hex colours, pixel sizes, font settings and easing. Read them instead of estimating from a screenshot.
- **Tokens.** Take colour, shape, size, glass and motion values from the Handover's "Final tokens" tables. They are defined once in `frontend/src/app/globals.css` (Tailwind `@theme`); use those classes and never hard-code hex values in components (see `hale-frontend`). `frontend/src/lib/design-tokens-v2.test.ts` checks every token against the Handover.
- **See a screen rendered.** Open the files through a local server, because they may not render when opened straight from disk. From the repo root run `python3 -m http.server 8765 --directory design/claude-design-v2`, then browse to `http://localhost:8765/Public-v2-Shopping.dc.html` (or any other board above). They need internet for Google Fonts. The boards have no viewport meta tag, so a board in a phone-sized window shows the 980 px layout; to see a narrow layout, narrow the board's page container (the element whose `container-name` is `page`) instead. `_runtime/` and the switcher bars belong to the prototypes only; do not copy them into the app, which uses Next.js, Tailwind and React Three Fiber (for the splash only).

Rules while implementing:

- The business rules (R1 to R7), the status lifecycles and the v1 scope in this file win over the designs. If a design shows something that conflicts, say so in your plan instead of building it. Example: the Cancel appointment dialog in `Admin-v2-Core` says "the customer is told it is off", but v1 sends no notifications. Decided wording: the customer checks the status with their reference number, and the owner gets a "Message on WhatsApp" button that opens a pre-filled chat. In the same way the Reschedule dialog keeps the appointment Confirmed instead of moving it to a Rescheduled status, and an appointment's first status word is Requested on every screen.
- Placeholder content in the designs is not real data: address, hours, bank details, testimonials, trust wording, the stock photographs, sample names (including the developer's own name in some boards), references and dates, and sample prices such as the Rs. 400 delivery fee. Never hard-code it. Prices, totals and stock come from the API (R7); business details come from configuration the owner confirms. Only what the Handover marks as real may be used as it is: the four treatment durations, the Vitamin C Serum photograph and the owner's logo.
- What the designs invented loses to what the app really does: the calendar's 9.00 to 18.00 day with closed Sundays, the six consultation times, the account tabs' counts and the shop's "Page 1 of 2". The app's behaviour stays unless the team decides otherwise.
- The designs are the brief for the `frontend-design` skill. Its advice to avoid generic choices (ALL-CAPS labels, numbered section markers, serif display type) applies only where the designs leave a choice open; here the designs show sentence case, one grotesque sans (Manrope) and a neutral ink palette, so follow the designs.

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
