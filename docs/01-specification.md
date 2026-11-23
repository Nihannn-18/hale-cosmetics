# Hale Cosmetics: Product Specification

Status: version 1 scope, agreed November 2026. Source of truth for what the system does. If code and this file disagree, fix one of them in the same pull request.

Related files: [API design](02-api-design.md), [database design](03-database-design.md), [design and brand](04-design-and-brand.md), [decisions and open questions](05-decisions-and-open-questions.md).

## 1. What this project is

Hale Cosmetics is a cosmetics and aesthetic salon in Sri Lanka. This project builds one integrated platform for it:

- a **public website** with an online store and online booking requests for consultations and treatments;
- a **login-protected owner dashboard** that runs orders, appointments, raw materials, and invoices from one database.

It is a group assignment for the module Digital Business Environment (University of Moratuwa, IT&M). The module follows six Go-Digital phases; reports are due Week 6 (analysis), Week 10 (strategic), Week 14 (business plan), and the oral presentation is Week 15. The system is also intended to be genuinely usable by the owner.

### Business today (confirmed by the owner)

- Hale sells its own cosmetics (serums, creams, soaps, body butters, hair oil). Product sales are the largest revenue source.
- Hale makes these products in-house from purchased raw materials.
- Hale provides aesthetic treatments under the name Hale Aesthetic (for example Hydra Facial, facials, lip blushing).
- A consultation is mandatory before any treatment.
- Customers book by phoning the owner. There is no booking system.
- Treatment payments are cash or online bank transfer. No payment gateway is used.
- The owner keeps a WhatsApp Business product catalogue, which is the source of the starting product list.

### Problems and how version 1 solves them

| Problem | Solution in version 1 |
| --- | --- |
| Phone-only bookings | Online consultation and treatment requests; owner confirms each; calendar view |
| Consultation rule is unenforced | Treatment requests unlock only after the owner records a completed consultation with a suitable outcome |
| No online store for the main revenue line | Product catalogue, cart, checkout with delivery or collection |
| Raw material stock is unclear | Purchase records, stock balances, low-stock list |
| No month-by-month cost view | Monthly raw material purchase report with month comparison |
| Hand-written bills | Branded invoices generated from orders and appointments; owner records payments |

## 2. Users and roles

| Actor | Account | Can do |
| --- | --- | --- |
| Guest | none | Browse catalogue and services, place orders, request consultations, look up a guest order by reference number and phone |
| Customer | optional, role `CUSTOMER` | Everything a guest can, plus order and booking history, and treatment requests once eligible |
| Owner | role `OWNER`, seeded | Everything in the dashboard. The only person who confirms bookings, records consultations, records payments, and sees consultation notes |

There is a single owner account in version 1. There are no staff logins. Staff and rooms exist only as `resources` used for clash checks.

## 3. Scope

### Decisions locked

| Topic | Decision |
| --- | --- |
| Customer accounts | Optional. Guests can order and request consultations; customers may register to see history. Treatment requests need an account |
| Raw material usage | Not in v1. Purchases and stock received only, plus manual stock adjustments |
| Order fulfilment | Customer chooses delivery or collection at checkout |
| Order payment | Cash (on delivery or collection) or bank transfer. Owner marks payment received. No gateway |
| Finished-product stock | Simple in-stock / out-of-stock flag per product |
| Frontend | Next.js (TypeScript) |
| Backend | Spring Boot (Java 21, Maven) REST API |
| Database | PostgreSQL 17 |
| Deployment | Deferred; to be decided with the owner (see decisions file) |
| Reschedule | An action, not a status: the owner picks a new time, the clash check runs, and the appointment stays `CONFIRMED` |
| Reference numbers | Plain database sequences: `ORD-000123` (orders), `BKG-000045` (appointments), `HC-0007` (invoices); never reused |
| Messaging | No email or SMS in v1. The owner can open a pre-filled WhatsApp chat with a customer (A18); the system sends nothing |

### In scope (must-have)

1. Product catalogue and shopping cart with checkout
2. Order management in the dashboard
3. Aesthetic service listings and consultation booking requests
4. Treatment booking requests, gated by a recorded consultation
5. Owner confirmation of bookings, and a calendar with clash prevention
6. Raw material purchases, stock balances, and low-stock list
7. Monthly raw material purchase report with month-to-month comparison
8. Invoices for orders and appointments, with payment method and status recording, and a branded printable/PDF invoice
9. Secure owner login, HTTPS, daily backups
10. Optional customer accounts (registration, login, order and booking history)
11. Dashboard overview with summary tiles (built last, in phase 6)
12. A WhatsApp link on order and appointment detail so the owner can message a customer in one click

