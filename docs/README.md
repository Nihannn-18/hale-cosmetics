# Hale Cosmetics: project documentation

Read this folder before changing code. It explains what the system is, how it behaves, and why decisions were made, so nobody has to re-explain the project.

## Reading order

| File | Read it for |
| --- | --- |
| [01-specification.md](01-specification.md) | What the project is, scope, business rules R1 to R7, requirements C1 to C10 and A1 to A16, lifecycles, seed catalogue, acceptance |
| [02-api-design.md](02-api-design.md) | Every endpoint, request and response shapes, error codes, auth, which rule each endpoint enforces |
| [03-database-design.md](03-database-design.md) | The 17 tables as PostgreSQL SQL, constraints, sequences, reports, migration plan |
| [04-design-and-brand.md](04-design-and-brand.md) | Brand, the v2 visual language, photographs and product pictures, motion, screens |
| [05-decisions-and-open-questions.md](05-decisions-and-open-questions.md) | Stack and workflow decisions, assumptions to confirm, phases, deployment options, risks, owner questions |
| [06-demo-script.md](06-demo-script.md) | A 30 minute walk through everything the owner can do, step by step, which also shows each business rule working |
| [07-deployment.md](07-deployment.md) | Putting the system on one server with HTTPS, nightly backups and a tested restore: first start, updating, restoring, looking after it |
| [08-handover-guide.md](08-handover-guide.md) | The owner's guide, in plain steps: add a product, handle an order and a booking, record a purchase, issue an invoice |

## One-paragraph summary

Hale Cosmetics is a cosmetics and aesthetic salon in Sri Lanka. The system is a public website (online store, consultation and treatment requests) plus a login-protected owner dashboard (orders, appointments, raw material purchases and stock, branded invoices). Stack: Next.js frontend, Spring Boot backend, PostgreSQL, Flyway, Docker Compose. The seven business rules R1 to R7 (consultation gate, request is not a booking, no double booking, invoice is not payment, purchases are not consumption, sales are not profit, prices come from the server) are enforced in the backend and tested first.

## How to use these docs

- **Claude Code:** read `CLAUDE.md`, then `docs/01-specification.md`, then the file for the area you are working on. Propose a plan before writing code. Follow the project skills in `.claude/skills/`.
- **Keep them true:** if a pull request changes behaviour, an endpoint, or a table, update the matching doc in the same pull request. Requirements keep their IDs (C1, A7, R3) so tests and commits can refer to them.
- **Order of precedence if files disagree:** specification, then API design and database design, then design and brand. Fix the disagreement; do not guess.
- **Never put secrets in these files** (bank details, passwords, keys).

## Status

Version 1 scope agreed and built through phase 6 (catalogue, orders, booking and the consultation gate, inventory and reports, billing, customers and the overview). Phase 7 is the landing page, browser tests, the API description, the README and the demo script, and then deployment; the phases and every decision are logged in the decisions file.
