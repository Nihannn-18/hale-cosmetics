# Hale Cosmetics

A salon management system for Hale Cosmetics, a cosmetics and aesthetic salon in Sri Lanka (a university group project for the Digital Business Environment module). One platform with two faces:

- **The public website**: the landing page, an online shop (guests can order, no account needed), treatments, and consultation and treatment *requests*, with order and booking look-ups by reference number.
- **The owner's dashboard** (login required): orders, appointments and a calendar, products and services, raw materials and their purchases, branded PDF invoices with payments, a customer directory and an overview of what needs attention.

Money is LKR, times are Asia/Colombo, and the interface is in English.

## The stack

| Part | Technology |
| --- | --- |
| Website and dashboard (`frontend/`) | Next.js (App Router), TypeScript, Tailwind CSS, React Three Fiber for the 3D bottle |
| API (`backend/`) | Spring Boot 4, Java 21, Spring Security (login in an httpOnly cookie), Spring Data JPA, Flyway, Thymeleaf and openhtmltopdf for the invoice PDF |
| Database | PostgreSQL 17 in Docker |
| Tests | JUnit 5, Spring Boot Test and Testcontainers (backend); Vitest (frontend); Playwright (the four main journeys in a real browser) |

## Run it on your machine

You need Docker Desktop, Java 21 and Node 22. Type `make` to list the short commands.

1. `make backend` creates your local secrets in `.env` (a JWT signing key and the owner's login, printed once), starts PostgreSQL in Docker (port 5433) and the API on http://localhost:8080.
2. `make frontend` in a second terminal starts the site on http://localhost:3000.
3. The owner signs in at http://localhost:3000/admin/login with the email and password in `.env` (`OWNER_EMAIL`, `OWNER_PASSWORD`).
4. The API's own description is at http://localhost:8080/swagger-ui.html (OpenAPI JSON at `/v3/api-docs`). `make backend` turns it on for you with `OPENAPI_ENABLED=true`; it is off unless that is set, so a deployed site does not publish it.
5. `make stop` stops PostgreSQL (your data is kept). `docker compose down -v` also deletes it.

These are shortcuts for the commands behind them: `docker compose up -d`, `cd backend && ./mvnw spring-boot:run` and `cd frontend && npm install && npm run dev`.

### Settings

Settings come from environment variables; locally they live in the git-ignored `.env` at the repo root (the template is `.env.example`, plain `KEY=VALUE` lines without quotes). The ones you are likely to set:

| Setting | What it does |
| --- | --- |
| `JWT_SECRET`, `OWNER_EMAIL`, `OWNER_PASSWORD` | Added by `make setup`. The key signs the login cookie; the owner account is created from the other two when the API first starts |
| `BUSINESS_ADDRESS`, `BUSINESS_EMAIL`, `BUSINESS_HOURS` | What the invoice prints and the landing page's Visit us section shows. Blank until the owner confirms them, and what is blank is left out, never replaced by a placeholder |
| `DELIVERY_FLAT_FEE` | The flat fee a delivery order pays, in LKR (0 until the owner sets it) |
| `BANK_NAME`, `BANK_ACCOUNT_NAME`, `BANK_ACCOUNT_NUMBER` | Where bank transfers go; shown on the order confirmation and invoices only when all three are set |
| `OPENAPI_ENABLED` | `true` publishes the API description (development and staging only) |

Never put real secrets in a committed file.

## Put it on a server

`deploy/` holds the production setup: Docker images for the API and the website, a Docker Compose file that runs them with PostgreSQL, Caddy (which gets the HTTPS certificate by itself), and a nightly backup service that keeps seven days of backups, plus a script to restore one. [docs/07-deployment.md](docs/07-deployment.md) is the step-by-step guide: what a server needs, the first start, updating, backups, restoring and looking after it. `make deploy-check` tries the whole thing on your own computer and removes it again.

## Tests

```bash
make test    # backend tests (each run starts its own throwaway PostgreSQL) and frontend tests
make e2e     # the four journeys and an accessibility check of every page, in a real browser against a throwaway copy of the whole system, then proves a backup of it restores exactly (needs Docker)
make deploy-check   # the production setup (Docker, HTTPS, backup and restore) tried on this computer (needs Docker; minutes)
```

CI runs four checks on every pull request: **Backend tests**, **Frontend build** (lint, tests, build), **Browser journeys** (the same as `make e2e`) and **Repo rules** (`BASE_REF=development bash .github/scripts/check-repo-rules.sh` runs them locally). The CI machine has no graphics card, so the 3D scene is drawn in software and the page can stall for a second or two at a time; to see what CI sees, run `E2E_BROWSER_ARGS="--disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader" make e2e`.

## The seven business rules

Enforced in the backend (not just the screens) and tested before the code was written.

| Rule | In one line |
| --- | --- |
| R1 Consultation gate | A treatment can be requested only by a logged-in customer whose latest consultation record, made by the owner, says Suitable |
| R2 A request is not a booking | Every appointment starts Requested; only the owner's Confirm makes it Confirmed |
| R3 No double booking | Confirming or rescheduling fails if it overlaps another confirmed appointment of the same staff member or room |
| R4 An invoice is not a payment | Invoices start Unpaid; only payments the owner records make them Partially paid or Paid |
| R5 Purchases are not consumption | The monthly report is raw material purchase spending, with no usage or cost-of-goods figure |
| R6 Sales are not profit | No profit figure anywhere |
| R7 Prices come from the server | Order and invoice totals are worked out from stored prices; whatever the browser sends as a total is ignored |

## Where things are

| Folder | What is in it |
| --- | --- |
| `frontend/` | The Next.js site and dashboard (`src/app` routes, `src/components`, `src/lib`), and the Playwright journeys (`e2e/`) |
| `backend/` | The Spring Boot API, by feature: `auth`, `catalog`, `orders`, `booking`, `inventory`, `billing`, `customers`, `reports`, `common`; database migrations in `src/main/resources/db/migration` |
| `docs/` | The specification, API and database design, design and brand, decisions, and the demo script |
| `design/claude-design-v2/` | The v2 screen designs the frontend is built to match (`design/claude-design/` is the superseded first round, kept as history) |
| `deploy/` | The production setup: Docker Compose, Caddy, the backup and restore scripts |
| `scripts/` | Local setup, the throwaway system for the browser journeys, and the restore and deployment tests |

## Documentation

Start with [docs/README.md](docs/README.md). In short: [specification](docs/01-specification.md), [API design](docs/02-api-design.md), [database design](docs/03-database-design.md), [design and brand](docs/04-design-and-brand.md), [decisions and open questions](docs/05-decisions-and-open-questions.md), the [deployment guide](docs/07-deployment.md), the [owner's guide](docs/08-handover-guide.md) (add a product, handle an order and a booking, record a purchase, issue an invoice), and the [demo script](docs/06-demo-script.md): a 30 minute walk through everything the owner can do, which also shows each business rule working.

## Working on it

`main` is the stable, demo-ready branch and `development` is where work comes together. Nobody commits to either directly: branch from `development` (`feature/...`, `fix/...`, `docs/...`), open the pull request into `development`, and merge when the four checks are green. [CLAUDE.md](CLAUDE.md) has the conventions the code follows.