### Next (should-have, after v1)

Raw material usage recording, owner-defined available slots, CSV/PDF report export.

### Future (only if the owner confirms)

Payment gateway, email/SMS notifications, loyalty programme, production costing and profit reporting, advanced analytics.

### Explicitly out of scope

Online card payments, profit or total-cost reporting (only purchase costs are confirmed), payroll, multi-branch support, wishlist, product ratings and reviews, compare, countdown offers, blog.

## 4. Business rules (R1 to R7)

The backend must enforce these. The UI only reflects them. Every rule gets an automated test written before the code.

| # | Rule | Enforcement |
| --- | --- | --- |
| R1 | Consultation gate: booking a consultation never unlocks a treatment | Treatment request endpoint requires a logged-in customer and rejects anyone whose most recent non-revoked consultation record (recorded by the owner) is not `SUITABLE` |
| R2 | A request is not a booking | Every appointment starts as `REQUESTED`; only the owner's Confirm moves it to `CONFIRMED` |
| R3 | No double booking | Confirming (or rescheduling) fails if it overlaps another confirmed appointment on the same resource (staff or room). Checked in the transaction and backed by a database constraint |
| R4 | An invoice is not a payment | Invoices are created `UNPAID`; only owner-recorded payments change status to `PARTIALLY_PAID` or `PAID`. Overpayment is rejected |
| R5 | Purchases are not consumption | The monthly report is labelled raw material purchase expenditure. No usage or cost-of-goods figure in v1 |
| R6 | Sales are not profit | No profit figure anywhere (API or UI). Only sales totals and purchase totals |
| R7 | Prices come from stored data | Order and invoice totals are calculated server-side from catalogue prices. Client-submitted totals are ignored. Order items and invoice lines copy name and price at creation |

Consultation outcomes: `SUITABLE`, `NOT_SUITABLE`, `FOLLOW_UP`. `FOLLOW_UP` requires a new consultation before treatment. Decided 2026-11-09: the customer's most recent non-revoked consultation record decides. A completed `SUITABLE` consultation unlocks treatment requests for all treatments; a later `FOLLOW_UP` or `NOT_SUITABLE` record removes access until a new `SUITABLE` record is made. The owner can also revoke a record at any time.

## 5. Functional requirements

IDs are used in code comments, tests, and the assignment report. Priority M = must-have for v1. S = in v1 but built last, and the first to be cut if time runs short.

### Customer website

| ID | Requirement | Pri |
| --- | --- | --- |
| C1 | Home page introducing Hale, featured products and services, contact details | M |
| C2 | Product list with search and category filter; product detail with images, price, availability | M |
| C3 | Cart: add, change quantity, remove; live total | M |
| C4 | Checkout as guest or logged-in customer: name, phone, email, delivery or collection, address if delivery, preferred payment (cash or bank transfer) | M |
| C5 | Order confirmation page with reference number, and bank transfer details when chosen | M |
| C6 | Service list with description, price, duration | M |
| C7 | Consultation request form: contact details, preferred date and time, concern notes | M |
| C8 | Treatment request form, available only to customers with an eligible consultation record; otherwise shows the consultation requirement | M |
| C9 | Optional registration and login; account page with order and booking history | M |
| C10 | Booking confirmation page with reference number and status Requested | M |

### Owner dashboard (login protected)

| ID | Requirement | Pri |
| --- | --- | --- |
| A1 | Secure login with role `OWNER`; session timeout | M |
| A2 | Appointment inbox: filter by status and type; confirm, reject, reschedule, cancel with a reason | M |
| A3 | Record consultation completion and outcome (Suitable, Not suitable, Follow-up needed) with notes | M |
| A4 | Calendar (day, week, month) of confirmed appointments; clash check on confirm | M |
| A5 | Product CRUD: name, description, images, price, in-stock flag, category, active or inactive | M |
| A6 | Service CRUD: name, description, price, duration, active or inactive | M |
| A7 | Order list and detail; status changes Placed, Confirmed, Ready or Dispatched, Completed, Cancelled | M |
| A8 | Raw material master: name, unit, supplier, low-stock threshold | M |
| A9 | Record purchase: material, date, quantity, unit cost, total, supplier; stock increases automatically | M |
| A10 | Manual stock adjustment with reason; full stock movement history | M |
| A11 | Low-stock list for items at or below threshold | M |
| A12 | Monthly purchase report by material with month filter and month-to-month comparison | M |
| A13 | Generate invoice from an order or an appointment; sequential invoice number | M |
| A14 | Record payment: method (cash, bank transfer), amount, date, reference; status updates | M |
| A15 | Invoice history with search; print and PDF download | M |
| A16 | Customer list with linked orders and bookings (name, phone, email) | M |
| A17 | Dashboard overview: counts of appointment requests and orders awaiting confirmation, low-stock materials, unpaid invoices with the amount outstanding, and today's appointments | S |
| A18 | WhatsApp link on order and appointment detail that opens a pre-filled chat with the customer; the system itself sends no messages | S |
| A19 | Overview figures (decided 2026-11-23): what needs her now (requests, new orders, appointments to complete, orders ready or dispatched, unpaid invoices with their age, completed work with no invoice, low materials, products out of stock but still on the shop); invoiced sales split products and treatments with what was received; best sellers; orders and bookings per week; where the orders stand. Counts and sales totals only, never profit (R6) | S |

