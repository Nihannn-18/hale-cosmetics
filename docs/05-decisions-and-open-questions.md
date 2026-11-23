# Hale Cosmetics: Decisions, Workflow, Risks, and Open Questions

## 1. Architecture and stack decisions

| Topic | Decision |
| --- | --- |
| Architecture | Decoupled web app. Next.js frontend calls a Spring Boot REST API, which owns all business rules and the PostgreSQL database. The frontend never touches the database |
| Backend structure | Modular monolith, one Spring Boot app, packages by feature under `lk.halecosmetics.backend`: `auth`, `catalog`, `orders`, `booking`, `inventory`, `billing`, `customers`, `reports`, `common`; each with controller, service, repository, entity, DTO |
| Frontend | Next.js App Router, TypeScript, Tailwind, shadcn/ui, React Hook Form, Zod, TanStack Query, Framer Motion, React Three Fiber. React Compiler on, Cache Components off |
| Backend libraries | Java 21, Maven, Spring Web, Data JPA, Security, Validation, Actuator, Flyway, springdoc-openapi |
| Database | PostgreSQL 17, Flyway migrations, `ddl-auto=validate` |
| Auth | Spring Security, JWT in an httpOnly cookie, BCrypt, roles `OWNER` and `CUSTOMER`, CSRF protection |
| Invoice PDF | Thymeleaf template to PDF with openhtmltopdf (decided 2026-11-19), logo and fonts embedded |
| Images | Stored through an `ImageStorage` interface: local disk (git-ignored folder) while developing, and Cloudinary or an S3-compatible bucket chosen when hosting is decided. Only URLs are stored in the database |
| Config format | `application.properties` (not YAML), because the team finds it easier to learn |
| Testing | JUnit 5, Spring Boot Test, Testcontainers; Vitest and Playwright. Tests for R1 to R7 are written before the code. Backend integration tests run against a PostgreSQL 17 container that Testcontainers starts once per test run, so they never touch the development database |
| Payments | No gateway. Cash or bank transfer, recorded by the owner |
| Finished-goods stock | Simple in-stock flag per product |
| Raw material usage | Not in v1 |

## 2. Interpretations and decisions

Items marked **Decided** were settled on 2026-11-09. The others are assumptions to confirm.

1. **Reschedule. Decided.** Rescheduling is an action: the owner picks a new time, the clash check runs, and the appointment stays `CONFIRMED` with the new time. No separate `RESCHEDULED` status exists, and the customer is not asked to agree.
2. **Latest consultation decides. Decided.** If a customer has several consultation records, the most recent non-revoked one decides eligibility. A later `FOLLOW_UP` or `NOT_SUITABLE` removes treatment access until a new `SUITABLE` record is made.
3. **Treatment requests need an account. Decided.** The treatment endpoint requires a logged-in customer, so eligibility is checked against a known customer record. Guests can still order and request consultations.
4. **Linking guests to accounts. Decided.** Registering links the account to an existing guest customer row only when both the normalised email and the normalised phone match; otherwise a fresh record is created. There is no email verification in v1, so this is a deliberate middle ground: knowing someone's email alone is not enough to claim their history. Add email verification later (see future items).
5. **Resource for consultations.** Each confirmed appointment holds one resource (default staff resource; the owner may pick the room). One staff resource and one room are seeded.
6. **Invoice and void.** A void invoice frees the order or appointment so a replacement invoice can be issued. The void number is never reused.
7. **Delivery fee.** A single flat fee from configuration. Delivery areas and charges are an open question.
8. **Product table additions.** `packaging_type`, `size_label`, `image_alt` were added to `products`, and `subtotal`/`delivery_fee` to `orders`, beyond the original column list.

### Decision log, 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Customer accounts | Registration and login are built in phase 2, together with owner login | Phase 4 can build and test treatment requests (R1) end to end |
| Dashboard overview | Included in v1 as requirement A17, built last in phase 6, with one `GET /admin/summary` endpoint | The first thing to cut if time runs short |
| Messaging | No email or SMS. Dialog copy is reworded and the owner gets a WhatsApp link (A18) | No notification features; wording in the design prototype changes |
| Reference numbers | `ORD-000123`, `BKG-000045`, `HC-0007` | The prototype's sample numbers are placeholders |
| Secrets | Environment variables only; no `local.properties`. `application.properties` keeps harmless dev defaults such as `${DB_PASSWORD:hale_dev_password}`, and also imports the git-ignored repo-root `.env` (optional) | One `.env` serves both Docker Compose and Spring; real environment variables win over it, and deployed environments need no `.env` |
| Product images | Local disk behind an `ImageStorage` interface now; cloud provider chosen at deployment | Phase 2 needs no cloud account or API keys |
| Build order | Secrets fix, then finish phase 1 (security base with an open health endpoint, first backend test, Tailwind design tokens, frontend health page), then phase 2 | Three small pull requests before the catalogue |

### Decision log, phase 2 plan, 2026-11-09

Phase 2 is built as eight pull requests: 0 test foundation, 1 catalogue read API, 2 shop pages, 3 login backend, 4 rate limiting and customer registration, 5 login pages and dashboard shell, 6 catalogue admin backend, 7 dashboard catalogue pages.