## 6. Status lifecycles

Illegal transitions return HTTP 409 with error code `INVALID_STATUS_TRANSITION`. Allowed transitions live in one place in code per entity.

| Entity | Statuses and transitions | Who moves it |
| --- | --- | --- |
| Order | `PLACED` to `CONFIRMED` to (`READY` for collection or `DISPATCHED` for delivery) to `COMPLETED`. `CANCELLED` from `PLACED` or `CONFIRMED` | Owner |
| Appointment | `REQUESTED` to `CONFIRMED` to `COMPLETED`. `REJECTED` or `CANCELLED` from `REQUESTED`. `CANCELLED` from `CONFIRMED`. Rescheduling is an action: it moves a confirmed appointment to a new time (the clash check applies) and it stays `CONFIRMED` (decided, see decisions file) | Customer creates; owner changes |
| Invoice | `UNPAID` to `PARTIALLY_PAID` to `PAID`; `VOID` | Owner records payments; status derived from the payments total |

Status words shown in the UI match these, in sentence case (for example "Partially paid").

## 7. Non-functional requirements

- **Security:** BCrypt password hashing; JWT in an httpOnly cookie over HTTPS only; role-based access (`OWNER`, `CUSTOMER`); validation on every endpoint; rate limiting on login, registration, and order endpoints; CORS restricted to the site origin; CSRF protection because auth uses cookies.
- **Privacy:** store only name, phone, email, address, and consultation notes. Consultation notes are visible to the owner only. No card data is ever stored.
- **Data integrity:** money stored as exact decimals (LKR, two places); all multi-table changes in transactions; invoice numbers unique and never reused.
- **Usability:** responsive from 360 px phones up; owner dashboard usable on a tablet; plain language; WCAG AA contrast; visible focus; real text rather than text in images.
- **Performance:** public pages load in under 3 seconds on a typical mobile connection; list endpoints paginated; 3D scenes lazy-loaded with a still fallback.
- **Reliability:** daily automated database backup, 7-day retention minimum; one restore test before handover.
- **Maintainability:** layered backend, API documented with OpenAPI, database changes only through Flyway migrations, README for setup.
- **Localization:** currency LKR; time zone Asia/Colombo; English UI in v1 (Sinhala and Tamil are future options).

## 8. Key journeys

1. **Order a product (guest).** Browse shop, add to cart, checkout with name, phone, email, fulfilment, payment preference. Server computes totals, creates the order `PLACED`, returns a reference. Owner confirms, prepares, marks `READY`/`DISPATCHED`, then `COMPLETED`; generates an invoice and records the payment.
2. **Consultation to treatment.** Customer requests a consultation (guest or account). Owner confirms a time, completes the consultation, and records an outcome. If `SUITABLE`, the customer can request a treatment. The owner confirms it (clash check), completes it, invoices it, and records payment.
3. **Purchase to report.** Owner records a raw material purchase; stock rises and a stock movement is written; the purchase appears in that month's report; the month-comparison view shows the change.
4. **Order or appointment to invoice to payment.** Owner generates a branded invoice (`UNPAID`), downloads the PDF, records a full or partial payment; status updates automatically.

## 9. Branded invoice

The owner's main requested feature: a professional, branded A4 bill for orders, consultations, treatments, and packages.

- Header: the owner's logo file (never redrawn), business name, address, phone, email.
- Details: invoice number, issue date, customer name, phone, email, order or booking reference.
- Lines: description, quantity, unit price, line total in LKR.
- Totals: subtotal, discount, total; amount paid and balance due if partially paid.
- Payment: method, status (Unpaid, Partially paid, Paid, Void), bank details for transfers.
- Footer: thank-you line, contact details, owner's terms.
- Void invoices show a clear Void mark and are never deleted.
- One Thymeleaf template rendered to PDF, plus a print stylesheet with the same layout.

## 10. Configuration values (not tables)

These are small business settings, kept as configuration rather than database tables in v1. Proposed, to confirm with the owner.

| Value | Where | Default |
| --- | --- | --- |
| Business name, address, phone, email, opening hours, invoice footer text | `application.properties` (`hale.business.*`); the public site reads them from `GET /business` | Placeholders; phone `0777654756` appears on the owner's flyers |
| Bank account details for transfers | Environment variables (not in Git) | none |
| Flat delivery fee | `hale.delivery.flat-fee` | 0 until the owner sets it |
| Owner seed account email | Environment variable | none; password also from environment |

## 11. Seed data (starting catalogue)

Taken from the owner's WhatsApp Business catalogue screenshots. Prices in LKR and all names are to be confirmed with the owner before launch.

| Category | Product | Size / note | Price |
| --- | --- | --- | --- |
| Serums | Alpha Arbutin Serum | 15 ml | 2,000 |
| Serums | Pimple Care Serum | 15 ml | 2,500 |
| Serums | Rejuvenating Serum | 15 ml | 2,000 |
| Sun care | SPF Cream | SPF 50 PA+++ | 1,750 |
| Sun care | Sunscreen Serum | | 2,000 |
| Whitening | Whitening Face Cream | | 1,750 |
| Whitening | Whitening Body Butter | | 4,500 |
| Whitening | Coconut Body Butter | | 4,000 |
| Whitening | Pigmentation Cream | | 3,500 |
| Blemish care | Pimple Care Cream | | 3,000 |
| Soaps | Charcoal Soap | | 1,000 |
| Soaps | Kojic Soap | | 1,500 |
| Hair | Herbal Hair Oil | | 1,250 |
| Hair | Minoxidil Serum | Medicine-like product; label neutrally ("hair growth support"), confirm wording with the owner | 4,500 |
| Body | Stretch Mark Serum | | 2,250 |

Services (Hale Aesthetic): Hydra Facial 15,000; Facials 7,500; Lip Blushing 10,000. Durations and consultation fee are not yet known. The seed uses the design's placeholders: Consultation 2,500 (30 minutes), Hydra Facial 60 minutes, Facials 45 minutes and Lip Blushing 90 minutes. Product and service wording in the seed comes from the design prototype and must be reviewed by the owner before launch.

Catalogue tagline: "Elevating your natural beauty through advanced, personalized aesthetic treatments and expert skincare."

## 12. Assumptions and constraints

- Single branch, single owner login, one staff resource and one room until the owner says otherwise.
- Delivery and collection both allowed; delivery charge handled by the flat fee setting.
- Invoices for services are issued by the owner after the appointment.
- The team is learning Spring Boot; work proceeds in small vertical slices.
- Deployment, budget, and who maintains the system after handover are undecided.

## 13. Glossary

- **Request**: what a customer submits for an appointment. Not a booking until confirmed.
- **Consultation record**: the owner's note of a completed consultation and its outcome.
- **Eligible customer**: has a non-revoked `SUITABLE` consultation record.
- **Resource**: a staff member or room used for clash checks.
- **Stock movement**: one row per change to raw material stock (purchase or adjustment).
- **Product plate**: the code-rendered product picture used until the owner supplies real photographs (see design file).

## 14. Acceptance (demo script)

The owner can, without help: add a product with an image and see it on the site; receive and process a guest order; receive a consultation request, confirm it, record a Suitable outcome; see that customer's treatment request unlock, confirm it, see the clash check refuse an overlapping confirm; record a purchase and see it in the monthly report; generate an invoice for an order and a treatment, download the branded PDF, and record a partial then full payment. Automated tests exist for R1 to R7 and pass in CI.

## 15. Traceability

| Requirement | API area | Tables |
| --- | --- | --- |
| C1 to C3, A5, A6 | Catalogue | `product_categories`, `products`, `services` |
| C4, C5, A7 | Orders | `orders`, `order_items`, `customers` |
| C6, C7, C8, C10, A2, A3, A4 | Booking, consultations, calendar | `appointments`, `consultation_records`, `resources` |
| C9, A1, A16 | Auth, customers | `users`, `customers` |
| A8 to A12 | Inventory, reports | `suppliers`, `raw_materials`, `raw_material_purchases`, `stock_movements` |
| A13 to A15 | Billing | `invoices`, `invoice_lines`, `payments` |
| A17 | Dashboard summary | none (counts over existing tables) |
| A18 | none (link built in the frontend from the customer's phone) | none |