| Topic | Decision | Effect |
| --- | --- | --- |
| Backend tests | Run against a PostgreSQL 17 container started by Testcontainers, once per test run (pull request 0) | Tests never touch the development database and only need Docker running |
| JWT | Spring Security's built-in support (`spring-boot-starter-oauth2-resource-server`), signed with `JWT_SECRET` | No third-party JWT library to pin |
| Development secrets | `make setup` creates `.env`: it adds a random `JWT_SECRET` and a random owner password when they are missing and never overwrites existing values. The backend refuses to start without `JWT_SECRET` and says what to do | Nothing secret in Git, and one command for a new developer |
| Rate limiting | Bucket4j, per client address, on login and registration first | Version pinned by hand (it is not in Spring Boot's BOM) |
| Landing page (C1) | Its own pull request after phase 2; the holding page stays at `/` (replaced by a working home page on 2026-11-13, see the decision log below) | Phase 2 stays focused on login and the catalogue |
| Migrations | `V2` tables (users, customers, categories, products, services), `V3` catalogue seed, then orders `V4`, booking `V5` (with the `resources` seed), inventory `V6`, billing `V7` | The later numbers in the first migration plan shift up by one |
| Token lifetime | Owner 2 hours, customer 7 days, no refresh tokens in v1 | Short owner session, as the security notes require |
| Auth cookie | httpOnly, Secure, `SameSite=Strict`; `Secure` can be switched off for local http if a browser refuses it | Works across the `www` and `api` subdomains of one site |
| Product images | JPG, PNG or WebP up to 5 MB, alt text required, stored through the `ImageStorage` interface | |
| Treatment durations and consultation | The treatments are seeded with the design's placeholder durations (60, 45 and 90 minutes). A Consultation row (kind `CONSULTATION`, 30 minutes, 2,500) lives in `services` | Consultations have a price that invoices can copy; to confirm with the owner |
| Product text | `products.how_to_use` is added, and the seed uses the design's wording, marked provisional. Minoxidil Serum is neutral and has no usage text | The owner reviews all copy before launch (open question 15) |

### Decision log, phase 2 pull request 2 (shop pages), 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Plate tint | Taken from the category by name: Serums sand, Sun care champagne, Whitening blush, Blemish care sage, Soaps champagne, Hair sand, Body blush. A category the owner adds later falls back to sand. The map is `frontend/src/lib/plate.ts` | No backend change. The prototype's per-product tones are not reproduced. A tone column on categories can come with category admin (pull request 6) |
| Soap bar colour | Read from the product name (charcoal, kojic), any other soap gets a plain bar | The API has no colour field |
| Add to cart | The product page shows price, stock and Ask on WhatsApp. The quantity stepper, Add to cart and the line "Price comes from the catalogue and cannot be changed at checkout" join in phase 3 | No control that does nothing before the cart exists |
| Treatments | A read-only list of name, duration, description, price and the "Consultation first" or "No gate" label. The detail page and the request buttons arrive in phase 4 with the consultation form and the R1 gate | The prototype's detail page text ("who it suits", "what happens next") is placeholder |
| Header and footer | Only pages that exist: the nav is Shop and Treatments, with no Account or Cart icons yet, and the footer has the Shop category links (from the API), Treatments and the phone number. Phones get the Landing design's menu overlay, because the Public Screens design has no narrow nav | Items are added as their pages ship |
| Shop list | One request for up to 100 products and no pager (the API maximum). Category chips and the name search live in the address (`/shop?category=3&q=serum`), and the search runs when Enter is pressed | Add a pager when the catalogue nears 100 products, and live search if the owner wants it |
| Out of stock on a card | A muted "Out of stock" next to the price. Out-of-stock products stay listed (API design) | The prototype shows no marker |
| Fetching | Server-side from `API_BASE_URL`, never cached, 3 second timeout. Pages are rendered per request, so the build needs no API | The owner's changes show at once |
| Error and loading states | The prototype's clay error box and skeleton grid. The product and treatments pages reuse the error box with their own title. The sentence "Nothing has been lost from your cart" is left out until the cart exists | A product that does not exist is a real HTTP 404 |
| Shades beyond the colour table | `espresso-800` (dark button hover), `champagne-300` and `on-espresso` (footer gold and text) are added to the tokens. The tests name the design file each comes from | |
| Business details | `frontend/src/lib/business.ts` holds the name, the phone number and its WhatsApp link only | The address, hours, email and bank details come when the owner confirms them |

### Decision log, phase 2 pull request 3 (login backend), 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Token check | A custom cookie reader gives Spring Security the token from `hale_session`. A token that fails to decode is treated as no token | An old cookie never turns a public page into a 401 |
| Signing key | `JWT_SECRET` must be 32 or more characters. The backend refuses to start without it and says to run `make setup`. Tests use a throwaway key set in the Maven surefire settings | Nothing secret in Git, and CI needs no setup |
| Owner account | Created on first start from `OWNER_EMAIL` and `OWNER_PASSWORD` (10 or more characters), only when no owner exists. Without them the backend starts and logs a warning | Changing the variables later does not change an existing owner |
| `make setup` | `scripts/setup-env.sh` adds a random `JWT_SECRET`, `OWNER_EMAIL` and `OWNER_PASSWORD` to `.env` when missing or empty, and prints the owner login once. `make backend` runs it first | One command for a new developer |
| Disabled accounts | `GET /auth/me` re-checks that the account is enabled. Admin endpoints trust the token until it expires (2 hours for the owner) | Acceptable for one owner; revisit with more staff |
| Logout | Clears the cookie only. The token itself stays valid until it expires | No token revocation list in v1 |
| CSRF | A cookie token repository with a plain handler and a filter that makes the cookie appear on every response | Login and logout need the token too |

### Decision log, phase 2 pull request 4 (rate limiting and registration), 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Registration logs in | `POST /auth/register` answers 201 and sets the login cookie | No second step for a new customer |
| Guest link | The account takes over a guest `customers` row only when the normalised email AND phone both match and no account owns it. The oldest match wins. The record's name becomes the one given at registration | Decision of 2026-11-09, now enforced and tested both ways |
| Phone format | Stored as digits with the country code (`94771234567`). `Normalise.phone` accepts `0771234567`, `077 123 4567`, `+94 77 123 4567`, `0094...`, `94...` and `771234567`, and rejects anything else. It is a Bean Validation rule (`@SriLankanPhone`), so all problems show together | Orders and bookings will use the same function |
| Input trimming | Name, email and phone are trimmed before validation. The password is left as typed | Pasted values with spaces still work |
| Rate limits | Bucket4j 8.22.0: login 10 a minute, registration 10 an hour, per client address. The filter runs before CSRF and login, so every attempt counts and the 429 carries the CORS headers | Idle addresses are forgotten, so memory stays small |
| Behind a proxy | The limiter uses the caller's network address. When the site is deployed behind a proxy, forwarded headers must be configured or everyone shares the proxy's address | A deployment task for phase 6 |
| Email already taken | `409 EMAIL_TAKEN`, settled by the unique index on `lower(email)` even when two people register the same email at once | Tested with five parallel requests |

### Decision log, phase 2 pull request 5 (login pages and dashboard shell), 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Who calls the API | The browser calls the API directly with `credentials: "include"` and the CSRF header. It reads the address from `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8080`). Pages built on the server pass the `hale_session` cookie on by hand to `GET /auth/me` | No second backend in the middle. When deployed, set `COOKIE_DOMAIN` so `www` and `api` share the cookie |
| Dashboard access | `/admin/(app)` checks the session on the server and sends anyone who is not the owner to `/admin/login`. The API checks the role again on every admin call | The front door is friendly, the API is the lock |
| Owner form | Refuses a customer's login with the same "Email or password is incorrect." and ends that login | The form never reveals which kinds of account exist |
| Redirect after login | Only a path on this site is followed (`?next=`); anything else falls back | No open redirect |
| Customer pages | `/account/login`, `/account/register` and `/account` are **not in the approved designs** (which show only the owner's sign in). They reuse the sign-in form style. `/account` shows name and email and a log out button; order and booking history arrives in phases 3 and 4 | The team should replace these layouts when a design exists |
| Dashboard menu | Only Overview for now. The overview page says it is being built instead of showing numbers that are not real (A17 is built last) | Products and Services join in pull request 7 |
| Forms | React Hook Form with Zod. The API stays the judge: its field errors, `EMAIL_TAKEN` and 429 are shown on the form | Phone rules in `src/lib/phone.ts` match the backend's `Normalise.phone` and share its test cases |
| Colour tokens | `sand-250` (active menu item), `sand-400` and `sand-500` (the sign-in page's placeholder panel) are added, each tested against the Dashboard design | |

### Decision log, phase 2 pull request 6 (catalogue admin backend), 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Photo checks | The type is read from the file's own bytes (JPEG, PNG or WebP). Name and Content-Type are ignored. SVG and GIF are refused. 5 MB limit. Alt text required. Stored name is a random UUID | A renamed text or script file cannot become a "photo" |
| Photo storage | `ImageStorage` interface, `LocalImageStorage` writes to `backend/uploads` (git-ignored) and the backend serves it read-only at `/media`, cached for a year because names never change | Swap in a bucket at deployment without touching the rest. Only the URL is in the database |
| Replacing a photo | The new file is saved and the product updated first, then the old file is removed | A failed upload never leaves a product without its previous photo |
| Missing files | A path or photo that is not there answers a JSON `404 NOT_FOUND` | Without it the real server's error dispatch turned the 404 into a 401 (same cause as the finding in pull request 3) |
| Product fields | Price at most two decimals, refused not rounded. Optional text trimmed, blank means not set. Unknown category is a field error on `categoryId` | The dashboard form can show each problem next to its field |
| Categories | Owner can list, add and rename or reorder them. A duplicate name (ignoring case) is `409 CATEGORY_EXISTS`. A tone per category is still the frontend map | No category screen in the designs, so the dashboard has none yet |
| Never deleted | Products are only switched off (`active`), as before | Old orders and invoices can always point at them |
| Tests | Real HTTP, a throwaway photo folder per test class, and test data named `Zz Test...` that each test removes | The seeded catalogue that other tests count is left alone |

### Decision log, phase 2 pull request 7 (dashboard catalogue pages), 2026-11-09

| Topic | Decision | Effect |
| --- | --- | --- |
| Menu | Overview, Products and Services, in the design's order. The rest joins with its phase | A page appears in the menu only when it exists |
| Products list | The design's table with plate thumbnails. The In stock and Active switches in each row work: they send a PATCH and refresh the list. No search box yet (the owner's list API has no search) and no pager (one page of up to 100) | Search and a pager can follow when the catalogue grows |
| Product form | The design's fields plus Packaging (it picks the plate drawing) and How to use. The photo preview is the same plate or photo the shop shows, drawn from what is typed. A photo needs a description (alt text) | Creating saves the product first, then uploads the photo. If the upload fails the product exists and the next save updates it |
| Photo checks in the browser | JPG, PNG or WebP up to 5 MB are checked before sending. The API reads the file's real bytes and has the last word | A wrong file is refused at once |
| Services | List as designed. The form (create and edit) is **not in the designs**: it reuses the product form's pieces. An inactive service shows a "Hidden" tag | The team can restyle it when a design exists |
| Categories | The API manages them, but the designs have no category screen, so the dashboard has none yet | The owner picks from the existing seven; adding one needs the API for now |
| Saved message | After a save the list shows "Product saved" or "Service saved" in the design's dark toast style | |

Superseded in redesign step 18: the owner's product and service pages follow the v2 boards (`docs/04` section 8, "v2 catalogue"). The list's In stock and Active switches are gone (the board's rows only open the form, where both are switches), the service form now has a board, and the saved message is the dashboard's notice ("Product added", "Product saved", "Service added", "Service saved").

### Decision log, phase 2 review fixes, pull request 1 (customer auth screens), 2026-11-12

Superseded in redesign step 12: the customer pages follow the v2 boards (`docs/04` section 8), and the sand scene, the scene panel and the hero's drop loop are gone. The splash alone keeps the 3D bottle (and `chooseSceneMode`). The first round's account follows, for the history.

The developer's review of phase 2 in the browser found the sign-in pages plain and one side of them empty (the owner's right half is the design's bare sand panel, and the customer pages were one narrow column). It asked for more beautiful login screens and splash, with 3D or a salon visual, and for a more polished UI with transitions. This pull request does the login screens; the next one does the motion polish.

| Topic | Decision | Effect |
| --- | --- | --- |
| Visual | The design's own 3D amber serum bottle, not a face. The imagery rule says no human faces until the owner supplies real photographs | The landing page's splash reuses the same scene later |
| Customer log in and register | A split layout (`AuthSplit`): title and form on the left, a panel with the 3D bottle on the right. The form comes first in the page. Under 768 px the panel is a 220 px banner above the form | Still not in the approved designs; the team can replace the layout |
| 3D scene | The design's `hale-scene.js` ported to React Three Fiber (`BottleScene`) with the same shapes, glass, gold and lights. The camera looks a little lower than the design's so the script line never crosses the bottle. The intro plays once, then a drop forms at the pipette's real tip position, falls and ripples every 6 seconds | Timing is in `src/lib/scene-motion.ts`; colours are in `src/lib/scene-palette.ts` and a test checks them against the design file |
| Still frame | One frame and no animation when the person asks for reduced motion, the screen is under 560 px, or the device has 4 or fewer cores (the Landing design's own rule). If WebGL cannot start, the panel stays a plain sand ground | `chooseSceneMode` in `src/lib/scene-mode.ts` |
| Loading | The 3D library is one lazy chunk (904 KB, 237 KB gzipped) fetched only in the browser after the page is shown (`next/dynamic` with `ssr: false`). The canvas fades in over 450 ms and the pixel ratio is capped at 2 | The server renders only the sand ground and the script line |
| Owner sign in | The right half is a still composition with no 3D: a lotus and plates of three real products (different packaging, read from the public API inside `Suspense`; the lotus alone if the API is down). It drifts 10 px over 16 seconds and stops for reduced motion | A test follows every import from the dashboard and fails if any path reaches the 3D library or the scene files |
| Libraries | `three` 0.186.1, `@react-three/fiber` 9.8.2 and `@types/three` 0.186.0, pinned exactly. `three` 0.187.0 was only 13 days old | `npm audit` now lists Vitest's UI-server advisory as critical. It is not from these packages and needs a major Vitest bump (with `@types/node` 22), so it waits for a decision |

### Decision log, working home page, 2026-11-13

The developer opened the site and found only the logo and "The API is running": the phase 1 holding page, outside the public layout, with no navigation and no way to sign in. They asked for a front door where an owner or a customer can sign in or visit the shop, and for the rest of the system to be built before any UI polish.

| Topic | Decision | Effect |
| --- | --- | --- |
| Home page | `/` moves into the `(site)` route group, so it has the public header and footer. It shows the Landing's headline and buttons, a Sign in section (Customers and Owner and staff), up to four in-stock products, and the phone number with an Ask on WhatsApp link | Replaces the holding page. The 3D hero, testimonials and Visit us stay for the designed landing page at the end |
| Featured products | The first four in-stock products in the shop's own order (`featuredProducts`). The API has no featured flag. The row loads inside its own `Suspense`, and the whole section is left out if there are none or the API is down | Prices come from the API (R7). The page never shows an error for something it does not depend on |
| Owner sign in link | A small link in the footer of every public page, next to the phone number, as well as the card on the home page | The dashboard is reachable without typing the address |
| API status line | Removed together with `lib/api-health.ts` and its test, because only the holding page used them. `/actuator/health` on the backend is unchanged | The health endpoint is still checked by the backend tests |
| Order of work | Phases 3 to 6 next, in order. The motion polish pull request and the designed landing page move to the end of the project | The motion items (section reveals, route fades, magnetic button, underline-draw links, field focus line) wait until the system is built |

### Decision log, phase 3 orders, pull request 1 (placing an order), 2026-11-13

Phase 3 is built as six pull requests, chosen by the developer: 1 place an order (migration `V4__orders.sql`, `POST /orders`, rule R7), 2 order lookups (guest lookup and my orders), 3 admin orders backend (list, detail, status lifecycle), 4 cart and checkout pages, 5 track an order and account history pages, 6 dashboard orders pages. The motion polish and the designed landing page stay at the end of the project.

| Topic | Decision | Effect |
| --- | --- | --- |
| Guest matching | A guest matches an earlier guest record only on phone AND email (both normalised), the same rule as registration. Account records never match, so nobody can add orders to someone's account by typing their details | A different email means a new guest record |
| Who is a guest | A logged-in owner, and an account switched off after it logged in, order as guests. A logged-in customer orders as their own record and the `customer` block is ignored | The owner has no customer record |
| Limits | 1 to 20 of one product, at most 20 lines, duplicates merged, notes 1000, address 500. Name, phone and email are required for a guest (the design validates the email) | Invented limits, to confirm with the owner |
| Unavailable products | An inactive, out-of-stock or unknown product is `409 PRODUCT_UNAVAILABLE` naming the products. Unknown ids get the same answer so nobody can probe which ids exist. Nothing is saved, not even a new customer | The cart page can say which items to remove |
| Bank details | Settings `BANK_NAME`, `BANK_ACCOUNT_NAME`, `BANK_ACCOUNT_NUMBER`, blank by default, never committed. Shown only for a bank transfer and only when all three are set, with the note `Use ORD-000123 as the payment reference.`. Until then the confirmation says we give the details when we call to confirm | The design's "Placeholder Bank PLC" is not used |
| Delivery fee | The setting `hale.delivery.flat-fee` (`DELIVERY_FLAT_FEE`), 0 until the owner sets it; a bad value stops the backend from starting. The design's "Rs. 450", "From the Colombo studio" and sample reference `HAL-2411-0184` are placeholders | Real references use the decided `ORD-000123` format |
| Rate limit | Placing orders is limited to 10 an hour per network address (`hale.rate-limit.order-per-hour`), counted on its own like login and registration | Guest lookup gets its own rule with the lookup endpoint |
| Stock | Products keep only the in-stock flag. Placing an order does not change it (finished-goods stock counts are out of scope) | The owner switches a product to out of stock by hand |
| Tests | R7 is tested three ways (a client total and prices are ignored, a later price or name change leaves an existing order alone, the server adds the fee). `OrderSchemaTests` checks every database constraint directly | Written first and seen failing |

### Decision log, phase 3 orders, pull request 2 (order lookups), 2026-11-13

| Topic | Decision | Effect |
| --- | --- | --- |
| Guest lookup | `GET /orders/{refNo}?phone=` needs the reference AND the phone, compared after normalising the phone and upper-casing the reference. It works for any order, including a registered customer's | The Track page works without a login, as in the design |
| No hints | Every miss (no such order, another phone, a missing, blank or unreadable phone) is the same `404` with the same words. A missing phone is a 404, not a 400 | Nobody can find out whether a reference exists or which part was wrong |
| Guessing | Order numbers count up one by one, so the phone is what protects an order. Lookups are limited to 10 a minute per address (`hale.rate-limit.lookup-per-minute`) and every lookup counts. Phone guessing is slowed, not made impossible | A random part in the reference could be added later if the owner wants more |
| Another customer's order | `GET /me/orders/{refNo}` answers `404`, the same as an unknown order, not the `403` that `docs/02` first said (the developer's choice) | `docs/02` changed: 403 is only for the wrong role |
| Response extras | Every order response, including `POST /orders`, now carries `customerPhone` (as stored, `94771234567`) and, for delivery, `deliveryAddress` | The confirmation page can say "We will call you on ..." for a logged-in customer too |
| History | `GET /me/orders` returns summaries (reference, status, fulfilment, total, date), newest first, 20 a page, at most 100. A test checks that the list and an order run the same number of queries however many orders or lines there are | The account page needs no extra request per order |
| Switched-off account | A customer account that was switched off after login gets `401` on `/me/orders`, as on `GET /auth/me` | The login cookie lasts days, so the account is checked on each request |
| Bank details again | A looked-up bank transfer order shows the bank details again when they are set up | A customer can pay later from the Track page |

### Decision log, phase 3 orders, pull request 3 (admin orders), 2026-11-13

| Topic | Decision | Effect |
| --- | --- | --- |
| Status rules | One place: `OrderStatus.nextFor`. The owner's buttons (`nextStatuses`) and the `409 INVALID_STATUS_TRANSITION` both come from it. A move to the status an order already has is refused. The entity refuses an illegal move too, as a last line of defence | The rules and the buttons can never disagree |
| Step dates | A date column per status on `orders` (the developer's choice, migration `V5__order_status_dates.sql`), because the design's stepper shows when each step was reached and an order passes each status at most once. Placed is `created_at`. A status history table was not needed | Booking, inventory and billing migrations move to V6, V7 and V8 in `docs/03` |
| Two owners at once | The order row is locked (`select ... for update`) while it is moved, so two identical requests give one `200` and one `409` instead of two successes | A test fires six at once, five times over |
| List search | `q` searches the order number, the name and, when it is only digits, the phone (typed any way). Dates are Colombo days, both included. Sorted newest first, 20 a page, at most 100 | A digit-only search can match both an order number and a phone |
| Not in this pull request | Marking an order paid (invoices and payments, rule R4, phase 6) and the design's "Create invoice" button. Stock is untouched by any status, cancelling included | The WhatsApp link (A18) is built in the frontend from the customer's phone |

### Decision log, security fix: CSRF check for logged-in requests, 2026-11-14

| Topic | Decision | Effect |
| --- | --- | --- |
| What was wrong | A request that carried a valid `hale_session` cookie was never checked for the CSRF token: `POST /api/v1/admin/categories` with the owner's cookie answered `201` with no `X-XSRF-TOKEN` header and with a wrong one. Spring Security's resource-server setup tells its CSRF filter to skip any request that has a bearer token, and it asks our cookie reader whether there is one, so every logged-in request counted | `SameSite=Strict` on the cookie still kept other sites out, so this was a missing second lock and not an open door. `docs/02` already said such a request is `403`, so the code was wrong and the doc was right |
| Fix | `CsrfEnforcementFilter` runs right after Spring's `CsrfFilter`. On a POST, PUT, PATCH or DELETE (anything except GET, HEAD, OPTIONS and TRACE) with a valid login cookie it requires the `X-XSRF-TOKEN` header to be present and equal to the `XSRF-TOKEN` cookie, compared in constant time, and otherwise answers the usual `403 FORBIDDEN`. It asks the same cookie reader that Spring asks, so it covers exactly the requests Spring skips; every other request is still checked by Spring | CSRF stays on. The cookie names and `SameSite=Strict` are unchanged. A filter was needed because Spring uses one reader both to log the request in and to decide the CSRF exception, so no setting can separate the two |
| Order of the filters | Rate limit, then Spring's CSRF check, then the cookie filter, then the new filter. The new filter comes after the cookie filter, so its `403` also sets a fresh `XSRF-TOKEN` cookie | Every attempt is still counted by the rate limiter first, and a page whose CSRF cookie was lost can read the new one and try again |
| Tests | `CsrfEnforcementTests`, over real HTTP with the login cookie, as the owner and as a customer: POST, PUT, PATCH and DELETE with no header, a wrong header, a real token that is not the cookie's, a header that only starts like the cookie's token, or no CSRF cookie are `403` and change nothing; the right header works; GET, HEAD and OPTIONS need no token; guests and a broken login cookie still need the token. The earlier tests only checked login and registration, which have no login cookie, so nothing caught the gap | A new kind of write endpoint is covered by the filter at once. Add a row to `writes()` in that test for the first of its kind (for example the first `DELETE`) |
| Website | No change needed. `src/lib/browser-api.ts` sends the header on every POST, PUT and PATCH (login, logout, register, product and service forms, image upload, on and off switches). It has no DELETE helper yet, so the first DELETE must be sent through the same function | Checked by reading every place the site calls a write endpoint, and by its existing tests |

### Decision log, phase 3 orders, quote endpoint, 2026-11-17

The cart and checkout pages must show totals, and the frontend rule is that totals come from the API (R7). No endpoint could price a cart before an order was placed and the delivery fee was not exposed anywhere, so the developer chose a quote endpoint ahead of the pages. Phase 3 is now seven pull requests: 1 place an order, 2 lookups, 3 admin orders, 4 this quote endpoint, 5 cart, checkout and confirmation pages, 6 track an order and account history pages, 7 dashboard orders pages.

| Topic | Decision | Effect |
| --- | --- | --- |
| Quote | `POST /orders/quote`: send the cart and delivery or collection, get every line, the subtotal, the fee and the total. Public, saves nothing, answers `200` | The pages only display prices |
| One pricing code path | `OrderPricing` prices a cart for both the quote and `POST /orders`. A line total and a sum are each defined once (`OrderItem.lineTotal`, `OrderItem.sumOf`). A test places the same cart both ways and compares everything | The total shown is the total charged |
| Unavailable lines | Flagged `available: false`, no price, left out of the totals, `canOrder` false. Placing the order still refuses them with `409` | The cart page can name the product to remove |
| Nothing orderable | Totals and fee are `0.00` | No delivery fee is shown for an empty or fully unavailable cart |
| Rate limit | 60 quotes a minute per address (`hale.rate-limit.quote-per-minute`), counted on its own. A quote reads the catalogue with one query however many lines there are (a test counts) | Pages can re-quote as the cart changes without hitting the limit |
| Cart storage | Decided for PR 5, not built here: the cart lives in the browser as product ids and quantities only; every price comes from a quote | No cart table, as in `docs/03` |

### Decision log, phase 3 orders, pull request 5 (cart, checkout and confirmation pages), 2026-11-17

Frontend only. The pages are built to the approved Public Screens design; the table lists what is decided and every place they differ from it.

| Topic | Decision | Effect |
| --- | --- | --- |
| Cart storage | In the browser (`localStorage`, key `hale-cart-v1`): product ids, quantities and display fields only, never a price. At most 20 of one product and 20 different products, like an order. It survives a reload and is shared by open tabs. A saved cart that is damaged, of another version or unreadable (a private window) is an empty one, or loses only the damaged line | No cart table, as in `docs/03`. Nothing in it can be tampered with to change a price |
| Prices | Every price, line total, fee and total comes from `POST /orders/quote` (rule R7); the pages only display it. The cart asks for a collection quote and says "Calculated next" for delivery, as the design does. Checkout asks for both so each card can show its real fee. Quotes wait 200 ms after a change, so a run of clicks is one request | The total shown is the total charged. A test checks the page never adds anything up |
| Unavailable products | A line the quote flags is shown "Not available right now" with no price, the cart's Checkout and checkout's Place order are held back, and a link leads to the cart to remove it. If a product goes while the person is checking out, the API's `409` is shown and the prices are asked for again | The person is never charged for what cannot be ordered, and is told which product to remove |
| Logged-in customers | A visitor sees the design's contact fields and "Continue as guest" or "Use my account"; the second leads to log in and straight back to checkout with the cart. A logged-in customer sees "Ordering as <name>" in place of the contact fields, because the API always orders as their account. A logged-in owner is treated as a guest, as the API does | The developer's choice, because the design's guest or account radio cannot be honoured for someone who is already logged in |
| Placing the order | The button is held while the order is placed, so a second click cannot place a second order. The cart is cleared only once the API says the order is placed; a refusal touches nothing, puts each field problem next to its field, and keeps the form and the cart. A `429` says how long to wait | No lost cart, no double order |
| Confirmation | Shows what the API answered: the reference, "We will call you on ..." with the phone as people dial it (`94771234567` shown as `0771234567`), and for a bank transfer the bank details, or "We will give you the bank details when we call to confirm." until the owner has set them up. It is read from the tab's session storage, so a reload keeps it and opening it with no order sends the person to the shop. For a collection order the sentence says "before it is ready" instead of "before dispatch" (the design only shows delivery) | A phone number and an address never appear in an address bar |
| Departures from the design | Placeholder text is not used ("Island-wide, Rs. 450", "From the Colombo studio, free", "Placeholder Bank PLC"); the bank box has no "Branch" line because the API has none; the screen-name labels such as "Cart — public" are design annotations, not content; the cart drawer, the tick's draw-in animation and the "Track this order" button are left for later; after Add to cart a short "Added to cart. View cart" line stands in for the drawer | The design never shows the order total on the confirmation, which a bank transfer customer needs: worth asking the designer |
| Colour | `champagne-100` (`#E6D3A8`) joins the tokens, for the bank box's border, with a test that finds it in the Public Screens design | |
| Testing | The frontend tests run without a browser, so the logic lives in plain modules (cart, store, quote, checkout, last order) and is tested there, and components are tested as static markup. What a click does (the wiring of Try again, the steppers and Remove) is checked in a real browser, not by a unit test | A real browser run against the API is part of each page pull request |

### Decision log, phase 3 orders, pull request 6 (steps and item summaries in order responses), 2026-11-17

Reading the Track an order and Account designs for the pages showed two things the API did not give them, so the developer chose to add them to the API first, as with the quote endpoint. Phase 3 is now eight pull requests: 1 place an order, 2 lookups, 3 admin orders, 4 quote endpoint, 5 cart, checkout and confirmation pages, 6 this one, 7 track an order, account history and account order pages, 8 dashboard orders pages. Backend only.

| Topic | Decision | Effect |
| --- | --- | --- |
| Step dates | `POST /orders`, `GET /orders/{refNo}?phone=` and `GET /me/orders/{refNo}` carry `steps`: all six statuses in lifecycle order with the time each was reached, `null` until then. It is one shared record and one method (`OrderStep.allOf`), and the owner's detail uses it too, so the JSON the owner already gets is unchanged and the two views cannot disagree | The Track page can show a date under each step, as the design does. A test has the owner confirm an order and checks that the customer's steps equal the owner's |
| Item summary | Each `GET /me/orders` row carries `itemsSummary` ("Alpha Arbutin Serum ×2, SPF Cream"): the names copied at order time (rule R7), `×N` only above one, at most three names and then "and N more" | The account page shows the items as designed, with no request per order |
| Cost | The lines of a page of orders are loaded together (`@BatchSize(size = 100)` on `Order.items`, 100 being the largest page) and not one query per order. A history page costs four queries for one order or for 99: the account check, the customer, the page and the lines. A test with 99 orders pins it; without the batching it was 102 queries | The page stays fast however many orders the customer has |
| Unchanged | Every existing field of every response is as it was; the `201` only gains `steps` and the history rows only gain `itemsSummary`. The owner's detail JSON is identical | The existing tests pass untouched except the history row's list of keys and its query bound (three became four) |
| For the pages pull request | The design always draws five steps, but a collection order never reaches Dispatched and a delivery order never reaches Ready, so the page will draw only the steps that apply to that kind of order, and a cancelled order needs a look of its own. The designs have no page for one account order; the plan is `/account/orders/<reference>` showing the Track found card | Both go in the next pull request's plan and are listed for the designer |

### Decision log, phase 3 orders, pull request 7 (track an order and account pages), 2026-11-17

Frontend only, built to the Track an order and Account screens of the Public Screens design, on the API that pull request 6 completed. The developer asked for the rest of phase 3 to be finished in one go, so the open design points below were decided with the recommended default and are listed here for the team and the designer to overrule.

| Topic | Decision | Effect |
| --- | --- | --- |
| Lookup | The Track page asks `GET /orders/{refNo}?phone=` from the browser (new `getJson` in `lib/browser-api.ts`, no CSRF token because a GET changes nothing). It is not done by the Next server, so the API's limit of ten lookups a minute counts each visitor on their own address and not the website's | A busy site cannot lock everyone out of tracking |
| Nothing private in an address | The form is `method="post"` and always stopped by the page, so a phone number cannot reach the address even if the page had not finished loading. The confirmation's button carries only the reference (`/track?ref=ORD-000123`), checked to look like a reference before it fills the field | A reference alone opens nothing: the phone is also needed |
| Same answer for every miss | One clay box for no such order, another phone, or an unreadable phone, as the API does. A failure (the server cannot be reached, too many tries) uses the same box with its own words, so it is never mistaken for "no such order". Only the reference's line turns clay, as in the design | Nobody can find out which part was wrong |
| Steps drawn | `trackSteps` draws Placed, Confirmed, Ready or Dispatched, Completed: the design draws five, but the lifecycle in `CLAUDE.md` says Ready is for collection and Dispatched for delivery, so each kind of order is shown only the steps it can pass. A cancelled order shows the steps it reached and then a clay Cancelled step with its date. Dates are Colombo days (`08 Nov`) whatever the time zone of the browser | The design has no cancelled state, so this one is ours: the designer should look at it |
| Status chips | One `StatusBadge` for the two looks the designs draw (plain 24px in the account list, with a dot at 26px on the confirmation). Completed is green as in the account list; the Design System page draws Completed solid dark. The dashboard will reuse it and settles the question when its own design is read | Two designs disagree, so the screen being built wins until the team says otherwise |
| Account page | The Orders tab only, shown as the tab's label (the design's Bookings tab arrives with bookings in phase 4). The heading is the name and the line beside it is the email: the design also shows a phone, which the login does not carry. An empty list says "No orders yet" with a link to the shop | The history is loaded on the server with the login cookie; a lapsed login goes to the login page and the owner to the dashboard |
| An order of the account | Not in the designs. Each row opens `/account/orders/<reference>`, which shows the Track card for that order (reference, date, total, stepper) from `GET /me/orders/{refNo}`. Someone else's order, a guest's order, an unknown reference and a malformed one are all the same 404 page, and a malformed one never reaches the API | The detail endpoint from pull request 2 now has a page. The card shows no items yet, although the API returns them: worth asking the designer |
| Pager | Newer orders and Older orders links under the list when there is more than one page of 20 (`?page=2`, counted from 1). The designs have no pager. A page past the end goes back to the first | The least that keeps an old order reachable |
| Copy | The placeholder `HAL-0000-0000` is `ORD-000000`; the shop's phone in the miss box comes from the configuration; the loading label on the button is "Finding…" (the design has no loading state) | |
| Known, not fixed here | A rate-limited lookup says "Please wait a little" and not a number of seconds, because the browser cannot read the API's `Retry-After` header (CORS does not expose it). The login form behaves the same. Exposing the header is a one-line backend change for a later pull request | |
| Testing | `trackSteps`, the lookup, the submit flow and the account loaders are plain functions with tests, and the components are tested as static markup. What the handlers do (the form being stopped, editing a field after a miss) is checked in a real browser only | Checked against the real API at 1280, 768 and 360 px: found, not found, field errors, rate limited, delivery, collection, cancelled, the account list on two pages and an order of it |

### Decision log, phase 3 orders, pull request 8 (dashboard orders pages), 2026-11-17

Frontend only, built to the Orders and order screens of the dashboard design on the owner's endpoints from pull request 3. This finishes phase 3. The design has no status buttons, WhatsApp button or order-contact details, so those use the designs' own buttons and dialog and are listed here for the designer to confirm.

| Topic | Decision | Effect |
| --- | --- | --- |
| Buttons come from the API | One button per move in `nextStatuses`; the page holds no lifecycle rule. A forward move is sent at once; Cancel order asks first (a native dialog: focus stays inside, Escape and the dimmed area back out). The API's `409` words are shown as they are | The rules and the buttons cannot disagree (`OrderStatus.nextFor` is the only place) |
| The page asks the server again after every move | Whether the move worked or was refused, `router.refresh()` loads the order again, so the steps and buttons are always what the API says. A page left open while the order changed elsewhere refuses the stale click with "The order is already Confirmed." and then shows the right buttons. A lapsed login goes to sign in the same way | What is on screen is never a guess |
| WhatsApp (A18) | "Message on WhatsApp" opens `wa.me/<phone>?text=Hello <first name>, this is HALE Cosmetics about your order <reference>.` in a new tab with `noopener noreferrer`. There is no link unless the phone is in the stored form (`94` and nine digits), because a wrong number would open a chat with a stranger | The API sends no messages in v1, so this is how the owner tells a customer. The wording is ours |
| Left out of the design | The Create invoice button (invoices and the "Create invoice" flow are phase 6) and the Discount line (v1 has no discounts). No profit or cost figure anywhere (rule R6) | |
| Added to the design | The customer's phone, email, delivery address and notes (the owner cannot deliver without the address); the move buttons and the cancel dialog; the WhatsApp button; the Newer and Older orders links; the Date column dropping below 900px | All use the designs' own colours, buttons and dialog. Worth showing the designer |
| Stepper | The steps an order can pass, as on the track page (the design draws all six, but Ready is for collection and Dispatched for delivery), at the dashboard's wider spacing (110px a step) | Same decision as pull request 7 |
| Status chip colours | The dashboard design's own chip colours make Completed green, the same as the account list, so only the Design System page's standalone badge sheet (Completed solid dark) disagrees | Tell the designer: the two screens agree and the sheet is the odd one out |
| Not here | A search box and a date filter: the API supports `q`, `from` and `to`, but the design has neither | Easy to add if the owner wants them |
| Testing | The loaders, `moveOrder`, the filter and address helpers and the WhatsApp link are plain functions with tests, and the components are tested as static markup and by calling their views and reading their trees (what a button sends, what the dialog does on Escape and on a click outside). What the dialog does in a browser, and the page asking the server again, are checked in a real browser only | Checked against the real API: list, filter, a page past the end, an unknown status, a bad and an unknown id, confirm, cancel through the dialog, Escape, a stale click refused with the API's `409`, and the layout at 800 and 768 px |

### Decision log, phase 4 booking, pull request 1 (the schema and the consultation request), 2026-11-18

Phase 4 is seven small pull requests, in this order (the developer chose backend then pages by journey): 1 the booking schema and the consultation request (this one), 2 the owner's handling (inbox, confirm, reject, reschedule, cancel, complete, calendar, rule R3), 3 consultation records, eligibility and the treatment request (rule R1), 4 the public consultation request and booking-sent pages, 5 the treatment page with its gate and the account's Bookings tab, 6 the dashboard appointments pages, 7 the dashboard calendar. The developer also chose that the request form's time slots are only suggestions: no slot is marked "taken" and there is no availability endpoint, so the diary is never revealed and rule R2 stays true.

| Topic | Decision | Effect |
| --- | --- | --- |
| Schema | `V6__booking.sql`: `resources` (one staff, one room, seeded), `appointments`, `consultation_records`, `appointment_ref_seq`, and `btree_gist` for rule R3. Every rule the code enforces is also a named constraint, and the schema tests prove each one (21 tests, including overlap, adjacent times, other resources, cancelled and completed appointments giving the time back) | Even code that forgot a rule cannot double book |
| A request is not a booking (R2) | Saved `REQUESTED`, no confirmed time, no resource. The only way to make an `Appointment` in code is `Appointment.request`. A test sends a status, type, confirmed time, resource and reference in the body and checks none is used | Only the owner's Confirm (pull request 2) can book |
| No way round the gate (R1) | The consultation endpoint refuses a treatment's `serviceId` (`400` on `serviceId`) and saves nothing, so it can never create a treatment appointment | The treatment endpoint (pull request 3) is the only door to a treatment |
| One customer rule | `CustomerResolver` holds the rule for which customer record an order or a booking belongs to (account, or guest matched on phone AND email, guest records only, owner and switched-off accounts as guests). `OrderService` now uses it, and the order request's customer block is the shared `ContactDetails`; the JSON and every existing order test are unchanged | Ordering and booking cannot disagree about who someone is |
| Rate limits | A new rule `BOOKING`: 10 requests an hour per address (`hale.rate-limit.booking-per-hour`), every attempt counted. Looking a booking up shares the order lookup's 10 a minute, because both are the same kind of guess | Guessing a phone against either is slowed by the same allowance |
| Times | Stored as instants and answered in UTC (`Z`), as orders are; the request may use any offset. The preferred time must be in the future and within a year (a longer horizon is almost certainly a mistake) | The website shows Colombo time |
| Defaults | With no `serviceId` the seeded Consultation service is used (30 minutes, Rs. 2,500), so the appointment has a duration and a price to invoice later; with none active the request is still saved with no service. There is no working-hours check: the owner's hours are still an open question, and the owner decides at Confirm | |
| History | `GET /me/appointments` returns summaries, newest first; the service comes with the page in the same query, so a history costs three queries however long it is (a test counts) | The account page's Bookings tab needs no request per appointment |
| Not in this pull request | The owner's side (pull request 2), consultation records, eligibility and the treatment request (pull request 3), and every page | `AppointmentStatus` has no transition rules yet; they come with the owner's side, in one place |

### Decision log, phase 4 booking, pull request 2 (the owner's side), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| The lifecycle in one place | `AppointmentStatus.actions()` says what the owner may do in each status (a request: confirm, reject, cancel; a confirmed appointment: reschedule, complete, cancel; a finished one: nothing). The buttons (`actions` in the detail) and the `409 INVALID_STATUS_TRANSITION` both come from it, and the entity refuses an illegal action too as a last line of defence. Rescheduling is an action, not a status, so the appointment stays Confirmed (the design's "Rescheduled" status is not built) | The rules and the buttons cannot disagree |
| A request is not a booking (R2) | Only `Appointment.confirm`, reached only by the owner's Confirm, gives an appointment a confirmed time and a resource | Nothing a customer sends can book |
| No double booking (R3) | Confirm and reschedule lock the appointment row, then the resource row, then look for an overlapping confirmed appointment inside the same transaction; the exclusion constraint from V6 is the backstop. The tests fire six confirms into one time at once, five times over, and also overlapping times, the same request six times, and a confirm racing a reschedule: exactly one wins every time. They also check that each loser is told what is there: without the lock only the constraint would stop them, with its generic words, so the lock is tested and not just the constraint | Two owners clicking at once cannot both take a time |
| Confirm defaults | With nothing sent: the time asked for, the first active staff member, the service's duration (30 minutes with no service). Past times are refused (`400` on `start`), as is an unknown or switched-off resource | One click confirms the common case |
| Cancelling gives the time back | A cancelled appointment holds no time and no resource, so the diary is free and the customer's lookup does not show a time that no longer exists | The reason is kept for the owner only |
| Owner's reasons are private | Reject and cancel need a reason (up to 500 characters); it is on the owner's detail and never in a customer's lookup or history | The design says the reason "is included in the message": that message is the WhatsApp text the owner writes, not the API |
| Inbox filters | Status, type, and the Colombo day of the time the customer asked for (both days included); newest first | The design's calendar view is separate (below) |
| Calendar | `GET /admin/calendar?from=&to=` with instants, `from` included and `to` excluded, up to 62 days, confirmed appointments only, in order. A confirmed appointment that only touches the range at its edge is not in it | Day, week and month views can be built from one endpoint |
| Not in this pull request | The consultation record and eligibility in the detail, and recording an outcome (pull request 3); every page (pull requests 4 to 7) | |

### Decision log, phase 4 booking, pull request 3 (the consultation gate), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| Rule R1 as one function | `Eligibility.decide(records, newest first)` is a plain function: the first record that has not been revoked decides, and every record revoked gives `REVOKED`. A test tries every list of up to three records, so no order or combination is left to chance | The treatment request, the customer's eligibility and the owner's detail all read the same function |
| Booking a consultation never unlocks | The gate reads only the owner's consultation records. Requesting, confirming or completing a consultation writes none | Nothing a customer or a status change does can open treatment |
| Where the gate sits | `POST /appointments/treatment` checks the body and the time, then that the service is an active treatment, then the gate, then saves a `REQUESTED` treatment with no time and no resource (R2) | A refused request saves nothing |
| Recording an outcome | A consultation can have its outcome recorded once it is `CONFIRMED` or `COMPLETED`; recording completes a confirmed one. The appointment row is locked while it is written, so two recordings at once give exactly one record (a test fires several) | The owner does not have to press Complete first, and a second outcome is a clear `409` |
| Revoking | A revoked record is kept with its reason and no longer counts. The owner's detail and the customer's eligibility change at once | Nothing is deleted, so the history stays honest |
| Open question: revoking the newest SUITABLE | Because the rule is "the most recent non-revoked record decides", revoking the newest `SUITABLE` hands the decision back to an older record that is not revoked (for example an earlier `SUITABLE`). Built as the specification words it, and tested | If the owner means "revoke" to take treatment away until a new `SUITABLE`, say so: it is a small change (the newest record, revoked or not, would decide whether anything older may count) |
| The notes | The owner's notes are in the `/admin/**` answers only. A test checks the guest lookup, the customer's appointment history and their eligibility for the notes | The customer is told a category (`reason`) and, when eligible, the day the owner recorded the outcome (`decidedAt`), never the notes or which record decided |
| The owner's detail | Adds `consultationRecord`, `eligibility` and `canRecordOutcome` to the same body every action answers with | The dashboard shows or hides the outcome form from `canRecordOutcome`, so the page holds no rule |
| Rate limit | A treatment request shares the consultation request's 10 an hour per address | Asking for both cannot double the allowance |
| Not in this pull request | Every page that uses these endpoints (pull requests 4 to 7) | |

### Decision log, phase 4 booking, pull request 4 (the consultation request pages), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| Times are suggestions | Six fixed times and a four-week grid; nothing is asked of the API about availability and nothing is marked "taken" (the developer's choice at the phase 4 plan). On today a time that has passed is closed, because the API wants a time in the future | The owner decides at Confirm (R2, R3); a customer is never told a time is free |
| The grid | The design's 28 cells, as four weeks from the Monday of this week, so the weekday headings line up. The design has no month, so a caption says which months it covers and the first of a month shows its name | A run of numbers across two months is not confusing, and a screen reader hears each day's full date |
| Colombo, not the browser | `colomboNow` reads today and the minute in `Asia/Colombo`; the request is built as `2026-11-26T11:00:00+05:30`; shown times use Colombo's clock. The grid is drawn only once the browser knows today (the server and hydration show a placeholder) | A visitor abroad, or a server in another zone, still sees and sends the salon's time |
| Sending | The form checks first (the same messages as checkout) and sends from the browser; field problems from the API map to the form's fields (`customer.phone` to the phone, `notes` to the concern, `requestedStart` to the times). Only when the API says it is received is the request kept for the next page and the person sent on, and the button stays held while that happens | One press cannot send two requests, and a refusal never loses what was typed |
| A logged-in customer | The contact fields are replaced by "Requesting as Name (email)" and nothing is sent for them; the API uses the account's own record | Same as checkout |
| Wording the owner has not confirmed | "We reply within one working day" and "usually the same day" are not shown | Add them when the owner says how quickly they reply |
| Looking a request up | `/track` takes `BKG-` references too, choosing the endpoint by the start of the reference; the answer for a miss says whether it was an order or a booking. The card is new (the designs only draw an order): reference, what was asked for, status chip, the API's sentence, and the confirmed time when there is one | The customer can check a request with the reference and phone, which is how v1 tells them (no messages are sent) |
| Not in this pull request | The treatment page with the consultation gate, the treatment request and the account's Bookings tab (pull request 5); the owner's pages (pull requests 6 and 7) | |

### Decision log, phase 4 booking, pull request 5 (the treatment pages and the Bookings tab), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| The gate on the page | The page never decides: it asks `GET /me/eligibility` on the server and draws `open`, `locked` (with the API's reason), `guest` or `unknown`. If the API cannot be asked the gate is `unknown`, which is neither locked nor open | An outage can never show a customer a gate that is not theirs; the API refuses a closed gate anyway (R1) |
| Locked wording | The design's one locked state is kept for no consultation, with a variant each for a follow up and a withdrawn outcome. A customer it was found not suitable for is given the phone number, not another consultation | The page tells each customer what they can do next |
| Not hard-coded | "Who it suits", the consultation cost taken off the first treatment, a 30 minute consultation, "Payment is taken at the clinic" | Add them when the owner confirms the facts |
| The request page | Not in the design, so it is the consultation form with the contact fields replaced by "Requesting as", for one treatment: `POST /appointments/treatment` with `serviceId`, the time and the notes | One date and time picker for both requests, and the same Request received screen |
| Rows are links | A treatment opens its page, the consultation opens the request form | The consultation is never offered a gate it does not have |
| The tabs | Orders and Bookings are links to `?tab=`, so each list is built on the server and the back button works; a page past the last goes back to the first | The same pager as orders |
| Not in this pull request | The owner's appointment pages (pull request 6) and calendar (pull request 7) | |

### Decision log, phase 4 booking, pull request 6 (the dashboard appointment pages), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| The buttons are the API's | `actions` in the detail decides which buttons show, in the design's order; the page holds no lifecycle | One place for the rules (`AppointmentStatus.actions()`), and a finished appointment shows none |
| A resource list endpoint | `GET /admin/resources` (the active people and rooms), added in this pull request with its own tests, because the dialogs have to offer the choice and nothing listed them | The design's Staff and Room become one choice, since an appointment holds one resource (CLAUDE.md) |
| The clash | The API's `409 APPOINTMENT_CLASH` message is shown in the design's clay box, and the dialog stays open | The owner can pick another time or resource at once; the lock and the constraint behind it are unchanged (R3) |
| No promise of a message | The dialogs never say the customer is told; reasons stay with the owner; Message on WhatsApp is how the customer is reached | CLAUDE.md's decided wording |
| Revoking | The design's wording is kept ("The customer will need a new consultation before requesting treatments"). It is exactly true unless an older record that is not revoked exists, which is the open question in the previous pull request's log | Decide that question before this wording is relied on |
| History | Derived from the appointment's own facts, because there is no event log | A real log would need its own table and writes (not in v1; say if it is wanted) |
| After a move | Every move reloads the page from the server afterwards (even when it fails), so what is shown is what the API says | The same approach as the orders |
| Not in this pull request | The calendar (pull request 7), and the Message on WhatsApp text for other pages | |

### Decision log, phase 4 booking, pull request 7 (the dashboard calendar), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| Only confirmed | The calendar shows what `GET /admin/calendar` returns: confirmed appointments. A request, a rejection, a cancellation and a finished appointment are not on it | A request is never mistaken for a booking (R2); a completed appointment leaves the diary |
| Day and month are derived | The design draws only the week. The day is the week's grid with one column; the month is whole weeks of day cells with up to three appointments each. Both, and Previous, Today and Next, are additions for you to look at | They can be restyled or dropped without touching the rules |
| One range, one request | A view asks for exactly the days it shows (a week, a day, or the whole grid of a month, at most 42 days: the API's limit is 62), from Colombo's midnight to the midnight after the last day, sent as UTC instants | No appointment is cut off at a day's edge, and one at 00:30 Colombo time is on its own day, not the day before |
| Rows | The design's 9.00 to 17.00, plus a row for each other hour that has an appointment | Nothing is hidden; an early or late session is visible |
| The title | The API's `title` ("Hydra Facial · Nethmi Perera") is split at the first separator into who and what | If the API's title format changes this must change with it |
| Not in this pull request | Colouring by person or room (the API sends the resource but the design has one colour), dragging an appointment to a new time, and creating one from the calendar | Rescheduling stays in the appointment's dialog, where the clash check runs |

### Decision log, phase 5 inventory, pull request 1 (schema, suppliers, materials), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| Purchase cost is the total | The owner types the total (your choice, as the design and a supplier invoice read); `total_cost` is stored as typed and `unit_cost` is derived to four decimals. `docs/03`'s total = quantity x unit cost check is dropped | A total of 100.00 for 3 kg is exactly 100.00; the report adds up the totals |
| Units | `g`, `kg`, `ml`, `l`, `units`, checked by the database (the design says units; `docs/03` said pcs) | A typo cannot make a unit the report has never seen |
| Names | Unique ignoring case for materials and for suppliers, with a clear `409` | One "Shea butter", not three |
| Stock is not editable | The material request has no quantity; a new material starts at 0.000 and only purchases and adjustments (next pull request) change it | `current_stock` always equals the sum of the movements, by construction |
| The database as a backstop | Stock and the minimum cannot be negative, a purchase has a quantity, an adjustment has a reason, a purchase's movement points at its purchase and only adds, and only purchases and adjustments exist as movements | Rule R5 holds even if the code is wrong: usage cannot be written |
| Low stock | Active and at or below the minimum; the API sends `low` on every material so the pages hold no rule | A material with a 0 minimum and nothing in hand is on the list |
| Plain arrays | Suppliers and materials return plain arrays (short lists, like categories and services), loaded in one query | A test checks the query count does not grow with the list |
| Not in this pull request | Purchases, adjustments, the movement history, opening stock on a new material, the last purchase and unit cost on the list (pull request 2); the report (pull request 3); every page (pull requests 4 and 5) | |

### Decision log, phase 5 inventory, pull request 2 (purchases, adjustments, history), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| One lock, one transaction | Every change to stock locks the material's row (`SELECT ... FOR UPDATE`) and then writes the purchase or reason, the movement and the new quantity together | Parallel purchases lose nothing and parallel adjustments never take stock below nothing; tests fire them at the same moment |
| Never below nothing | `409 INSUFFICIENT_STOCK` says how much is in hand; the entity and the database refuse it too | Three layers, so a bug in one cannot write a negative quantity |
| Purchases are dated, not future-dated | Date defaults to today in Colombo; a future date is `400` | The monthly report cannot get a purchase from a month that has not happened |
| Switched-off materials | Cannot be bought (`400`) but can still be adjusted | Switching off means "no longer in use"; stock that is still on the shelf can be corrected |
| Unit cost is derived | total / quantity to four decimals (half up), a cost too large for its quantity is `400` on the total | The materials list shows a unit cost without a second source of truth |
| Opening stock | An optional field on a new material, written as the first adjustment ("Opening stock") in the same transaction | Stock never appears without a movement, and the history starts at the beginning |
| No edit, no delete | A wrong purchase is corrected with an adjustment that says why | The history is a true record, and the report's totals stay what the owner saw |
| Unit is locked | Changing a material's unit after any movement is `409 UNIT_LOCKED` | A quantity in the history never changes its meaning |
| Last purchase | The latest purchase date, then the latest entry, read for the whole list in one query (`DISTINCT ON`) | The list stays at a constant number of queries; a test counts them |
| Not in this pull request | The monthly report (pull request 3); every page (pull requests 4 and 5) | |

### Decision log, phase 5 inventory, pull request 3 (the monthly report), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| The design's table | Per material: this month, last month, change; then a total row (your choice from the plan). The endpoint carries last month's figures so the page does no sums | The page only shows what the API sends |
| Materials on the report | Every material bought this month or last | A material you stopped buying shows its fall to nothing |
| Change is signed | This month minus last month, as a string ("-7200.00") | The page decides the wording ("+ Rs. 10,500", "No change") |
| One query | One grouped query for the whole table (`FILTER` adds each month separately) and one for the comparison; tests count queries | The report costs the same for 2 materials or 200 |
| Strict month | `YYYY-MM` only (years 1000 to 2999); blank is an error; left out is the current month in Colombo | A typo is told, not guessed |
| The comparison | Up to 24 months, empty months included, percent left out when the month before is nothing | A chart or table has no gaps and never divides by zero |
| Purchases only | Sums `total_cost` as typed; adjustments never count; no usage, cost of goods, sales or profit field or endpoint | R5 and R6 hold, and tests scan every field name |
| Not in this pull request | Every page (pull requests 4 and 5) | |

### Decision log, phase 5 inventory, pull request 4 (the Raw materials page), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| Tabs are addresses | `?tab=` and `?page=`, as links | Back button, bookmarks and refresh work; the page is a server page that loads only what its tab needs (plus the materials and suppliers for the dialogs) |
| New and Edit material, Suppliers tab | Added (your choice in the plan); the name in a row is the Edit button | The owner can set the catalogue up without the API; flagged because the design has none |
| Opening stock | A field on New material only, never on Edit | Matches the API: after the first adjustment, only purchases and adjustments change stock |
| Purchase dialog | The design's three fields first, then a date (today in Colombo) and a supplier (the material's usual one by default) | The API's purchase date and supplier are reachable; a switched-off material is not offered (the API refuses it) |
| Adjustment dialog | Every material, a switched-off one too; the change is typed with a minus sign (the design's "−" and a space are read); a reason is required | Stock still on the shelf of a retired material can be corrected |
| The API's words | A refusal (not enough stock, a name taken, a locked unit) is shown beside its field in the API's own words, and the page asks the server again | The dialog never shows a guess; "Only 620.000 g is in hand." keeps the API's three decimals |
| Rule R5 on screen | No "Used in batch" rows and no usage wording; only Purchase and Adjustment | The page cannot suggest consumption is tracked |
| Low stock | Uses the API's `low` flag and its list; the tab says nothing is low when nothing is | No page holds the threshold rule |
| Not in this pull request | The Monthly report tab (pull request 5) | |

### Decision log, phase 5 inventory, pull request 5 (the Monthly report tab), 2026-11-18

| Topic | Decision | Effect |
| --- | --- | --- |
| One more tab | "Monthly report" between Low stock and Suppliers, as `?tab=report` | The design's four tabs are all there, with Suppliers last |
| Months in the address | `?month=YYYY-MM`; the current month (Colombo) is the default and has no month in its address; a malformed month falls back to the current one | A bookmark or a typo never breaks the page; the API checks the month again |
| The pills | The last three months as in the design; an older or later month asked for gets a fourth pill, so the page never shows a month it has no pill for | You can reach any month by the address, and always see which one you are on |
| The change | `+ Rs. 10,500` in clay for more spent, `− Rs. 7,200` in forest green for less, `No change` quiet, from the API's signed string | The page does no sums: lines, total and change are the API's (rule R7) |
| An empty month | Says "No raw materials were bought in October or November." and draws no table | An empty table of zeros would look like a fault |
| Purchases only | The design's own line about no profit or cost-of-goods figures is kept; the quantity bought is not shown; a test scans the page for profit, margin, sales, usage and consumption wording | Rules R5 and R6 hold on screen as well as in the API |
| Not built | The month-by-month comparison endpoint (`/reports/purchases/compare`) has no screen: the design shows none | It stays in the API for when you want a chart |

### Decision log, phase 6 billing, pull request 1 (the schema, create, list and read), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Which orders (your choice in the plan) | Any status but Cancelled; an appointment only once Completed | Bank-transfer customers can be invoiced before the order is ready |
| Cancelling an order that has a live invoice | Not blocked in this pull request: the owner voids the invoice (next pull request) | An open question for you: should cancelling an order with a live invoice be refused until it is voided? |
| Delivery | The flat fee is its own invoice line, so the invoice total equals the order total | The printed invoice shows the delivery charge, as docs/03 intended |
| Appointment price | The service's price when the invoice is made | Appointments hold no price; a price change after invoicing never alters an invoice (R7) |
| A total of nothing | Refused: `NOTHING_TO_INVOICE` (and the database says `total > 0`) | No invoice that can never be paid; a free consultation is simply not invoiced |
| Numbers | `HC-` plus the next sequence value, at least four digits, taken after every check | Unique, never reused, gaps possible |
| One live invoice | A second is `409 INVOICE_EXISTS` naming the first; two at once leave one (row lock plus unique index) | A double click cannot make two invoices |
| Nothing from the client | Only the source and a discount are read | A tampered total, line, status or number does nothing (R7); a test sends all of them |
| The customer on an invoice | The linked customer, shown as they are now | An invoice keeps no copy of the customer's details; docs/03 has none |
| No edit, no delete | Create, list and read only | A wrong invoice is voided and replaced; payments and void come next |
| Not in this pull request | Payments and void (pull request 2), the PDF (3), every page (4 and 5) | |

### Decision log, phase 6 billing, pull request 2 (payments and void), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Where R4 lives | One function, `Invoice.statusFor(total, paid)`, used by the service after every payment; the entity refuses an overpaid or negative total as a bug | The status cannot drift from the payments; a unit test lists every case |
| Locking | The invoice row is locked (`select ... for update`) for a payment and for a void | Parallel payments can never pass the total (tests fire 6 at once, three rounds); a payment cannot land on an invoice that has just been voided |
| No trigger | "Payments never exceed the total and the status matches" is held by the service and asserted by a test helper after every scenario, not by a database trigger | A trigger would need its own migration (V8 may not be edited once merged); the only risk is a future code path that skips the service |
| The answer | A payment and a void answer with the invoice as it now is | The Invoices page (pull request 4) refreshes from one response |
| Dates | A payment may be dated before the invoice was issued, never in the future | A bank-transfer customer who paid before the invoice was made can still be recorded truthfully |
| Voiding | From any live status, Paid included; final; keeps payments; owes nothing | The design's rule: voiding the document does not delete recorded payments. What to do about money already paid on a void invoice is outside the system in v1 (no refunds, as decided) |
| Errors | `OVERPAYMENT` for too much (and for "already paid"), `INVALID_STATUS_TRANSITION` for a void invoice, no new codes; `NOTHING_TO_INVOICE` from pull request 1 is added to the error table | One code per cause, in the standard shape |
| Not in this pull request | The PDF (pull request 3) and every page (4 and 5) | |

### Decision log, phase 6 billing, pull request 3 (the invoice PDF), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Library | Thymeleaf (its own engine, XML mode, not a web view) fills one XHTML template; openhtmltopdf with PDFBox draws it | One restylable template file; no browser or external service to run on the server |
| Layout | Tables, not the design's flexbox and grid; the design's sizes, colours and wording are kept | The library draws CSS 2.1 only. The page looks like the design, checked by eye against `Hale Invoice.dc.html` and by tests that measure colours and the Void mark |
| Fonts | Cormorant Garamond (300, 400), Jost (400, 500) and IBM Plex Mono (400, the numbers), embedded; static TrueType files downloaded from Google's font servers on 2026-11-19, SIL OFL 1.1, licences kept beside them | The invoice looks the same on every machine. The design's monospace is a system font stack, so a real face is embedded. Latin letters only: Sinhala and Tamil names print as boxes (open item) |
| Same file every time | The issue date is the file's date, the producer is fixed and the identifier comes from the content | Re-downloading an issued invoice gives identical bytes (the spec's rule); a test compares them a second apart |
| Delivery | A row of its own in the totals, as in the design, though stored as the invoice's last line | The table shows products only; the subtotal is the invoice's own less the fee. Only a line that is called Delivery, is one, and is at the order's fee is moved |
| Blank is not printed | The business address, email, registration number, terms and bank account are blank until the owner confirms them; a blank is left out | No placeholder, "null" or half a bank account can reach a customer. The design's placeholder text is not used |
| Business settings | `hale.business.*` from environment variables (`BUSINESS_NAME` and so on, documented in `.env.example`) | The owner's details change without a code change; nothing real is committed |
| Void mark | Drawn behind the content on every page: clay, 12%, 22 degrees, 112.5 pt, as the design | Never hides a figure |
| Cache | `Cache-Control: no-store`, shown inline | A customer's details are not left in a shared cache |
| Not in this pull request | Every page (4 and 5), including the print view | |

**Open items for you and the owner:** the business address, email and registration number, the bank account and the terms (blank until given); whether Sinhala or Tamil customer names must print (needs a font that has those letters).

### Decision log, phase 6 billing, pull request 4 (the Invoices pages), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Two pages | `/admin/invoices` (list) and `/admin/invoices/[id]` (detail), "Invoices" in the menu after Raw materials, titled "Invoices" and "Invoice detail" as the design titles them | The design's screens, built on the endpoints from pull requests 1 and 2 |
| The list | Search, five filter pills (All, Unpaid, Partially paid, Paid, Void), and the six columns Invoice, Customer, Issued, Total, Balance, Payment status; 20 to a page, each row opens the invoice | As the design; a page past the end goes back to page 1 with the same filter and search |
| Search | A plain form (`?q=`) that asks the server again, and the pills keep what was searched, so it needs no script; the API decides what matches (number, customer, order or booking reference, part of a phone) | Works the same with the keyboard, and a result can be bookmarked or shared. Capped at 100 characters |
| The numbers | Total, Balance, Paid and every line are the API's figures, formatted (rule R7). A balance of nothing is a dash, as in the design | The page adds nothing up |
| Delivery | A line of the invoice, in the lines table, **not** a row of Totals as in the design | The design's Totals show Subtotal, Discount, Delivery, Total, but the invoice stores the fee as a line and its subtotal includes it, so showing Delivery apart would mean subtracting on the page. The PDF does that on the server |
| Added to the design | The customer's phone and email, the lines, a clay box with the reason on a void invoice, "No payments have been recorded yet." | The owner needs them to collect a payment and to see what an invoice is for. The Totals and Payment history are the design's |
| Left out | The design's "Bank transfer — awaiting / Not received" payment row | Only received payments are recorded in v1 (no expected payments) |
| Buttons | Record payment (dark), Void (clay outline), as designed; plus **View PDF**, which the design lacks. Record payment is offered only while something is owed, Void on any live invoice, a void invoice has only View PDF | The API decides and answers 409 for the rest; the page keeps out only what could never work |
| Print and download | View PDF opens the API's PDF in a new tab, where the browser's viewer has Download and Print | One layout, the owner's branded invoice, no second print stylesheet to keep in step. The link needs the owner's login cookie, which the browser sends |
| Record payment | The design's Amount, Method and Date, plus an optional bank reference. The amount starts as the whole balance, the method as cash, the date as today in Colombo | The API refuses an overpayment (409 `OVERPAYMENT`) and the words, which say how much is owed, appear beside the amount |
| Void | The design's Reason (required, 300 characters), a clay button, and a line saying it cannot be undone | Voiding is final; the design's words do not say so |
| After a save | The dialog closes, the dark notice says "Payment recorded" or "Invoice voided", and the page asks the server again | What is on screen is what the API now says |
| Shared dialog code | The hook and shell behind the Raw materials dialogs moved to `components/save-dialog.tsx` and the invoice dialogs use them | One place for "check, send, then act on the result"; the Raw materials dialogs behave as before |
| Not built | Creating an invoice (pull request 5, buttons on the order and booking pages), the customer link (pull request 7) | |

### Decision log, phase 6 billing, pull request 5 (Create invoice), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Where | A **Create invoice** button (the design's dark one) under the owner's buttons on an order's page, and the same on a **Completed** appointment's page | The design has the button on the order screen only; the appointment's is the same control, since an appointment is invoiced only once Completed |
| When | An order that is not Cancelled, an appointment that is Completed, and no live invoice yet | The API decides and answers 409 for the rest; the page keeps the button off what could never work |
| A dialog, not a click | The button opens a small dialog with an optional **Discount (Rs.)**; the design's Create invoice makes the invoice at once | An invoice (and the printed one) has a discount, and without this field the owner could never set one. Leaving it empty is the design's one click plus Create |
| Only two things are sent | The order or appointment id and the discount | Lines, prices, totals and the number are the server's (rule R7) |
| Finding the invoice an order has | The order and appointment answers carry no invoice id, so the page asks the invoice list for the reference and takes the live invoice whose own source is that order or appointment (a reference search can match a longer one, so the source is compared, never the text) | No backend change in this pull request. A void invoice does not count: it frees the order, and the button returns for a replacement |
| After creating | The dialog closes, the dark notice says "Invoice created", and the button gives way to "View invoice HC-0007" with where the invoice stands | The page asks the server again, so it is what the API says |
| If the lookup fails | Nothing is offered | Without knowing whether an invoice is there, the page does not invite a second one |
| Refusals | A discount that is not a number, or too large, appears by the discount; "already has a live invoice" (it names the invoice), "nothing to invoice" and a cancelled order or unfinished appointment appear for the whole form, in the API's words | |
| Not built | A discount on an invoice that exists (there is no endpoint to change an invoice: a wrong one is voided and replaced) | |

### Decision log, phase 6, pull request 6 (the customers API), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| A new package | `customers`: the owner's customer directory, a read model over `auth` (the customer), `orders` and `booking`. Nothing depends on it | `CLAUDE.md` and the backend skill list it among the packages. It sits apart so that `auth` does not have to know about orders and bookings |
| Read-only by construction | Its repository extends the bare `Repository`, so it has no save or delete, and only the queries written there can run | Editing, merging and deleting customers are not v1 (and a delete would touch orders and invoices); a test checks that POST, PUT and DELETE are refused |
| Search | The name, the email, or a phone typed in any common form; `%` and `_` are ordinary characters | The same rules as the invoice search, from the same helper (`SearchText`), so the two boxes behave alike |
| The counts | Two separate subqueries in one query, not a join | A join of orders and bookings would count orders times bookings; a test with 3 orders, 4 bookings and 2 records checks it |
| Eligibility | Rule R1 through `Eligibility.decide` for the list (one query for all the page's records) and for the detail; the list gives `eligible` and the reason, the detail the whole eligibility answer | The Consultation column, the detail's chip and the customer's own page cannot disagree; a test compares the list with the single endpoint for four different histories |
| History | The newest fifty orders and fifty bookings, with the totals | A page that stays small however long someone has been a customer. The screen shows a handful, so fifty is generous |
| Guests too | Every customer record is listed, guest or registered, with `hasAccount` | A returning guest and their orders are the owner's customers whether or not they registered |
| Not shown | Passwords, the user id, invoices | Nothing the owner does not need; an invoice is found by the customer's name |
| Not built | Editing a customer, merging duplicates, deleting, a customer's invoices on their page | Out of v1 |

### Decision log, phase 6, pull request 7 (the Customers pages), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Two pages | `/admin/customers` (list) and `/admin/customers/[id]` (customer), "Customers" in the menu after Invoices, titled "Customers" and "Customer" as the design titles them | The design's screens, built on the endpoints from pull request 6 |
| The list | The design's table (Customer, Phone, Orders, Bookings, Consultation), by name, 20 to a page, each row opens the customer | A page past the end goes back to page 1 with the same search |
| Search | Added (the design's list has none): the name, the email or a phone typed any way, in the same box as the Invoices screen, now one shared `SearchForm` | A plain form that needs no script; a result can be bookmarked |
| The Consultation chip | The design's two chips, **Eligible** (green) and **Consultation needed** (gold), plus **Not suitable** (clay) | The API knows a customer whose last consultation found them not suitable; calling that "needed" would send the owner to book a consultation that already happened. No consultation, a follow-up and a revoked outcome are all "Consultation needed" |
| The customer screen | The design's name, one line of phone, email and address, the eligibility line, and Orders and Bookings side by side. The eligibility line is the design's own shape: "Eligible — consultation 28 Oct 2026, suitable"; the other states read "Not suitable — consultation …", "Consultation needed — follow-up after …", "… the outcome of … was revoked" and "… none recorded yet" | The date is the day the owner recorded the outcome (in Colombo), not the day of the consultation, which the record does not hold |
| Rows open their pages | An order row opens `/admin/orders/{id}` and a booking row `/admin/appointments/{id}` (the design's rows are static) | The owner can go straight from a customer to what they ordered or booked |
| A capped history | "Showing the newest 50 of 55 orders." under a list that holds more than the API sent | The page says it, rather than looking as if the rest did not exist |
| Empty lists | "No orders yet.", "No bookings yet.", "There are no customers yet.", "No customers match “…”." | The design is silent; plain words in the same voice as the other lists |
| Not shown | Whether the person has an account, passwords, invoices | The API sends `hasAccount`, but the design has no place for it; an invoice is found by the customer's name in the invoice list |
| The numbers | The counts and every total are the API's; the eligibility is the API's (rule R1) | The page decides nothing |
| Not built | Editing a customer, merging, deleting | Out of v1 |

### Decision log, phase 6, pull request 8 (the Overview), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| The summary API | `GET /admin/summary` with five figures, each counted by the database: appointments waiting (REQUESTED), orders waiting (PLACED), low stock (the same count as the low-stock list), unpaid invoices (Unpaid or Partially paid: how many and what they owe) and today's confirmed appointments (the calendar's rule, Colombo midnight to midnight) | The tiles always agree with the lists they open. Counts only, no profit or cost figure (R6). Five small queries whatever the shop holds (a test checks) |
| The page | `/admin`, replacing the placeholder: the design's "Needs your attention" with five tiles in one box, then Today's appointments and Low stock side by side | The design's screen, built last as planned |
| Tiles go somewhere | Awaiting confirmation to the appointments filtered to REQUESTED, New orders to orders filtered to PLACED, Low stock to the Low stock tab, Today's appointments to the calendar's day view | One click from "4 waiting" to the four |
| Unpaid invoices | The tile goes to the whole invoice list | It counts Unpaid and Partially paid together and the list shows one status at a time |
| Today's appointments | The calendar for today (Colombo) with the rooms' and people's names from the resources list, each row opens the appointment | Only confirmed appointments are on the calendar (a request is not a booking until the owner confirms it, R2). **The design draws a Requested one in this list**; it cannot be here, and the requests are on their own tile |
| Low stock | The low-stock list with what is left and the minimum, in clay | The design's row, with each material's own unit |
| One tile word changed | "Raw materials at or below minimum" where the design says "below minimum" | A material exactly at its minimum counts as low (the existing rule), so "below" would be wrong |
| Failures stay local | If the summary cannot be loaded the page says so; if only the calendar or the low-stock list cannot be, that list says so and the rest shows | An outage in one place does not blank the dashboard, and is never shown as "nothing today" |
| Empty lists | "Nothing is booked for today." and "Nothing is running low." | The design is silent |
| A third chip size | The status chip of today's rows is the design's 22px one, added as the "small" variant of the appointment badge | One badge, four sizes |

### Decision log, phase 7, pull request 1 (the business details API), 2026-11-19

Phase 7 is the landing page, motion polish, the accessibility pass, browser tests, OpenAPI and the README, and deployment. The designed landing page needs the address, the opening hours and the email, which the designs mark as placeholders, so they have to come from the owner's configuration. This is the first piece.

| Topic | Decision | Effect |
| --- | --- | --- |
| One place for the details | `GET /business` (public, read-only) sends the name, phone, email, address lines and opening hours from `hale.business.*`, the settings the invoice already prints | The owner confirms each detail once and the invoice and the site agree |
| New setting | `BUSINESS_HOURS`, entries written `days = hours` separated by `|` | The Visit us section shows the owner's real hours, or no hours |
| Nothing made up | A detail that is not set is absent or an empty list | The site leaves that part out; no placeholder ever reaches a visitor |
| Fail loudly | A mistyped hours entry stops the API from starting with a message that names `BUSINESS_HOURS` and the entry | A typo cannot quietly drop a line of the hours |
| Kept out | The registration number and the invoice terms are not sent | They are for invoices only |
| Where it lives | The class that reads the settings stays in `billing` next to the invoice, and the controller beside it | Nothing moved; a service layer would add nothing, because there is nothing to decide |

### Decision log, phase 7, pull request 2 (the landing sections), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Where it lives | `/` moves from the `(site)` group to a new `(landing)` group whose layout is the site frame in its "bare" form (`SiteChrome bare`): the header and footer, with no padded column | The WhatsApp band can touch both edges, as in the design; the other public pages are unchanged |
| The sections | Hero, From the shop, Hale Aesthetic (treatments and consultation), trust points, WhatsApp band, Visit us, in the design's order | The designed page, with the splash, the cart drawer and the motion to follow |
| Hero | The design's text column and the existing 3D bottle panel in its "hero" look (1 : 1.06 at every width, no script line of its own). The panel's own loop (a drop falls, a ripple spreads) is used; the design's drop that starts when the page is scrolled is not | One script line on the page, as the design has. The still frame rule is unchanged (reduced motion, under 560 px, 4 or fewer cores) |
| Heading of the product row | "From the shop", not the design's "The serums / 15 ml, amber glass" | That is true of the serums only; the row holds the first four in-stock products. The cards got the design's "Add to cart" bar with the cart drawer (pull request 8) |
| Services | Up to six services from the API, each with its own duration and price (R7). A treatment opens its page, the consultation opens `/consultation` | Nothing is typed into the page; the section still says what it says if the API is down |
| Trust points | Two of the design's four: "Consultation first" (rule R1) and "Cash or bank transfer" (checkout's own words) | "Made in small batches" and "dispatch within two working days" wait for the owner's wording and confirmation. The design marks this wording as a placeholder |
| Testimonials | Left out | The design's quotes are placeholders. They come back when the owner supplies real words |
| The tonal panel | The design's gradient, as decoration with no caption | Swapped for a photograph when the owner has one (no human faces until then) |
| WhatsApp band | The design's question, heading and button, with the phone number | "We reply during opening hours" is not promised: there are no confirmed hours |
| Visit us | Address, contact and opening hours from `GET /business`, only the parts that are set, and only when there is an address or hours | The owner sets them in `.env`; nothing is shown that was not confirmed |
| Header | The site's one header is kept | The landing design's header is clear until scroll and has a Search button; navigation stays the same on every page |
| Sign in section | Removed from `/` | The design has none; the Account icon and the footer's Owner sign in link remain |
| The phone | Every page, including this one, still shows the built-in `0777654756` from `lib/business.ts` | `BUSINESS_PHONE` changes invoices only for now; making every page read it from `GET /business` is a follow-up (the header menu and the WhatsApp links are client components in several places) |
| Known polish item | The shared underlined text link keeps the 48 px tap target by putting its underline at the bottom of a 48 px box | The underline sits further below the words than the design's 4 px. To settle in the accessibility pass |

### Decision log, phase 7, pull request 3 (the browser journeys), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| The four journeys | Playwright drives the four journeys of the specification in a real browser: order a product as a guest to Completed; consultation to treatment (guest asks, opens an account with the same email and phone, the treatment is locked, the owner confirms, completes and records Suitable, the treatment unlocks, the owner confirms it, and an overlapping confirm is refused while an adjacent one is accepted); purchase to monthly report; order to invoice to payment (a discount, an Unpaid invoice, a part payment, the rest, a real PDF) | R1, R2, R3, R4, R5, R6 and R7 are each seen working through the real screens, as well as in the backend tests |
| A real system, not mocks | `scripts/e2e-stack.sh` starts a PostgreSQL 17 container (port 5435), the API jar (8200) and the production build of the site (3200); `scripts/e2e.sh` runs the journeys and always removes the container; `make e2e` is the short command | Nothing touches the development database, `.env` or the developer's own servers (the API runs from an empty folder so it cannot read `.env`) |
| Same command locally and in CI | A fourth CI job, "Browser journeys", runs `bash scripts/e2e.sh` and uploads the report, a screenshot and trace of a failing step, and the API and site logs | CLAUDE.md now says four checks. The new check should be added to the branch protection's required checks once it has run green |
| Browser | CI installs Playwright's Chromium. On a Mac with Google Chrome the script uses that Chrome (`E2E_BROWSER_CHANNEL=chrome`), so nothing is downloaded | Playwright 1.65.1 wants a newer Chromium than the one already cached on this machine |
| Sign in once | A setup step signs the owner in through the real sign in page and saves the login for the journeys that need the dashboard | Fewer logins (the login is rate limited) |
| Data a journey starts from | Where the journey is about something else, the starting data is made through the API with the CSRF header the website sends (an order for the invoice journey, a second consultation request for the clash check) | Each journey drives the screens it is about |
| Repeatable | Every journey names its data with a fresh tag and books on a different day each run | A run on a database that already holds an earlier run's data still passes (the same staff member cannot be double booked) |
| Test API settings | Rate limits raised, delivery fee 450, bank and business details set to test values | The journeys can place many orders; the totals they check are the server's (Rs. 2,000 plus Rs. 450 delivery) |

### Decision log, phase 7, pull request 4 (OpenAPI, README and the demo script), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| API description | springdoc-openapi 3.2.0 (the line for Spring Boot 4, pinned by hand like Bucket4j), serving `/v3/api-docs` and the Swagger page, only when `OPENAPI_ENABLED=true` | Written from the code, so it cannot drift. Off by default, so a deployed site does not publish it |
| What it says | Title, who may call what, how the cookie login and CSRF header work, a `cookieAuth` scheme required by every owner, customer-own and treatment endpoint, money as a string, only `/api/v1/**` | A reader of it is not misled about login, money or scope. Tests check each of these and that it never says "profit" (R6) |
| Local convenience | `make setup` adds `OPENAPI_ENABLED=true` to `.env` | `make backend` shows the Swagger page at http://localhost:8080/swagger-ui.html |
| Known limit | Status codes are springdoc's default `200` where a controller answers `201`; error codes are not listed | docs/02 stays the authority for those |
| README | Rewritten: what the system is, the stack, running it, settings, tests and the four CI checks, the seven rules, the folders and the docs | A new reader (or the marker) can start from it |
| Demo script | `docs/06-demo-script.md`: the seven parts of the acceptance test as clickable steps, with what to see and which rule each shows, using a throwaway copy of the system so nothing of the developer's is touched | The owner can run the acceptance without help; CLAUDE.md asks that it is kept true |

### Decision log, phase 7, pull request 5 (deployment, backups and the restore test), 2026-11-19

| Topic | Decision | Effect |
| --- | --- | --- |
| Shape | One server, Docker Compose (`deploy/docker-compose.yml`): `db` (PostgreSQL 17), `backend`, `frontend`, `caddy`, `backup`. Only Caddy publishes ports (80 and 443) | The database, the API and the website are on a private network |
| One domain | Caddy sends `/api` and `/media` to the API and everything else to the website; the website is built with its own address as the API address (`NEXT_PUBLIC_API_BASE_URL`) and reaches the API privately at `http://backend:8080` | No cross-site requests or CORS in production, one certificate, the cookie stays on one site |
| HTTPS | Caddy gets and renews the certificate from Let's Encrypt by itself, sends http to https, and adds Strict-Transport-Security and no `Server` header | Needs a real domain pointing at the server and ports 80 and 443 open |
| Settings | `deploy/.env` (copied from `deploy/.env.example`, git-ignored): `DOMAIN`, `DB_PASSWORD`, `JWT_SECRET`, `OWNER_EMAIL` and `OWNER_PASSWORD` are required (the compose refuses to start without them); the business details, delivery fee and bank account are optional | Secrets are only on the server. The owner's password is chosen at the first start and cannot be changed through `.env` afterwards |
| Client address behind the proxy | New setting `FORWARD_HEADERS_STRATEGY` (`none` by default, `native` in the compose): the API takes the visitor's address from `X-Forwarded-For`, only from a trusted (private) proxy address. Closes the item noted in the rate limit decision ("when deployed behind a proxy, forwarded headers must be configured") | The rate limits are per visitor, not one allowance shared by everyone; a made-up header does nothing when not behind a proxy. Tests over real HTTP check both |
| Database address | `DB_HOST` setting (`localhost` by default, `db` in the compose) | The only change to the datasource |
| API description | `OPENAPI_ENABLED` is `false` in the compose | A deployed site does not publish it |
| Backups | A `backup` service dumps the database (`hale-YYYYMMDD-HHMMSS.sql.gz`) and the product photos (`hale-uploads-....tar.gz`) every night at 02:00 Colombo time into `deploy/backups/`, and removes backups 7 or more days old, only after a good new one (written under a temporary name, checked with `gzip -t`, then renamed) | The last seven nights are kept. Photos are saved too: they are files on disk, not in the database |
| Off the machine | The backups stay on the server until someone copies them (the guide shows `rsync`) | A backup on the same machine does not survive the machine. Known limit |
| Restore | `deploy/restore.sh` stops the website and the API, replaces the database (and the photos if given) in one transaction, starts them again, and asks for `RESTORE` first | A damaged file leaves the database empty, not half-filled; everything since the backup is lost, and the script says so |
| The restore is tested | `scripts/restore-test.sh` runs at the end of `make e2e` (so in CI's Browser journeys check): a real backup of the journeys' database (the real `backup.sh`) is restored into a brand new PostgreSQL (the real `restore-database.sh`) and compared table by table and sequence by sequence; it also checks the seven-day rule (a backup of 7 days and 1 hour is removed, 6 days 23 hours stays, a file that is not a backup is untouched) | "A daily backup with a tested restore" (the deployment requirement) is a check that runs on every pull request, not a promise |
| Production on a laptop | `make deploy-check` (`scripts/deploy-smoke.sh`) builds both images, starts all five services with Caddy's own certificate for `localhost`, checks the site and API through the proxy, that health, the API description and the database, API and website ports are not reachable, the owner's login cookie flags, a backup, a change and a restore | The real Let's Encrypt certificate and a copy to another machine are the parts it cannot try. It is not a CI check (it builds two images, several minutes) |
| Images | `backend/Dockerfile`: JDK builds the jar, a JRE runs it as an ordinary user with a health check. `frontend/Dockerfile`: `npm ci`, `npm run build`, `next start`, with the whole install kept because Next reads `next.config.ts` and needs TypeScript to do so | The frontend image is large (hundreds of MB), which does not matter for one server |
| Not done | No monitoring or alerts, no standby, no email | Written in the guide's "Known limits" |

### Decision log, phase 7, pull request 6 (the owner's guide), 2026-11-20

| Topic | Decision | Effect |
| --- | --- | --- |
| The guide | `docs/08-handover-guide.md`, written for the salon owner (no technical words): signing in and the Overview, adding a product, handling an order, handling a booking (including the consultation outcome and what it unlocks), recording a purchase, issuing an invoice, then services, customers, a daily, weekly and monthly routine, what to do when something looks wrong, and who looks after what | The four things the deployment requirement asks the handover guide to cover (add a product, handle a booking, record a purchase, issue an invoice) and the rest of the dashboard |
| Four things the system never does | A request is not a booking (R2), an invoice is not a payment (R4), it sends no messages (the owner uses Message on WhatsApp), prices come from the system (R7) | The rules are explained as the owner meets them, not as rules |
| Exact words | The guide names every button, tab and field as the screen words it; each bold label was checked against the frontend's text, and three statements that were wrong on first writing were corrected (the Overview's Low stock tile, no search on the Appointments list, payments can never be removed) | CLAUDE.md asks that it is kept true when a label changes |
| What the owner cannot do | Changing the business details, fees, bank account or the owner's password after the first start are not screens in v1 | The guide says to ask whoever looks after the server |

### Decision log, phase 7, pull request 7 (the accessibility pass), 2026-11-20

| Topic | Decision | Effect |
| --- | --- | --- |
| The check | `e2e/accessibility.journey.ts` (axe, WCAG 2.0 to 2.2 A and AA) over 33 pages at 1280 px and 360 px, plus a 44 px touch size check and no sideways scroll at 360 px, part of the Browser journeys check | Accessibility cannot get worse unnoticed; a failure names the rule and the elements |
| What it found | 571 problem elements on 44 page and width combinations (569 low contrast and 2 a day button whose name did not contain its label), the dashboard's 11 list pages with no heading, the dashboard scrolling sideways on a phone, small tap targets (first on every public page), and a calendar area the keyboard could not reach | All fixed in this pull request |
| Contrast versus the designs | The designs' muted text (45 to 60 percent brown) fails AA, which CLAUDE.md requires. Quiet text is now 68 percent on light grounds and 60 percent on the dark one | **A design change for the designer to review.** The three greys become one. CLAUDE.md says the designs win on look but the accessibility requirement is the project's own, and the two conflicted: AA was kept. The change is mechanical and in one test (`contrast.test.ts`), so it can be tuned |
| The gold | champagne-700 only for large type; champagne-900 for small gold text and hover colours; champagne-500 never as text | Hover colours are a shade darker than the design's |
| Touch | 44 px on a touch screen through Tailwind's `pointer-coarse`, the designs' sizes for a mouse | The desktop looks as designed; a phone gets usable targets |
| Headings | The dashboard's top bar title is the page's `h1`; the pages' titles are `h2` | One `h1` per page; a screen reader can jump to the page's title |
| The dashboard on a phone | Below 768 px the menu is a scrolling row above the page | The design has nothing for a phone; the pages no longer scroll sideways at 360 px. **Not in the designs: to confirm with the team** |
| The date picker's buttons | Named number first; the month is drawn content | Speech control works and the look is unchanged |
| Not covered | Keyboard-only and screen reader use, zoom to 200 percent, focus order and dialogs' focus return need a person (a checklist is in docs/04, section 9) | Stated, not claimed |

### Decision log, phase 7, pull request 8 (the cart drawer and the notice), 2026-11-20

| Topic | Decision | Effect |
| --- | --- | --- |
| The drawer | A native `<dialog>` opened by the header's bag, drawn once for all public pages in the site frame; slides in and out in 450 ms (instantly for reduced motion) through four phases (closed, opening, open, closing) kept in a small tested state machine | Focus stays inside, Escape closes (and the slide out is seen), the page behind cannot be used, focus returns to the bag |
| Prices | Only from `POST /orders/quote`, asked for while the drawer is on the page, for collection | R7: nothing is added in the page, and a closed drawer makes no request |
| The notice | The design's "Added to cart — {name}" at the top right for 3.2 s, as a box for the eye and a hidden polite announcement | Announced once, not twice; the box keeps its words while it fades |
| Product page | Only a product that went in shows the notice; the two problems (the most of one product, a full cart) stay beside the button | The old inline "Added to cart. View cart" line is gone |
| Landing cards | The design's Add to cart bar over the picture (always shown on touch); the picture's link is not a keyboard stop, the name is the link; the button's name starts with its words | Add to cart works from the front door; a button is never inside a link |
| The bag | Still a link to `/cart`; a plain click opens the drawer; modifier clicks, no scripts, and the cart and checkout pages go to the page | Nothing breaks without JavaScript, and no drawer opens on top of the cart |
| Not in the design | The bag keeps working as a link; no Remove in the drawer (the stepper to nothing removes) | The design's drawer is followed as drawn |

### Decision log, phase 7, pull request 9 (the splash), 2026-11-20

| Topic | Decision | Effect |
| --- | --- | --- |
| What it is | The design's full-screen intro on the landing page: the 3D bottle, the logo drawn in at 2.1 s, the screen splitting open at 3.1 s, gone at 4.0 s; a click or any key skips | The front door has the designed first moment, and it never holds anyone up for more than four seconds |
| How often | Once a browser session, through the session cookie `hale-splash-seen` that the cover sets itself; the server reads it and leaves the cover out of the page for someone who has seen it | No flash of the page before the cover; a reload or another page does not bring it back |
| Reduced motion | Never shown, and no cookie; a tiny script hides the cover before the first paint and the cover asks the browser again when it starts | A still screen for four seconds is only a wait |
| Without JavaScript | The cover is hidden by a `noscript` rule | The site is never stuck behind a cover that nothing can remove |
| The scene | Reuses the real scene, framed as the design's splash (looks at 1.5) with the design's single drop (swells 1.6 to 1.9 s, falls to 2.32 s, ripple 2.3 to 3.2 s, ring 5.4 wide); the hero keeps its camera (1.3) and its calmer drop loop | The intro is finished before the cover opens; the logo is over the bottle's lower part as in the design |
| Two scenes | While the splash is up the hero's scene does not draw; afterwards it starts settled and its first drop begins at once | One WebGL scene at a time on a phone; no second turn and lift, and no ripple from nowhere |
| Skipping | A skip opens the cover at once from where it was and it is gone 900 ms later; skipping something opening or gone changes nothing | The same motion as the timeline's own split |
| Accessibility | Hidden from a screen reader; the page behind does not scroll meanwhile; the caption uses the quiet text level of docs/04 section 9 | Decoration only, and AA |
| Journeys | `skipSplash(context)` in `e2e/support.ts` sets the cookie (`guestContext` calls it); `splash.journey.ts` has the splash's own five checks | The other journeys are not hidden behind the cover |
| Not in the design | The caption's colour (AA) and the real scene instead of the prototype's own | Stated here, not hidden |

### Decision log, phase 7, pull request 10 (the landing page's motion), 2026-11-20

| Topic | Decision | Effect |
| --- | --- | --- |
| What moves | Only what the landing design draws: the hero's text entrance (after the splash), the section reveals, the price count-up and the magnetic Shop skincare button; the phone menu's stagger already existed | The page moves as designed and no more |
| Not built | Route cross-fades, underline-drawing links, the field focus line, the condensing header, scroll storytelling, shared-element morph, drag-to-rotate (listed in docs/04 section 4, shown in no design) | CLAUDE.md says to ask the team; the developer can say which they want |
| Library | None: CSS transitions plus one IntersectionObserver (`lib/visible.ts`); Framer Motion, which was planned, is not added | No new dependency or bundle weight; easy to add if a morph is wanted |
| Hero entrance | Held back only while the splash is up (`entranceWaits`), so with no splash there is no movement at all | A first visit gets the entrance; everyone else gets a page that is simply there |
| Reveals | `data-reveal` pending or shown; hidden only inside `@media (scripting: enabled) and (prefers-reduced-motion: no-preference)`; a 5 second CSS safety until the page runs (`data-hydrated`) | Never any lost content: no scripts, reduced motion, and scripts that never start all show the page |
| Prices | Count 0 to the price in 900 ms from the design's curve; the end text is the API's own formatted text, never worked out; the server sends it as the text | R7: the animation cannot change a price; no counting without scripts or with reduced motion |
| Magnet | The design's code (7 and 5 px ranges, so at most 3.5 and 2.5 px) rather than the Design System's "3px"; off for reduced motion | Matches the screen the design shows |
| Accessibility checks | The axe run keeps reduced motion (final state); the motion journey reads computed opacity because Playwright treats opacity 0 as visible | Both the moving and the still page are checked |

### Decision log, frontend redesign (v2), step 1 (the rules and the plan), 2026-11-22

| Topic | Decision | Effect |
| --- | --- | --- |
| Why | The team wanted a modern, neutral, liquid-glass look close to a chosen template. Claude Design (project "Hale Cosmetics v2") produced Design System v2, 18 boards covering all 36 routes, and a Handover page | `design/claude-design-v2/` is the source of truth; the first round in `design/claude-design/` is superseded |
| Build order | 21 steps, each a pull request into `development`: tokens, controls, surfaces, pictures, site chrome, landing, splash handover, shop, checkout, booking, account, dashboard shell, appointments, calendar, orders, invoices and customers, catalogue, materials, the sweep, then `development` into `main` (`docs/redesign/build-plan.md`) | `main` keeps the first-round look until the last step |
| Old and new side by side | The first-round tokens, fonts and tests stayed until step 20; a screen built to v2 used only v2 tokens. **Done in step 20 (2026-11-23):** all of it is removed, and `no-first-round.test.ts` fails the build on any first-round token, font, class or deleted component left | Between steps `development` was a mix; it no longer is |
| Palette and type | Neutral ink, grey and white with no coloured accent; Manrope, and IBM Plex Mono only for reference numbers; no serif and no script | Replaces ivory, espresso and champagne, and the Cormorant, Jost and Parisienne fonts |
| Photographs | The Vitamin C Serum standard: portrait 3:4 on a cream set, the frame is the photograph, plates redrawn on the same set, stock photographs as stand-ins under one shared tone, the owner's photographs never graded, people allowed in stock photographs | Replaces the white packshot frame and the "no faces" rule; the Alpha Arbutin sample on white is withdrawn |
| Hero | A photograph only, no 3D bottle; only the splash keeps its bottle and opens onto the photograph | The hero's scene, its loop code and tests are removed in step 7 |
| Status word | Requested on every screen; "Awaiting confirmation" stays only as the Overview tile's heading | The Booking sent page and its test change |
| Where the designs lose | The Cancel appointment dialog's "the customer is told it is off" is not built (v1 sends no notifications); the invented calendar hours, consultation times, tab counts and shop pager give way to what the app does | CLAUDE.md: the rules and the v1 scope win over the designs |
| Backend | No change: `image_alt` already exists and the upload endpoint already rejects a blank description | No migration |
| Not redesigned | The printed A4 invoice (a PDF made by the backend) | The first-round invoice design stays its reference |

### Decision log, frontend redesign (v2), step 20 (the sweep), 2026-11-23

| Topic | Decision | Effect |
| --- | --- | --- |
| What was removed | Every first-round colour (ivory, sand, blush, champagne, espresso, forest, the old clay shades, the warm line), the first-round type scale, radii and shadow, the Cormorant, Jost and Parisienne fonts, the sand panel, drift and shimmer helpers, and the first-round components (`button-styles`, `text-field`, `form-controls`, `load-error`, `retry-button`, `quantity-stepper`, `product-plate`) with their tests, `design-tokens.test.ts`, `contrast.test.ts` and `plate-colours.test.ts` | The base layer is white with ink text in Manrope; the layout loads two fonts |
| The guard | `no-first-round.test.ts` fails on a first-round token in `globals.css`, a first-round font anywhere, a first-round class (colours, `uppercase`, wide tracking, the old radii and type names), or an import of a deleted component; 13 deliberate leftovers were each caught | Nothing of the first round can come back unseen |
| Accessibility | The axe journey draws every route at 1440, 1024, 768 and 390 px, with the two pages that need something to show (the order confirmation, the request received page) and the customer's account drawn with real data, and the dashboard's not found page | A contrast or sideways-scroll problem at any of the four widths fails the build; a page that scrolls sideways names the elements past the edge |
| A real finding at 1024 px | Orders, appointments and invoices ran 80 to 95 px past the right edge: the dashboard's page container was the whole screen (1024 px), so their tables kept every column, but with the 248 px menu the page has 776 px | The column beside the menu is a page container of its own (same name, so the nearest wins): from 900 to 1148 px of screen the tables and columns measure the column and stack when it is narrow. At 1440, 768 and 390 px nothing changes |
| Page weight and first paint | `performance.journey.ts` loads six pages cold at 390 px and reads bytes (by kind), first contentful paint and largest contentful paint from the browser. Measured: landing 409 KB, shop 271, a product 260, treatments 268, owner's overview 322, owner's products 335 (scripts 158 to 226, styles 19, fonts 44, pictures 46 to 168) | Budgets about half as much again; the times are a floor on localhost, the bytes are the fair measure |
| The first-round designs | `design/claude-design/` is not touched (the designs are the team's, and the invoice PDF's reference `Hale Invoice.dc.html` is in it). No code reads it | The team decides whether to keep it as history or remove it; nothing depends on the answer |

### Decision log, customer auth showcase, 2026-11-23

Asked for by the developer after the redesign was merged: the right-hand side of the customer's Log in and Create an account pages "looks a little bland", and this is the customer-facing part of the site, so it should be elegant, modern, minimal and move well. Settled with the developer in two rounds of questions before any code.

| Topic | Decision | Effect |
| --- | --- | --- |
| What it is | A slideshow of four stock photographs with the shop's line at the top and three floating glass cards telling a customer what an account gives them | Replaces the board's one still photograph and one line (`Public-v2-SignIn`), a team decision recorded here and in `docs/04` and `CLAUDE.md`; `design/` is not edited |
| The words | The shop's line (the landing page's headline) and three cards: Track your orders, Request treatments, See every booking, each with a true second line (R1: a consultation recorded as suitable; R2: confirmed yet) | Nothing the app does not do is promised |
| The photographs | The leaf-shadow wall, the clay mask, the facial and the ferns. Not the amber dropper (the developer's choice), the close-up of a face or the consultation room | Four pictures, calm behind words |
| Motion | Calm and slow: 7 s a photograph, a 1.2 s cross-fade, a 5 percent drift, the words and cards rising in 800 ms. Reduced motion: none of it moves and every word is there at once | Held while a mouse rests on it or the keyboard is on a dot; **the pause button was removed on the same day at the developer's wish, from both pages** (see the owner's entry below for what that leaves open) |
| Scope | Both pages, the form side's entrance and success moment, the phone banner (one card that changes with the photograph) and a pause button with dots | The old log in caption "A treatment request needs an account. A consultation does not." moves under the form |
| Contrast | Measured over the brightest pixel of every photograph at three widths: the line 5.6 to 1 or better, the cards' words 5.5 or better, the dots' lines 3 or better. The first try (a weaker fade) measured 1.9 to 2.9 to 1 on the leaf-shadow wall, so the fade was strengthened and the dots made brighter | The journey measures it again (axe cannot read text over a photograph) |
| Page weight | `performance.journey.ts` now loads both pages cold at 390 px after the slideshow has settled: 416 and 413 KB (scripts 224, styles 20, the four photographs 144, fonts 44), first paint about 50 ms on localhost; budgets 620 KB in all and 220 KB of pictures. Only the first photograph is fetched at first; the other three come 1.5 s after the page settles. A preload on the first photograph was tried and added 32 and 99 KB of pictures to the two pages, so it is left to the browser's own loading (Next's development warning about the largest paint remains in development only) | The slideshow costs about as much as the landing page's hero |
| Not built | A "Forgot password" link (v1 sends no email), a count of anything, a testimonial | Out of v1 scope |

### Decision log, owner sign in redesign, 2026-11-23

Asked for by the developer straight after the customer pages merged: "the owner should also get a nice-looking UI consistent with the entire website". Settled in one round of questions.

| Topic | Decision | Effect |
| --- | --- | --- |
| Layout | The customer pages' split frame, with the form on the dashboard's dark (#1A1A1A) | One family, and the owner's door cannot be taken for the customers' |
| The showcase | The ferns, the leaf-shadow wall and the facial, darkened; the shop's line; three cards about the dashboard (Confirm appointments, Handle orders and invoices, Watch your raw materials) | No live figure is shown before sign in |
| Extras | The entrance and the "Signed in" moment on the owner's button too, and a quiet "Back to the shop" link. Not chosen: a line about the two-hour session (the length is a server setting the page cannot read) | The owner's form has the customer form's button states |
| **The pause button** | Removed from **both** pages, at the developer's wish ("there's no need for a pause button"). The slideshow still holds while a mouse rests on it or the keyboard is on a dot, and reduced motion runs no animation | **Decided by the developer on 2026-11-23, knowingly: keep it without a pause control.** WCAG 2.2.2 (level A) asks for a way to pause moving content that starts by itself and lasts over five seconds beside other content; without a button only the hold on hover and keyboard focus and reduced motion remain (a person on a touch screen cannot stop it). If the project's WCAG AA aim is ever meant strictly, a pause control, or a slideshow that stops after one round (which needs no button), should come back |
| Replaces | The single dark glass card of redesign step 13 (`Admin-v2-SignIn`) | Recorded in `docs/04` and `CLAUDE.md`; `design/` is not edited |

### Decision log, owner overview and dashboard redesign, 2026-11-23

Asked for by the developer as the project nears hand-over: "the owner is one person running the whole shop, so everything must be easy to spot and easy to manage", with an Overview that shows at a glance what needs her and how the shop is doing, including her revenue. Settled in two rounds of questions.

| Topic | Decision | Effect |
| --- | --- | --- |
| Who uses it, and where | One owner, no staff, on a laptop and on her phone equally | One design that reads top to bottom on a phone and in columns on a laptop, with big tap targets |
| What the Overview puts first | "Needs you now", then today, then how the shop is doing | The first thing she sees is what waits for her, each with a way to act |
| What needs her | New appointment requests and orders; appointments that have passed but are not marked completed; orders Ready or Dispatched but not completed; unpaid invoices with their age; completed work with no invoice yet; low raw materials; products out of stock but still on the shop | `GET /admin/overview/attention` (docs/02, section 14b) |
| Revenue | **Invoiced sales**, split products (invoices from orders) and treatments (invoices from appointments), with **received** (payments she recorded) and **outstanding** beside it | R4 and R6 hold: an invoice is a sale and not a payment, and no profit figure exists. Completed work with no invoice is listed under "needs you now", so the sales figures are never quietly incomplete |
| Graphs | This month against last month; sales by month for the year (products and treatments stacked); best sellers this month; what she spent on raw materials by month (the existing report, titled purchases only and kept apart from sales so it is never read as profit); orders and bookings per week; where every order stands | New read-only endpoints; the chart components are plain SVG, so no runtime dependency is added |
| Colours | Neutral base plus one deep fern green (taken from the fern photograph), for charts, highlights and the active menu; the status colours stay (green done, amber waiting, clay trouble) | Recorded in `docs/04`; replaces the "no coloured accent" rule for the dashboard only |
| Helpers | Quick-action buttons in the lists, live count badges on the menu, a search box at the top. Not chosen: a grouped menu | The badges and the search are built (the dashboard shell pull request, `docs/04` "v2 dashboard shell, counts and search"): four menu items carry a count that refreshes itself, and the top bar searches orders, invoices and customers at once. The quick-action buttons are built too (the lists pull request, `docs/04` "v2 quick actions in the lists"): the next step of an order, Record a payment on an invoice, Review request on an appointment, with waiting rows tinted |
| Spec | A19 added to `docs/01`. The earlier reading of R6, "no sales endpoint", was too strict: R6 says only sales totals and purchase totals may be shown, never profit; the purchase report stays purchases only | `ReportRuleTests` still forbids `/admin/reports/sales` and every profit, margin and usage endpoint; the sales figures live under `/admin/overview` |

## 3. Development workflow

| Topic | Decision |
| --- | --- |
| Repository | Monorepo `hale-cosmetics` with `backend/`, `frontend/`, `docs/`, `design/`, `docker-compose.yml`, `README.md`, `CLAUDE.md`, `.claude/skills/` |
| Branching | `main` is stable and deployable. `development` is integration; all branches (`feature/...`, `fix/...`, `chore/...`, `docs/...`, `ci/...`) merge by pull request into `development`. `development` is merged into `main` when a phase is demo-ready |
| Pull requests | Each PR must pass CI before merge. Branch protection (required checks) needs GitHub Pro or the Student pack for private repositories |
| CI | GitHub Actions `ci.yml` with three checks: "Backend tests" (`./mvnw -B verify`, with Testcontainers starting its own PostgreSQL 17 on the runner's Docker), "Frontend build" (`npm ci`, lint, `npm test`, build) and "Repo rules" (`.github/scripts/check-repo-rules.sh`: no secrets or build output tracked, valid migration names, merged migrations never edited) |
| Local database | Docker Compose, container `hale-db`, PostgreSQL 17, host port 5433 (to avoid clashing with other local Postgres instances), database and user `hale` |
| Config and secrets | Committed `application.properties` holds harmless dev defaults such as `${DB_PASSWORD:hale_dev_password}` and `${DB_PORT:5433}`. Real secrets (JWT signing key, owner seed password, bank details, deployed passwords) come from environment variables only; there is no `local.properties`. `.env` is git-ignored and `.env.example` is committed. Docker Compose reads `.env`, and Spring imports it with `spring.config.import=optional:file:../.env[.properties]` (path relative to `backend/`; a missing file is fine and a real environment variable still wins). Use plain `KEY=VALUE` lines without quotes. The frontend reads `API_BASE_URL` (server-side only, default `http://localhost:8080`) from its own environment, because Next.js loads `frontend/.env*` and not the root `.env`. **Secrets never go in Git.** |
| Database tool | DBeaver for inspecting tables and data |
| Claude Code | Reads `CLAUDE.md`, then this `docs/` folder, and uses the project skills in `.claude/skills/`. Work in small vertical slices (migration, entity, repository, service, controller, test, frontend page) |
| Platform | Developer machines are MacBooks (macOS, zsh) |

## 4. Implementation phases

Each phase ends with something demonstrable. No calendar dates are fixed because the team's start week is not fixed; work backwards from the Week 14 business plan and Week 15 presentation.

| # | Phase | Done when |
| --- | --- | --- |
| 1 | Foundation: repo, Docker Compose with PostgreSQL, Spring Boot skeleton, Flyway baseline, Next.js skeleton with design tokens, CI | `docker compose up` starts the database; both apps run; a health endpoint is reached from the frontend |
| 2 | Auth and catalogue: users, roles, owner and customer login and registration, owner seed, product and service CRUD with image upload (local disk), public product and service pages | The owner can log in, add a product with an image, and it shows on the public site; a customer can register and log in |
| 3 | Orders: cart, checkout (guest and customer), confirmation, admin order list, detail with WhatsApp link (A18) and status changes | A guest order appears in the dashboard with correct server-calculated totals |
| 4 | Booking and consultation gate: requests, inbox, confirm, reject, reschedule, cancel, consultation records, calendar, clash check, WhatsApp link on appointment detail | R1, R2, R3 each have a passing automated test |
| 5 | Inventory and reports: materials, purchases, adjustments, movements, low-stock, monthly report and comparison | Entering a purchase raises stock and appears in the right month's report |
| 6 | Billing, customers and overview: invoices, payments, PDF, the customers directory, dashboard overview (A17, built last) | R4 passes its test and the owner can create, pay and print an invoice |
| 7 | Landing and finish: the designed landing page with the 3D splash, motion polish, accessibility pass, browser tests of the four key journeys (a fourth CI check), OpenAPI and a fuller README, deployment with HTTPS, nightly backups, a restore test and the handover guide | The owner can complete every workflow in the demo script without help, on a deployed site that has survived a restore test |
| 8 | Frontend redesign (v2): the whole interface rebuilt to `design/claude-design-v2/` in 21 steps (`docs/redesign/build-plan.md`) | Every one of the 36 routes matches its board at 1440, 1024, 768 and 390 px; the first-round tokens, fonts and tests are gone; axe is clean; `development` is merged into `main` |

## 5. Testing and acceptance

Unit tests for services; Testcontainers integration tests for repositories and endpoints; Playwright flows for the four main journeys (order, consultation to treatment, purchase to report, order to invoice to payment). Acceptance is a demo run with the owner using realistic data (see the demo script in the specification).

## 6. Deployment (to be decided with the owner)

Nothing in the build depends on this. The apps run anywhere Docker runs: a backend image and a frontend image, configured by environment variables, with PostgreSQL as a separate database. Prices and terms below were checked on 7 November 2026; recheck before deciding.

- Vercel's free Hobby plan is for non-commercial use; a business site needs Pro (about $20 per user per month).
- Render free web services sleep after 15 minutes, which suits demos only. Paid instances start around $7 (512 MB) and $25 (2 GB); Postgres from about $6 (256 MB) to $19 (1 GB). Whether the free Hobby workspace allows business use is unconfirmed.
- One server running Docker Compose (for example Hetzner, roughly 4 to 6 euros a month for 2 vCPU and 4 GB) is cheapest but needs someone to patch, back up, and monitor it.
- A `.lk` domain renews for roughly $27 to $90 a year depending on the registrar. Product images fit free tiers (Cloudinary 25 credits a month, or Cloudflare R2 10 GB).

| Option | Estimated monthly cost (USD, medium use) |
| --- | --- |
| Render for everything, lean | about 22 |
| Render for everything, medium | about 52, plus 25 if the Pro workspace is required |
| Vercel Pro frontend, Render backend and database | about 64 |
| One server with Docker Compose | about 7 to 10 |

Medium use means about 200 visitors and 20 orders or bookings a day. These are estimates, not load tests.

Decided 2026-11-19 (phase 7, pull request 5): **one server with Docker Compose**, the cheapest option and the one the developer chose. It is built in `deploy/` and described in `07-deployment.md`: PostgreSQL 17, the API and the website as images built from `backend/Dockerfile` and `frontend/Dockerfile`, Caddy in front (automatic HTTPS, one domain, `/api` and `/media` to the API and the rest to the website), and a backup service. The provider, the domain and who maintains the server are still the owner's to decide (open question 17); nothing in the build depends on them.

Operations requirements regardless of provider: environment variables for secrets, HTTPS only, daily database backup with a tested restore, owner account created by a one-time seed, and a short handover guide (add a product, handle a booking, record a purchase, issue an invoice).

## 7. Risks

| Risk | Mitigation |
| --- | --- |
| Owner answers arrive late and change scope | Keep v1 to must-haves; log changes against requirement IDs |
| Learning Spring Boot while building slows delivery | One vertical slice at a time; ask Claude Code to explain each new pattern; start with the catalogue module |
| Owner finds the dashboard hard to use | Show the design screens first; test with the owner before coding each module |
| Free-tier hosting sleeps, pauses, or bars commercial use | Free tiers for demos only; check commercial terms; decide hosting and budget with the owner before launch |
| Treatment booking clashes or consultation misuse | Automated tests for R1 and R3; database exclusion constraint; owner can revoke eligibility |
| Personal data and consultation notes leak | Owner-only access, hashed passwords, HTTPS, no unnecessary fields |
| Product photos look inconsistent | Product plate system, photo guide for the owner |
| Product claims (whitening, hair growth) create compliance issues | Neutral wording; confirm every claim with the owner |
| The redesign leaves the site half old and half new for weeks | Built on `development` only; `main` is merged once, at the last step; a screen built to v2 uses only v2 tokens, and the sweep fails the build on any first-round token left (done in step 20: `no-first-round.test.ts`) |
| The owner has not seen the neutral v2 look (her own look was warm cream) | Show her the landing board before the last step; her own photographs keep the warmth |
| Glass is unreadable or slow on some phones | Every glass surface has a tested opaque fallback; at most three layers on screen; blur at most 28 px; text measured against the worst pixel |

## 8. Open questions for the owner

Defaults in brackets are what v1 assumes if no answer comes.

1. The real product catalogue: names, prices in LKR, sizes, variants, real photos. [Catalogue from the WhatsApp screenshots; plates instead of photos]
2. Delivery areas and charges; whether collection has a pickup address. [Flat delivery fee in configuration]
3. Treatment list, prices, durations; consultation fee. [Entered by the owner in the dashboard; seeded with Hydra Facial, Facials, Lip Blushing]
4. Staff and rooms: how many, working hours. [One staff resource and one room]
5. Consultation: how it is done, whether it expires, whether it covers all treatments. [One `SUITABLE` consultation unlocks treatments until revoked]
6. Cancellation and no-show policy; reschedule limits. [Owner decides case by case]
7. When a service invoice is issued. [Owner generates it after the appointment]
8. Invoice format, tax or registration number, numbering, partial payments, refunds. [Sequential `HC-0001`; partial payments allowed; no refunds]
9. Raw materials: names, units, suppliers, opening stock. [Owner enters opening stock as the first adjustment]
10. What the owner means by monthly cost. [Raw material purchases only, labelled as such]
11. Email or SMS notifications. [Not in v1; on-screen reference numbers only, plus a manual WhatsApp link for the owner]
12. Brand files: original logo (vector if possible), exact colours and fonts, real photography. [Logo as supplied; colours estimated]
13. The official business name and the real phone, email, address, opening hours, and social accounts. [Blank until set (`BUSINESS_*` in `.env`), and then left out of the site and the invoices]
14. Whether `halecosmetics.lk` will host the new system. [Yes; to be confirmed]
15. Wording and claims for the Minoxidil Serum and the whitening products. [Neutral labels, no medical claims]
16. Business bank account details for transfers, and the invoice footer terms. [Placeholders, supplied through environment variables]
17. Deployment: who maintains the system after handover, monthly budget, how the owner can pay for hosting, backup and recovery expectations.

## 9. Go-Digital mapping (for the assignment reports)

| Phase | Report, due | Source |
| --- | --- | --- |
| 1. Business analysis | Analysis, Week 6 | Specification section 1; open questions above |
| 2. Deprivation analysis | Analysis, Week 6 | Problems table in the specification |
| 3. Strategic direction | Strategic, Week 10 | Specification section 3 (scope and priorities) |
| 4. eBusiness model | Strategic, Week 10 | Specification sections 4 and 5, key journeys |
| 5. Integration plan | Business plan, Week 14 | Architecture, API design, database design |
| 6. Technology plan | Business plan, Week 14 | Stack decisions, phases, deployment, security, backup |
