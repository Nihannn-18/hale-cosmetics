# Hale Cosmetics: API Design

Spring Boot REST API. All endpoints live under `/api/v1`, speak JSON, and are documented with springdoc-openapi (Swagger UI at `/swagger-ui.html` in development). The frontend never talks to the database.

Business rules R1 to R7 are defined in the [specification](01-specification.md); this file says where each is enforced.

## 1. Conventions

**Access levels**

| Label | Meaning |
| --- | --- |
| Public | No login |
| Customer | Logged in with role `CUSTOMER` |
| Owner | Logged in with role `OWNER`; all `/admin/**` endpoints |

**Authentication.** `POST /auth/login` sets a JWT in an httpOnly, Secure, SameSite cookie. The browser sends it automatically; the frontend never reads the token. Cross-origin calls (the site and API are subdomains of one site) need `credentials: 'include'`, and CORS allows only the site origin. State-changing requests also need a CSRF token (header `X-XSRF-TOKEN`, value from the `XSRF-TOKEN` cookie). The cookies are `hale_session` (the login, httpOnly, Secure, `SameSite=Strict`; owner 2 hours, customer 7 days, no refresh) and `XSRF-TOKEN` (readable by scripts). Every response sets `XSRF-TOKEN`, so the website needs no separate call to get one. A POST, PUT, PATCH or DELETE without a matching token is `403 FORBIDDEN`, and that includes login and logout and every request that carries a valid `hale_session` (a matching token is an `X-XSRF-TOKEN` header that is present and equal to the `XSRF-TOKEN` cookie). GET, HEAD and OPTIONS need no token. A `hale_session` that is expired, tampered with or signed with another key counts as no login, so public pages keep working.

**Status codes.** `200` OK, `201` created (with `Location`), `204` no content, `400` validation error, `401` not logged in, `403` wrong role or someone else's data, `404` not found, `409` rule or state conflict, `429` rate limited.

**Error shape (every failure)**

```json
{
  "code": "APPOINTMENT_CLASH",
  "message": "That time overlaps another confirmed appointment.",
  "fieldErrors": [ { "field": "start", "message": "must be in the future" } ]
}
```

`fieldErrors` is an empty array unless `code` is `VALIDATION_FAILED`.

| Code | HTTP | When |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | Bean Validation failed |
| `UNAUTHENTICATED` | 401 | No or expired session |
| `FORBIDDEN` | 403 | Wrong role, for example a customer calling `/admin/**`. Another customer's order is `404 NOT_FOUND`, not 403, so the answer never confirms that it exists |
| `NOT_FOUND` | 404 | No such resource (also used for guest lookups that do not match) |
| `INVALID_STATUS_TRANSITION` | 409 | Lifecycle does not allow it |
| `TREATMENT_REQUIRES_CONSULTATION` | 409 | Rule R1 |
| `APPOINTMENT_CLASH` | 409 | Rule R3 |
| `OVERPAYMENT` | 409 | Payment exceeds the balance (rule R4) |
| `INVOICE_EXISTS` | 409 | A live invoice already exists for that order or appointment |
| `NOTHING_TO_INVOICE` | 409 | The order or appointment has a total of 0 (a free item, a free service, or no service), so there is nothing to invoice |
| `INSUFFICIENT_STOCK` | 409 | Adjustment would make stock negative |
| `UNIT_LOCKED` | 409 | A raw material's unit cannot change once any stock has been recorded for it |
| `PRODUCT_UNAVAILABLE` | 409 | Ordered product is inactive, out of stock, or does not exist (the answer is the same for all three, so it never says which ids exist) |
| `EMAIL_TAKEN` | 409 | Registration with an existing email |
| `RATE_LIMITED` | 429 | Too many attempts |

**Rate limits** (per client network address): `POST /auth/login` 10 attempts a minute and `POST /auth/register` 10 an hour (settings `hale.rate-limit.*`). Over the limit the answer is `429 RATE_LIMITED` with a `Retry-After` header in seconds. Every attempt counts, even one rejected for a missing CSRF token. `POST /orders` is limited to 10 an hour (`hale.rate-limit.order-per-hour`), counted on its own. `GET /orders/{refNo}` (the guest lookup) is limited to 10 a minute (`hale.rate-limit.lookup-per-minute`), counted on its own; every lookup counts, found or not. `POST /appointments/consultation` and `POST /appointments/treatment` share one limit of 10 an hour (`hale.rate-limit.booking-per-hour`), counted apart from every other limit. `GET /appointments/{refNo}` (the guest booking lookup) shares the 10 a minute of the order lookup, because both are the same kind of guess. `POST /orders/quote` is limited to 60 a minute (`hale.rate-limit.quote-per-minute`), also on its own.

**Money** is a JSON string with two decimals (`"2000.00"`, LKR) to avoid floating-point errors. **Times** are ISO-8601 with offset (`2026-11-20T10:00:00+05:30`); dates are `YYYY-MM-DD`. **IDs** are numbers. Reference numbers (`ORD-000123`, `BKG-000045`, `HC-0007`) are strings.

**Pagination** on list endpoints: `?page=0&size=20&sort=createdAt,desc`. Response:

```json
{ "items": [ ], "page": 0, "size": 20, "totalItems": 134, "totalPages": 7 }
```

**Rules for implementers.** Controllers are thin; services hold rules and transactions. Return DTOs, never entities. Never trust client totals or prices (R7). Rate limit login, register, `POST /orders`, and guest order lookup. Consultation notes appear only in `/admin/**` responses. The API sends no email, SMS or WhatsApp messages in v1; WhatsApp links are built in the frontend from the customer's phone.

## 2. Auth

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /auth/register` | Public | Create a customer account |
| `POST /auth/login` | Public | Log in, set cookie |
| `POST /auth/logout` | Any | Clear cookie |
| `GET /auth/me` | Any | Current user, role, linked customer id; 401 if none |

`POST /auth/register`

```json
{ "fullName": "Nimali Perera", "email": "nimali@example.com", "phone": "0771234567", "password": "min 10 chars" }
```

`POST /auth/login` takes `{ "email", "password" }` (the email is matched ignoring case and spaces) and answers `200` with the `/auth/me` body and the `hale_session` cookie. A wrong password, an unknown email and a disabled account all give the same `401 UNAUTHENTICATED`. `POST /auth/logout` answers `204` and clears the cookie. `GET /auth/me` also checks that the account is still enabled, so switching an account off ends its session at once. For the owner, `customerId` and `fullName` are `null`.

Creates a `users` row (`CUSTOMER`) and links it to an existing guest `customers` row only when both the normalised email and the normalised phone match, or creates a new one. Returns `201` with the `/auth/me` body and sets the login cookie, so the person is logged in at once. Login returns the same body. Spaces around the name, email and phone are ignored; the password must be 10 to 128 characters; the phone must be a Sri Lankan number in any common form (`0771234567`, `077 123 4567`, `+94 77 123 4567`) and is stored as `94771234567`. An email that already has an account is `409 EMAIL_TAKEN`. All field problems are reported together in `fieldErrors`. When a guest record with the same normalised email AND phone exists and no account owns it, the new account takes it over (and its name becomes the one given); email alone or phone alone never links. Login failures always return a generic `UNAUTHENTICATED` ("email or password is incorrect").

`GET /auth/me` response

```json
{ "userId": 12, "role": "CUSTOMER", "email": "nimali@example.com", "customerId": 31, "fullName": "Nimali Perera" }
```

## 3. Catalogue (public reads)

| Method and path | Purpose |
| --- | --- |
| `GET /products?category=&q=&page=&size=&sort=` | Active products in a page; `category` is a category id; `q` is a case-insensitive search on the name; `sort` is `name` or `price`, optionally followed by `,asc` or `,desc` |
| `GET /products/{id}` | One active product |
| `GET /categories` | Categories in `sort_order` |
| `GET /services?kind=` | Active services; `kind` is `TREATMENT` or `CONSULTATION` |
| `GET /services/{id}` | One active service |
| `GET /business` | The business details the owner has confirmed, for the public site |

Product response

```json
{
  "id": 4, "name": "Alpha Arbutin Serum", "description": "…", "howToUse": "…", "sizeLabel": "15 ml",
  "price": "2000.00", "categoryId": 1, "categoryName": "Serums",
  "packagingType": "DROPPER", "imageUrl": null, "imageAlt": null, "inStock": true
}
```

When `imageUrl` is null the frontend draws the product plate from `packagingType` and the category (see the design file).

How the product list behaves:

- Only active products are listed. Out-of-stock products stay in the list, marked `inStock: false`.
- Without `sort`, products come in category order (`sort_order`), then by id.
- `page` starts at 0, `size` defaults to 20 and may be at most 100, and `sort` accepts only `name` or `price`. Anything else returns `400 VALIDATION_FAILED` and names the field in `fieldErrors`.
- `q` matches anywhere in the name and treats `%` and `_` as plain characters.
- An unknown or inactive id returns `404 NOT_FOUND`.

Categories and services are short lists, so they return plain arrays instead of the page envelope. A service looks like this:

```json
{ "id": 2, "name": "Hydra Facial", "description": "…", "price": "15000.00", "durationMinutes": 60, "kind": "TREATMENT" }
```

`kind` is `CONSULTATION` for the consultation row, so a consultation request, and its invoice, copy a price like any other service (rule R7).

Business details (decided 2026-11-19, phase 7)

```json
{
  "name": "HALE Cosmetics & Aesthetics", "phone": "0777654756", "email": "hello@example.lk",
  "addressLines": ["No. 12, Galle Road", "Colombo 03"],
  "openingHours": [ { "days": "Monday - Friday", "hours": "9.00 - 18.00" }, { "days": "Sunday", "hours": "Closed" } ]
}
```

- **Public and read-only.** No login; POST, PUT and DELETE are refused. The settings are the ones the invoice prints (`hale.business.*`), so the owner confirms each detail once: `BUSINESS_NAME`, `BUSINESS_PHONE`, `BUSINESS_ADDRESS`, `BUSINESS_EMAIL` and the new `BUSINESS_HOURS`.
- **Only what the public site may show.** Exactly these five fields. The registration number and the invoice terms are for invoices only and are not sent.
- **Nothing is made up.** A detail that is not set is absent (`phone`, `email`) or an empty list (`addressLines`, `openingHours`), never a blank string, `null` or a placeholder, so the site leaves that part out. `name` falls back to "HALE Cosmetics & Aesthetics".
- **`BUSINESS_ADDRESS`** is one or more lines separated by `|`. **`BUSINESS_HOURS`** is entries written `days = hours` separated by `|` (`Monday - Friday = 9.00 - 18.00 | Sunday = Closed`), sent in the order written. Each entry is split at its first `=`, so a time such as `9:00` stays whole.
- **A mistyped hours entry stops the API from starting**, with a message that names `BUSINESS_HOURS` and the entry, instead of the site quietly missing a line.

## 4. Catalogue admin (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/products?active=&page=&size=` | All products including inactive; `active=true` or `false` filters; same page envelope as the shop |
| `GET /admin/products/{id}` | One product, active or not (for the edit form) |
| `POST /admin/products` | Create |
| `PUT /admin/products/{id}` | Replace fields |
| `PATCH /admin/products/{id}` | Toggle `active`, `inStock` or both (`{ "active": false }`); an empty body is `400` |
| `POST /admin/products/{id}/image` | Upload image (multipart: `file`, `alt`); returns the new `imageUrl` |
| `GET/POST/PUT /admin/categories` | Category management |
| `GET /admin/services`, `POST`, `PUT /admin/services/{id}`, `PATCH /admin/services/{id}` | Same pattern; `PATCH` toggles `active` |

Product request (`POST` and `PUT`)

```json
{ "categoryId": 1, "name": "Alpha Arbutin Serum", "description": "…", "howToUse": "…", "sizeLabel": "15 ml",
  "packagingType": "DROPPER", "price": "2000.00", "inStock": true, "active": true }
```

Product and service responses in `/admin/**` carry the same fields as the shop plus `active`. A created thing answers `201` with a `Location` header. Text is trimmed and optional text that is only spaces is stored as not set. A price with more than two decimals is `400` on `price`, never rounded, and an unknown `categoryId` is `400` on `categoryId`.

**Photos.** `POST /admin/products/{id}/image` is `multipart/form-data` with a `file` part and an `alt` field (required, up to 200 characters). Only JPG, PNG and WebP up to 5 MB are accepted, and the type is read from the file's own first bytes, never from its name or its Content-Type. SVG and GIF are refused. The stored name is a random UUID, never the uploaded name. The answer is `{ "imageUrl", "imageAlt" }`, and replacing a photo removes the old file. Photos are served read-only and to anyone at `GET /media/products/{uuid}.{jpg|png|webp}` (settings `hale.images.directory`, default `backend/uploads`, git-ignored, and `hale.images.public-base-url`). They are kept behind an `ImageStorage` interface so a cloud bucket can replace the folder when hosting is decided. Products are never deleted; set `active` false.

Categories: `GET /admin/categories` lists them in order, `POST` creates (a new one goes last unless `sortOrder` is given) and `PUT /admin/categories/{id}` renames or reorders. A name that exists, ignoring case, is `409 CATEGORY_EXISTS`. Services: `GET /admin/services/{id}` returns one, active or not; `kind` is `TREATMENT` or `CONSULTATION`, `durationMinutes` is 1 to 1440, and `PATCH` takes `{ "active": false }`.

## 5. Orders

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /orders` | Public or Customer | Place an order |
| `POST /orders/quote` | Public | What would this cart cost? Nothing is saved |
| `GET /orders/{refNo}?phone=` | Public | Guest lookup; needs reference and phone |
| `GET /me/orders` | Customer | Own order history |
| `GET /me/orders/{refNo}` | Customer | One own order |

`POST /orders` request. Note there is no price or total: the server computes everything (R7).

```json
{
  "customer": { "fullName": "Nimali Perera", "phone": "0771234567", "email": "nimali@example.com" },
  "fulfilmentType": "DELIVERY",
  "deliveryAddress": "12 Galle Road, Panadura",
  "paymentPreference": "BANK_TRANSFER",
  "notes": "Please call before delivery",
  "items": [ { "productId": 4, "quantity": 2 }, { "productId": 9, "quantity": 1 } ]
}
```

For a logged-in customer the `customer` block is ignored and the account's customer record is used. Server steps in one transaction: validate every product is active and in stock (`PRODUCT_UNAVAILABLE`), find or create the customer, copy name and price into `order_items`, compute `subtotal`, add the flat delivery fee when `DELIVERY`, insert the order as `PLACED` with a sequence-based `orderNo`.

Rules, decided 2026-11-13:

- **Who orders.** A logged-in, switched-on customer orders as their own record. Everyone else (no login, a logged-in owner, an account switched off after login) is a guest and must send the `customer` block: `fullName`, `phone` (a Sri Lankan number) and `email`, all required. A guest matches an earlier guest record only when both the normalised phone and the normalised email match, and never matches an account's record. Otherwise a new guest record is made.
- **Limits.** 1 to 20 of one product, at most 20 lines. Two lines for the same product are merged, and the merged quantity may not pass 20. `notes` up to 1000 characters, `deliveryAddress` up to 500.
- **Address.** Required (not blank) for `DELIVERY`. For `COLLECTION` it is ignored and not saved.
- **Fee.** The flat fee is the setting `hale.delivery.flat-fee` (environment variable `DELIVERY_FLAT_FEE`), 0 until the owner sets it. Only `DELIVERY` pays it.
- **Response.** `201` with no `Location` header, because looking an order up needs the phone number too. Times are UTC (`2026-11-20T04:35:00Z`).

Response `201`

```json
{
  "orderNo": "ORD-000123", "status": "PLACED", "fulfilmentType": "DELIVERY",
  "paymentPreference": "BANK_TRANSFER",
  "customerPhone": "94771234567", "deliveryAddress": "12 Galle Road, Panadura",
  "items": [ { "productName": "Alpha Arbutin Serum", "unitPrice": "2000.00", "quantity": 2, "lineTotal": "4000.00" } ],
  "subtotal": "5750.00", "deliveryFee": "0.00", "total": "5750.00",
  "bankTransferDetails": { "bank": "…", "accountName": "…", "accountNumber": "…", "note": "Use ORD-000123 as the payment reference." },
  "steps": [ { "status": "PLACED", "at": "2026-11-20T04:35:00Z" }, { "status": "CONFIRMED", "at": null }, { "status": "READY", "at": null }, { "status": "DISPATCHED", "at": null }, { "status": "COMPLETED", "at": null }, { "status": "CANCELLED", "at": null } ],
  "createdAt": "2026-11-20T04:35:00Z"
}
```

`bankTransferDetails` is present only for `BANK_TRANSFER`, and only when the owner has set the bank details up (the settings `BANK_NAME`, `BANK_ACCOUNT_NAME` and `BANK_ACCOUNT_NUMBER`, all three). Otherwise the field is left out and the confirmation page says the bank details are given when we call to confirm.
`customerPhone` is the number stored with the customer, in the one form every phone is saved in (`94771234567`). `deliveryAddress` is left out for collection.
`steps` (decided 2026-11-17) always lists all six statuses in lifecycle order with the time the order reached each, and `at` is `null` until it has (sent as `null`, not left out). Placed is the time the order was made. The `201`, the guest lookup and `GET /me/orders/{refNo}` all carry it, and it is the same list the owner's detail has, built by one piece of code (`OrderStep.allOf`), so the two cannot disagree. A collection order never reaches Dispatched and a delivery order never reaches Ready; the page decides which steps to draw.

**Pricing a cart** (decided 2026-11-17)

`POST /orders/quote` is what the cart and checkout pages show. The browser never adds up prices (rule R7), so it sends the cart and displays what comes back.

```json
{ "fulfilmentType": "DELIVERY", "items": [ { "productId": 4, "quantity": 2 }, { "productId": 9, "quantity": 1 } ] }
```

Response `200` (nothing is created, so not `201`):

```json
{
  "fulfilmentType": "DELIVERY",
  "items": [
    { "productId": 4, "productName": "Alpha Arbutin Serum", "unitPrice": "2000.00", "quantity": 2, "lineTotal": "4000.00", "available": true },
    { "productId": 9, "productName": "Retired Serum", "quantity": 1, "available": false }
  ],
  "subtotal": "4000.00", "deliveryFee": "450.00", "total": "4450.00",
  "canOrder": false
}
```

- **Same code as ordering.** The quote and `POST /orders` price the cart in one shared class (`OrderPricing`), so the total shown is the total charged. A test places the same cart both ways and compares every line and total.
- **Same limits.** 1 to 20 of one product, at most 20 lines, duplicate lines merged and the merged quantity capped at 20. A price, line total, fee or total sent by the client is ignored. Public; as for any POST it needs the CSRF token.
- **Unavailable lines.** A product that is retired, out of stock or unknown is not refused: its line comes back with `available: false`, has no price or line total, and is left out of the totals, so the cart page can say which one to remove. An unknown product has no name either. `canOrder` is true only when every line is available. `POST /orders` still refuses an unavailable product with `409 PRODUCT_UNAVAILABLE`.
- **Nothing orderable costs nothing.** If no line is available the subtotal, the fee and the total are all `0.00`, delivery included.
- **The fee.** Only `DELIVERY` pays the flat fee (the setting `hale.delivery.flat-fee`). This is how the pages learn it; no other endpoint exposes it.

**Looking an order up** (decided 2026-11-13)

- `GET /orders/{refNo}?phone=` (public) returns the same body as the `201` above. It needs the reference AND the phone, and works for any order, including one placed by a logged-in customer. The phone is compared after normalising (`077 123 4567` and `+94 77 123 4567` match) and the reference may be typed in lower case. Every miss gives the same `404 NOT_FOUND` ("No order matches that reference and phone number."): no such order, a different phone, or a missing, blank or unreadable phone. Never a hint about which part was wrong. It is limited to 10 lookups a minute per address. Order numbers count up one by one, so the lookup relies on the phone and the rate limit, not on the reference being secret.
- `GET /me/orders?page=&size=` (customer) returns the logged-in customer's own orders, newest first, as a page (`size` 1 to 100, default 20) of summaries: `{ "orderNo", "status", "fulfilmentType", "itemsSummary", "total", "createdAt" }`. There are no lines in the list; the whole order is one more request. `itemsSummary` (decided 2026-11-17) is the short line the account page shows under the reference: the product names copied when the order was placed (rule R7), in the order they were ordered, each followed by ` ×N` only when the quantity is above one, joined with `, `. After three names the rest are counted: `Alpha Arbutin Serum ×2, SPF Cream`, or `A ×2, B, C and 2 more`. The lines of a whole page are loaded together, so a page costs the same number of queries however many orders it holds.
- `GET /me/orders/{refNo}` (customer) returns one of their own orders in full. Someone else's order, a guest's order and an unknown reference all give `404 NOT_FOUND` ("We could not find that order."). An account switched off after it logged in is `401`, as for `GET /auth/me`. Both `/me` endpoints need the customer role: no login is `401` and the owner is `403`.

## 6. Orders admin (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/orders?status=&q=&from=&to=&page=&size=` | List, newest first; `q` matches order number, name, or phone |
| `GET /admin/orders/{id}` | Detail with items and customer |
| `PATCH /admin/orders/{id}/status` | Move the order along its lifecycle |

```json
{ "status": "DISPATCHED" }
```

Allowed: `PLACED→CONFIRMED`, `CONFIRMED→READY` (collection only) or `DISPATCHED` (delivery only), `READY|DISPATCHED→COMPLETED`, `PLACED|CONFIRMED→CANCELLED`. Anything else is `409 INVALID_STATUS_TRANSITION`, including a move to the status the order already has.

Decided 2026-11-13. All three endpoints need the owner role.

- **List filters.** `status` is one of the six words (anything else is `400`). `q` is part of the order number or of the customer's name (any case), or, when it is nothing but digits (spaces, dashes, dots, brackets and a leading `+` are ignored, at least 3 digits), part of the phone typed any way: `077 123` finds `94771234567`. A leading `0` is dropped, so a search for order number `0123` can also find phones that contain `123`. `%` and `_` match themselves. `from` and `to` are dates (`YYYY-MM-DD`) in Colombo time and both days are included; a bad date, or `to` before `from`, is `400`. Newest first, `size` 1 to 100 (default 20).
- **List row.** `{ id, orderNo, status, fulfilmentType, paymentPreference, customerName, customerPhone, total, createdAt, nextStatuses }`: the design's columns, the `id` for the detail link, and `nextStatuses` (the same answer as the detail's, from `OrderStatus.nextFor`) so the list's quick button never repeats the lifecycle rules.
- **Detail.** The customer's order body plus `id`, `customer { id, fullName, phone, email }`, `notes` (left out when empty) and `nextStatuses`. Its `steps` are the same list the customer's order body has (since 2026-11-17): all six statuses in the design's order, `[ { "status": "PLACED", "at": "2026-11-20T04:35:00Z" }, { "status": "CONFIRMED", "at": null }, ... ]`, with `at` null until the order reaches that status. `nextStatuses` is what the owner's buttons may do from here, for example `["DISPATCHED", "CANCELLED"]` for a confirmed delivery order, and empty for a completed or cancelled one. The status buttons are built from it, so the rules live in one place.
- **Moving an order.** `PATCH` returns the whole order, as the detail does. The `409` says what was tried: `A delivery order that is Confirmed cannot be moved to Ready.` or `The order is already Confirmed.` The order row is locked while it is moved, so if two requests ask for the same move at once exactly one succeeds and the other gets `409`.
- **Not here.** Marking an order paid belongs to invoices and payments (rule R4, phase 6). The WhatsApp link (A18) is built in the frontend from `customer.phone`.

## 7. Booking (customer side)

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /appointments/consultation` | Public or Customer | Request a consultation |
| `POST /appointments/treatment` | Customer | Request a treatment (rule R1) |
| `GET /me/eligibility` | Customer | Whether treatment requests are unlocked |
| `GET /me/appointments` | Customer | Own appointment history |
| `GET /appointments/{refNo}?phone=` | Public | Guest lookup of a request status |

`POST /appointments/consultation`

```json
{
  "customer": { "fullName": "Nimali Perera", "phone": "0771234567", "email": "nimali@example.com" },
  "serviceId": null,
  "requestedStart": "2026-11-25T10:00:00+05:30",
  "notes": "Pigmentation on my cheeks"
}
```

`POST /appointments/treatment`

```json
{ "serviceId": 2, "requestedStart": "2026-11-28T14:00:00+05:30", "notes": "" }
```

The treatment endpoint requires a logged-in customer. In one transaction it looks up the customer's most recent non-revoked consultation record; if it is not `SUITABLE` it returns `409 TREATMENT_REQUIRES_CONSULTATION` (R1). Booking a consultation never changes eligibility. Both endpoints create the appointment as `REQUESTED` with a sequence-based `refNo` (R2). The `requestedStart` is only a preference; no clash check happens until the owner confirms.

Response `201` (both)

```json
{ "refNo": "BKG-000045", "type": "TREATMENT", "status": "REQUESTED", "serviceName": "Facials",
  "requestedStart": "2026-11-28T08:30:00Z", "message": "Your request is pending. We will confirm it with you.",
  "createdAt": "2026-11-20T04:35:00Z" }
```

Decided 2026-11-18 (phase 4, pull request 1, the consultation request and the lookups):

- **Who asks.** The same rule as an order, in one place (`CustomerResolver`): a logged-in, switched-on customer asks as their own record and the `customer` block is ignored; anyone else (no login, a logged-in owner, an account switched off after login) is a guest and must send `customer` (`fullName`, `phone`, `email`). A guest matches an earlier guest record only when both the normalised phone and the normalised email match, and never an account's record.
- **The time.** `requestedStart` is required, ISO 8601 with an offset or `Z` (`2026-11-25T10:00:00+05:30`), in the future and within a year; otherwise `400` on that field. Every time in an answer is UTC (`Z`), as for orders; the website shows Colombo time.
- **Only a consultation.** `POST /appointments/consultation` makes a `CONSULTATION` whatever else it is sent. `serviceId` may be left out (the seeded Consultation service, 30 minutes, is used) or name an active consultation; a treatment's id is `400` on `serviceId` ("A treatment is requested from its own page"), because the treatment endpoint is the consultation gate (rule R1) and this one must not be a way round it. An unknown or switched-off service is `400` too.
- **A request is not a booking (rule R2).** It is saved `REQUESTED` with no confirmed time and no resource. A `status`, `type`, `confirmedStart`, `resourceId` or `refNo` in the request is not read. Notes are up to 1000 characters, trimmed, and blank means none. Nothing is checked against the diary until the owner confirms.
- **The answer** is the body above without `confirmedStart` and `confirmedEnd`, which appear once the owner has confirmed (and `serviceName` is left out when there is no service). `message` is a plain sentence for the status: "Your request is pending. We will confirm it with you." / "Your appointment is confirmed." / "This appointment is complete." / "We could not confirm this time. Please contact us to arrange another." / "This appointment was cancelled."
- **Guest lookup.** `GET /appointments/{refNo}?phone=` returns the same body. It needs the reference AND the phone (compared after normalising; the reference may be typed in lower case with spaces around it) and works for any appointment, including an account's. Every miss is the same `404 NOT_FOUND` ("No booking matches that reference and phone number."). It never shows the owner's reason, the resource, the notes or the customer's details.
- **My appointments.** `GET /me/appointments?page=&size=` (customer) returns the logged-in customer's own appointments, newest first, as a page (`size` 1 to 100, default 20) of `{ "refNo", "type", "status", "serviceName", "requestedStart", "confirmedStart", "createdAt" }` (`serviceName` and `confirmedStart` left out when there are none). No login is `401`, the owner is `403`, an account switched off after it logged in is `401`, as for `/me/orders`. A page costs the same number of queries however many appointments it holds.

`GET /me/eligibility`

```json
{ "eligible": false, "reason": "NO_CONSULTATION" }
```

`reason` is one of `NO_CONSULTATION`, `NOT_SUITABLE`, `FOLLOW_UP_NEEDED`, `REVOKED`, or null when eligible. It exposes the outcome category only, never the owner's notes.

Decided 2026-11-18 (phase 4, pull request 3, the consultation gate):

- **Who may ask for a treatment.** Only a logged-in customer: no login is `401`, the owner is `403`, and an account switched off after it logged in is `401` (as for `/me/orders`). There is no `customer` block: the account's own record is used. A customer account with no customer record behind it is simply not eligible.
- **The body.** `serviceId` (required), `requestedStart` (required, ISO 8601, in the future and within a year) and `notes` (up to 1000 characters, trimmed, blank means none). Nothing else is read: a `status`, `type`, `confirmedStart`, `resourceId` or `refNo` in the request is ignored (rule R2). The answer is the same body as for a consultation request.
- **Order of the checks.** A bad body or time is `400` on that field; then the service must be an active treatment, otherwise `400` on `serviceId` (a consultation is requested from its own endpoint); only then the gate. A request that is refused saves nothing.
- **The gate (rule R1).** The customer's records are read newest first and the first one that has not been revoked decides. `SUITABLE` lets the request through. `NOT_SUITABLE` and `FOLLOW_UP` do not, and neither does having no record at all. If every record has been revoked the reason is `REVOKED`. A later `FOLLOW_UP` or `NOT_SUITABLE` therefore closes the gate until the owner records a new `SUITABLE`. One `SUITABLE` outcome opens every active treatment, not a single one. Booking, confirming or completing a consultation changes nothing by itself: only a record the owner writes counts.
- **The refusal** is `409 TREATMENT_REQUIRES_CONSULTATION` with a message for the reason: "You need a consultation before a treatment can be requested." (`NO_CONSULTATION`), "After your consultation this treatment was not found suitable. Please contact us to talk it through." (`NOT_SUITABLE`), "You need another consultation before a treatment can be requested." (`FOLLOW_UP_NEEDED`), "You need a new consultation before a treatment can be requested." (`REVOKED`). The page uses `GET /me/eligibility` to decide what to show before anyone tries.
- **`GET /me/eligibility`** is for a logged-in customer only (no login `401`, owner `403`, account switched off `401`). It answers `{ "eligible", "reason", "decidedAt" }`. `decidedAt` is when the owner recorded the suitable outcome that opened treatments (left out when the customer is not eligible), so the page can say "Consultation completed 28 Oct 2026". Never the owner's notes or which record decided.
- **Rate limit.** A treatment request shares the consultation request's allowance of 10 an hour per address, so asking for both cannot double the allowance.

## 8. Booking admin (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/appointments?status=&type=&from=&to=&page=&size=` | Inbox with filters |
| `GET /admin/appointments/{id}` | Detail with customer, consultation record, eligibility |
| `POST /admin/appointments/{id}/confirm` | `REQUESTED→CONFIRMED` (R2, R3) |
| `POST /admin/appointments/{id}/reject` | `REQUESTED→REJECTED` |
| `POST /admin/appointments/{id}/reschedule` | New time for a confirmed appointment (R3) |
| `POST /admin/appointments/{id}/cancel` | `REQUESTED|CONFIRMED→CANCELLED` |
| `POST /admin/appointments/{id}/complete` | `CONFIRMED→COMPLETED` |
| `GET /admin/calendar?from=&to=` | Confirmed appointments in a range |
| `GET /admin/resources` | The active people and rooms an appointment can be confirmed on |

`confirm` and `reschedule` request

```json
{ "start": "2026-11-28T14:00:00+05:30", "end": "2026-11-28T15:00:00+05:30", "resourceId": 1 }
```

`end` may be omitted; the service then uses the service's duration (or a default for consultations). Inside the transaction the service locks the resource, rejects an overlap with another `CONFIRMED` appointment on the same resource (`409 APPOINTMENT_CLASH`), and sets `confirmed_start`, `confirmed_end`, `resource_id`, and status. The database exclusion constraint is the backstop for concurrent requests. `reject` and `cancel` take `{ "reason": "…" }`. Reschedule keeps the status `CONFIRMED`.

Calendar response

```json
[ { "id": 17, "refNo": "BKG-000045", "type": "TREATMENT", "title": "Facials · Nimali Perera",
    "start": "2026-11-28T08:30:00Z", "end": "2026-11-28T09:30:00Z", "resourceId": 1, "status": "CONFIRMED" } ]
```

Decided 2026-11-18 (phase 4, pull request 2, the owner's side). All of these need the owner role; a guest gets `401` and a customer `403`.

- **Inbox.** Newest first, `size` 1 to 100 (default 20). `status` and `type` are the words of the enums (anything else is `400`). `from` and `to` are dates (`YYYY-MM-DD`, Colombo days, both included) of the time the customer **asked for**; a bad date, or `to` before `from`, is `400`. A row is `{ "id", "refNo", "type", "status", "serviceName", "customerName", "customerPhone", "requestedStart", "confirmedStart", "createdAt" }` (`serviceName` and `confirmedStart` left out when there are none). A page costs the same number of queries however many rows it has.
- **Detail.** `{ "id", "refNo", "type", "status", "service": { "id", "name", "durationMinutes" }, "customer": { "id", "fullName", "phone", "email" }, "notes", "decisionReason", "requestedStart", "confirmedStart", "confirmedEnd", "resource": { "id", "name", "type" }, "actions", "createdAt" }`, with `service`, `notes`, `decisionReason`, the confirmed times and `resource` left out when there are none. `actions` is what the owner's buttons may do from here: `["CONFIRM","REJECT","CANCEL"]` for a request, `["RESCHEDULE","COMPLETE","CANCEL"]` for a confirmed appointment, empty for a finished one. The buttons are built from it and so is the `409`, from one place in the code (`AppointmentStatus.actions()`). Three fields come from the consultation records (pull request 3): `consultationRecord` (the owner's record for this appointment, with the notes, left out when there is none), `eligibility` (`{ "eligible", "reason" }` for this appointment's customer, the same answer the customer's page gets) and `canRecordOutcome` (true only for a consultation that is `CONFIRMED` or `COMPLETED` and has no record yet, so the owner's form shows when it should). Every action answers with this same body.
- **Confirm** (rule R2: the only thing that books an appointment). The body may be left out. `start` defaults to the time the customer asked for, `resourceId` to the first active staff member, and `end` to `start` plus the service's duration (30 minutes for a consultation with no service). `start` must be in the future (a request whose time has passed needs a new `start`), `end` after `start`, and a `resourceId` must be an active staff member or room: otherwise `400` on that field.
- **Reschedule** needs `start`; `end` defaults as above and `resourceId` to the appointment's own. It stays `CONFIRMED`, and the clash check runs again.
- **Reject and cancel** need a `reason` (not blank, up to 500 characters), kept for the owner and never shown to the customer. Cancelling a confirmed appointment also gives its time and resource back, so the diary has the time free again and the customer's lookup shows no time.
- **Complete** only from `CONFIRMED`.
- **An action the status does not allow** is `409 INVALID_STATUS_TRANSITION` ("An appointment that is rejected cannot be confirmed.") and changes nothing.
- **No double booking** (rule R3). Confirm and reschedule lock the appointment and then its resource for the whole transaction, then look for another `CONFIRMED` appointment on that resource that overlaps (a range does not include its end, so one that ends when the next starts is fine; only confirmed appointments count). A clash is `409 APPOINTMENT_CLASH` and names what is there so the owner can pick another time: "Owner / therapist is already booked from 15:30 to 16:30 (BKG-000012, Nimali Perera)." (Colombo time). The database's exclusion constraint is the backstop behind the lock.
- **Calendar.** `GET /admin/calendar?from=&to=` takes instants (`2027-01-04T00:00:00Z`); `from` is included and `to` is not, so one week's range can follow the last without anything showing twice. It returns the `CONFIRMED` appointments that overlap the range, in the order they happen, as `{ "id", "refNo", "type", "title", "start", "end", "resourceId", "status" }` where `title` is the service (or "Consultation") and the customer's name. A missing, empty or backwards range, or one longer than 62 days, is `400`.
- **Resources.** `GET /admin/resources` (owner only) lists the people and rooms that are switched on, in the order they were added, as `{ "id", "name", "type" }` (`type` is `STAFF` or `ROOM`), for the Confirm and Reschedule dialogs: an appointment holds one resource, chosen when it is confirmed (the first active staff member when none is sent). Added in pull request 6, because the dialogs have to offer a choice.

## 9. Consultations (Owner)

| Method and path | Purpose |
| --- | --- |
| `POST /admin/consultations` | Record the outcome of a completed consultation |
| `PATCH /admin/consultations/{id}/revoke` | Revoke eligibility |
| `GET /admin/customers/{id}/eligibility` | Eligibility with the deciding record |

```json
{ "appointmentId": 17, "outcome": "SUITABLE", "notes": "Skin assessment, no contraindications." }
```

The appointment must be a `CONSULTATION`; recording the outcome also moves it to `COMPLETED` if it is still `CONFIRMED`. One record per appointment. Revoke takes `{ "reason": "…" }`.

Decided 2026-11-18 (phase 4, pull request 3). All of these need the owner role; a guest gets `401` and a customer `403`.

- **Record an outcome.** `POST /admin/consultations` takes `appointmentId`, `outcome` (`SUITABLE`, `NOT_SUITABLE` or `FOLLOW_UP`, anything else is `400`) and `notes` (optional, up to 4000 characters, trimmed, blank means none). The answer is `201` `{ "id", "appointmentId", "customerId", "outcome", "notes", "revoked", "revokedReason", "createdAt" }` (`notes` and `revokedReason` left out when there are none). An unknown appointment is `404`.
- **When an outcome can be recorded.** Only for a consultation (`409 NOT_A_CONSULTATION`: a treatment has no outcome), and only once it could have happened: `CONFIRMED` or `COMPLETED` (otherwise `409 INVALID_STATUS_TRANSITION`, "An appointment that is requested cannot have an outcome recorded."). One record per appointment (`409 OUTCOME_ALREADY_RECORDED`, also when two are sent at the same moment, because the appointment is locked while the record is written). Recording moves a `CONFIRMED` consultation to `COMPLETED` in the same transaction; one that is already `COMPLETED` stays so.
- **Revoke.** `PATCH /admin/consultations/{id}/revoke` takes a `reason` (not blank, up to 500 characters). The record is kept with `revoked: true` and the reason, and it no longer counts for the gate. Revoking twice is `409 ALREADY_REVOKED`; an unknown record is `404`.
- **A customer's eligibility.** `GET /admin/customers/{id}/eligibility` answers `{ "customerId", "eligible", "reason", "decidingRecord" }` where `decidingRecord` is the record that decided, with its notes, and is left out for a customer with none. When every record is revoked it is the most recent one, so the owner can see what was withdrawn. An unknown customer is `404`. Guest records can be looked up too.
- **The notes stay with the owner.** They appear only in `/admin/**` answers. The guest lookup, a customer's appointment history and `GET /me/eligibility` never carry them (a test checks all three).

## 10. Inventory (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/suppliers`, `POST /admin/suppliers`, `PUT /admin/suppliers/{id}` | Supplier list and edits |
| `GET /admin/materials`, `POST /admin/materials`, `PUT /admin/materials/{id}` | Raw material master with `currentStock` |
| `GET /admin/materials/low-stock` | Active materials at or below threshold |
| `POST /admin/purchases` | Record a purchase |
| `GET /admin/purchases?material=&from=&to=&page=` | Purchase history |
| `POST /admin/stock-adjustments` | Manual adjustment with a reason |
| `GET /admin/stock-movements?material=&page=` | Full movement history |

`POST /admin/purchases`

```json
{ "materialId": 3, "supplierId": 1, "purchaseDate": "2026-11-05", "quantity": "2000.000", "totalCost": "3000.00" }
```

The server works out `unitCost` (the total divided by the quantity), inserts the purchase, inserts a `PURCHASE` stock movement, and raises `current_stock`, all in one transaction. `POST /admin/stock-adjustments` takes `{ "materialId": 3, "quantityChange": "-50.000", "reason": "Spillage" }` (positive or negative, reason required). Opening stock is entered as the first adjustment. A change that would make stock negative is `409 INSUFFICIENT_STOCK`. There is no endpoint that records usage (R5).

Decided 2026-11-18 (phase 5, pull request 1, suppliers and materials). All of these need the owner role; a guest gets `401` and a customer `403`.

- **Suppliers.** `GET /admin/suppliers` is a plain array by name (ignoring case). `POST` and `PUT` take `{ "name", "phone" }`: the name is required (up to 150 characters, trimmed), the phone is optional free text (up to 20 characters, blank means none). A supplier is `{ "id", "name", "phone" }` with `phone` left out when there is none. `POST` answers `201` with a `Location`. A name that exists, ignoring case, is `409 SUPPLIER_EXISTS`; an unknown id is `404`.
- **Materials.** `GET /admin/materials` is a plain array by name (ignoring case), switched-off materials included. A material is `{ "id", "name", "unit", "supplier": { "id", "name" }, "lowStockThreshold", "currentStock", "active", "low" }`: `supplier` is left out when there is none, the two quantities are strings with three decimals (`"120.000"`), and `low` is true when the material is active and `currentStock` is at or below `lowStockThreshold`, so no page holds that rule. `POST` and `PUT` take `{ "name", "unit", "supplierId", "lowStockThreshold", "active" }`: `unit` is one of `g`, `kg`, `ml`, `l`, `units`; `supplierId` may be left out (an unknown one is `400` on that field); `lowStockThreshold` is not negative, with at most 9 digits and 3 decimals; `active` is required. **There is no quantity in hand in the request**: a new material starts with nothing, and only a purchase or an adjustment changes it. A name that exists, ignoring case, is `409 MATERIAL_EXISTS`.
- **Low stock.** `GET /admin/materials/low-stock` is the same materials, only the active ones at or below their minimum, by name. A material with a minimum of 0 and nothing in hand is on it.
- **Never deleted.** There is no delete: a material is switched off with `active`, so old purchases can always point at it.

Decided 2026-11-18 (phase 5, pull request 2, purchases, adjustments and history). Same access rule: owner only.

- **Record a purchase.** `POST /admin/purchases` takes `{ "materialId", "supplierId", "purchaseDate", "quantity", "totalCost" }`. `quantity` is more than 0 (at most 9 digits and 3 decimals). `totalCost` is the total typed from the supplier's invoice, 0 or more (at most 10 digits and 2 decimals; 0.00 is a free item). `purchaseDate` is an ISO date, today in Colombo when left out, and cannot be in the future (`400` on that field). `supplierId` may be left out, and then the material's own supplier is used (none if it has none); an unknown one is `400` on that field. The server works out `unitCost` = `totalCost` / `quantity`, to four decimals, rounded half up; a cost too large for its quantity is `400` on `totalCost`. A missing or unknown material, or one that is switched off, is `400` on `materialId`: a switched-off material must be switched on before it is bought. The answer is `201` with a `Location` and `{ "id", "materialId", "material", "unit", "supplier": { "id", "name" }, "purchaseDate", "quantity", "unitCost", "totalCost", "createdAt" }`, where `supplier` is left out when there is none, quantities have three decimals (`"2000.000"`), `unitCost` four (`"1.5000"`) and `totalCost` two (`"3000.00"`).
- **Adjust stock.** `POST /admin/stock-adjustments` takes `{ "materialId", "quantityChange", "reason" }`. The change is signed, with at most 9 digits and 3 decimals, and not zero (`400` on that field). The reason is required, up to 300 characters, trimmed. It works on a switched-off material too. A change that would take stock below nothing is `409 INSUFFICIENT_STOCK` with a message that says how much is in hand ("Only 50.000 g is in hand.") and writes nothing; going down to exactly 0 is allowed. A `type` in the body is not read, so an adjustment is always an `ADJUSTMENT` and can never be recorded as usage (R5). The answer is `201` with the movement: `{ "id", "materialId", "material", "unit", "type", "quantityChange", "reason", "createdAt" }`.
- **Opening stock.** `POST /admin/materials` also takes an optional `openingStock` (0 or more, at most 9 digits and 3 decimals). When it is more than 0, an `ADJUSTMENT` with the reason "Opening stock" is written in the same transaction, so a material that cannot be created leaves nothing behind. `PUT` never reads it.
- **One transaction, one lock.** A purchase, an adjustment and opening stock each lock the material's row first, then write the purchase or reason, write the stock movement and change `currentStock`, all in one transaction. Two changes at the same moment cannot lose an update or take stock below nothing, and `currentStock` always equals the sum of the movements.
- **Purchase history.** `GET /admin/purchases?material=&from=&to=&page=&size=` is the usual page `{ "items", "page", "size", "totalItems", "totalPages" }`, newest purchase date first and, within a date, newest entry first. `from` and `to` are ISO dates and both days are included; a date that is not a date, or `from` after `to`, is `400`. `size` is 1 to 100 (20 when left out) and `page` counts from 0.
- **Movement history.** `GET /admin/stock-movements?material=&page=&size=` is the same page, newest first. A movement is `{ "id", "materialId", "material", "unit", "type", "quantityChange", "reason", "purchaseId", "createdAt" }`: a `PURCHASE` has `purchaseId` and no reason, an `ADJUSTMENT` has a `reason` and no `purchaseId` (the missing one is left out). The only two types are `PURCHASE` and `ADJUSTMENT`.
- **No edit, no delete.** A purchase or a movement is never changed or removed; a wrong purchase is put right with an adjustment that says why.
- **Last purchase.** A material gains `"lastPurchase": { "purchaseDate", "unitCost" }` (left out when it has never been bought): its latest purchase date and, on one date, its latest entry. It is on the list, the detail and the low-stock list, and the list reads all of them in one query however many materials there are. The materials page shows it as "Unit cost" and "Last purchase".
- **The unit is locked.** A `PUT /admin/materials/{id}` that changes `unit` once any movement exists is `409 UNIT_LOCKED`, because 500 g turning into 500 kg would silently change every quantity in the history. Saving the same unit is fine.

## 11. Reports (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/reports/purchases?month=YYYY-MM` | One month by material, beside the month before |
| `GET /admin/reports/purchases/compare?from=YYYY-MM&to=YYYY-MM` | Month totals over a range (up to 24 months) with change versus the previous month |

```json
{
  "title": "Raw material purchase expenditure",
  "month": "2026-11",
  "previousMonth": "2026-10",
  "lines": [
    { "materialId": 3, "material": "Alpha arbutin powder", "unit": "g", "quantity": "2000.000",
      "totalCost": "52500.00", "previousTotalCost": "42000.00", "change": "10500.00" }
  ],
  "total": "52500.00",
  "previousTotal": "42000.00",
  "change": "10500.00"
}
```

The compare response is `{ "title": …, "months": [ { "month": "2026-10", "total": "…", "changeFromPrevious": "…", "changePercent": "…" } ] }`. No endpoint returns profit, cost of goods, or consumption (R5, R6).

Decided 2026-11-18 (phase 5, pull request 3, the monthly report). Owner only; read-only.

- **The month report is the design's table.** `GET /admin/reports/purchases?month=2026-11` answers with the month, the month before (`previousMonth`, December of the year before for a January), and one line for every material bought in either month: `quantity` and `totalCost` for this month, `previousTotalCost` for the month before and `change` (this month minus last month, so a rise is positive and a fall is negative, `"-7200.00"`). A material bought only last month is there with this month at `"0.00"`. `total`, `previousTotal` and `change` are the total row, the sum of the lines. Money has two decimals and quantity three, all as strings. Lines are by material name, ignoring case. A month is a calendar month of purchase dates (a purchase date is Colombo's calendar day), the first day to the last. Switched-off materials stay in it.
- **`month` is strict.** Four digits for the year (1000 to 2999), a dash, two digits for the month: `2026-11`. Anything else, including a blank `month=`, is `400` on `month`. Left out altogether it is the current month in Colombo. A future month is fine and empty.
- **The comparison.** `GET /admin/reports/purchases/compare?from=2026-01&to=2026-06` lists every month from `from` to `to` (both included, oldest first, at most 24), also the months with no purchases (`total` `"0.00"`). `changeFromPrevious` is the month's total minus the month before it, and for the first month that month before is read from outside the range. `changePercent` is that change as a percentage of the month before, with one decimal, rounded half up (`"33.7"`, `"-100.0"`), and is **left out when the month before spent nothing**. A missing or malformed `from` or `to` is `400` on that field; `to` before `from`, or more than 24 months, is `400` on `to`.
- **Purchases only.** The totals are the sum of the purchases' `total_cost` as typed (R5). Adjustments and opening stock never change them. The answer has no usage, cost of goods, sales or profit figure, and there is no endpoint for one (R6).

## 12. Billing (Owner)

| Method and path | Purpose |
| --- | --- |
| `POST /admin/invoices` | Create from an order or an appointment |
| `GET /admin/invoices?status=&q=&from=&to=&page=` | History with search |
| `GET /admin/invoices/{id}` | Detail with lines and payments |
| `GET /admin/invoices/{id}/pdf` | Branded A4 PDF |
| `POST /admin/invoices/{id}/payments` | Record a payment |
| `PATCH /admin/invoices/{id}/void` | Void with a reason |

`POST /admin/invoices`

```json
{ "orderId": 55, "discount": "0.00" }
```

or `{ "appointmentId": 17, "discount": "500.00" }`. Exactly one source is required. Lines copy descriptions and unit prices from the order items, or from the service name and price for appointments (R7). Invoice number comes from `invoice_no_seq`. Status starts `UNPAID` (R4). A second live invoice for the same source returns `409 INVOICE_EXISTS`.

`POST /admin/invoices/{id}/payments`

```json
{ "method": "BANK_TRANSFER", "amount": "5000.00", "paidOn": "2026-11-21", "reference": "TXN-889123" }
```

In one transaction the service inserts the payment and recomputes the invoice status from the payments total. A payment above the remaining balance is `409 OVERPAYMENT`. Void invoices accept no payments. `PATCH …/void` takes `{ "reason": "…" }` and is irreversible.

Invoice response

```json
{
  "id": 8, "invoiceNo": "HC-0007", "status": "PARTIALLY_PAID", "issueDate": "2026-11-20",
  "customer": { "id": 31, "fullName": "Nimali Perera", "phone": "0771234567", "email": "nimali@example.com" },
  "source": { "type": "ORDER", "refNo": "ORD-000123" },
  "lines": [ { "description": "Alpha Arbutin Serum", "quantity": 2, "unitPrice": "2000.00", "lineTotal": "4000.00" } ],
  "subtotal": "5750.00", "discount": "0.00", "total": "5750.00",
  "paid": "5000.00", "balance": "750.00",
  "payments": [ { "method": "BANK_TRANSFER", "amount": "5000.00", "paidOn": "2026-11-21", "reference": "TXN-889123" } ]
}
```

The PDF endpoint returns `application/pdf`, built from one Thymeleaf template with the owner's logo file embedded. Re-downloading an issued invoice gives identical content.

Decided 2026-11-19 (phase 6, pull request 1, create, list and read). Owner only; a guest gets `401` and a customer `403`. Payments and void are described in the next block (pull request 2); the PDF comes after.

- **Create.** `POST /admin/invoices` takes `{ "orderId" or "appointmentId", "discount" }`: exactly one source (neither is `400` on `orderId`, both is `400` on `appointmentId`, an unknown one is `400` on its own field) and an optional discount of 0 or more with at most 2 decimals. **Nothing else is read**: a total, a line, a status or a number in the body is ignored (R7). The answer is `201` with a `Location` and the same body as the detail.
- **Which sources.** An **order** may be invoiced in any status but Cancelled (`409 INVALID_STATUS_TRANSITION`, "A cancelled order cannot be invoiced."), because a customer who pays by bank transfer often pays before it is ready. An **appointment** only once it is Completed (the same code, "An appointment can be invoiced only once it is Completed.").
- **Lines (R7).** An order's items are copied with their name, quantity and unit price, in the order's order; a flat delivery fee is a line of its own ("Delivery", quantity 1), so the invoice total is the order total. An appointment is one line, quantity 1, with the **service's name and price as they are when the invoice is made** (an appointment keeps no price of its own). Nothing changes on the invoice if the product, the service or the order's items change later.
- **Totals.** `subtotal` is the lines added up, `total` is `subtotal` less `discount`, both worked out on the server. A discount that is the whole subtotal or more is `400` on `discount` (an invoice must be for something). A subtotal of 0 (a free item, or an appointment whose service is free or missing) is `409 NOTHING_TO_INVOICE`.
- **One live invoice per order or appointment.** A second is `409 INVOICE_EXISTS` and the message names the invoice that is there. A void invoice frees the link, so a replacement can be issued. Two requests at the same moment leave exactly one (the order's or appointment's row is locked while it is made, and the database's unique index is the backstop).
- **The number** is `HC-` and the next number of `invoice_no_seq` with at least four digits (`HC-0001`, `HC-10000`), taken after every check, never reused (a void invoice keeps its number). `issueDate` is today in Colombo.
- **The list.** `GET /admin/invoices?status=&q=&from=&to=&page=&size=` is the usual page `{ "items", "page", "size", "totalItems", "totalPages" }`, newest issue date first and, on one date, the latest first. `status` is one of the four words (anything else is `400`; blank is no filter). `q` is part of the invoice number, the customer's name, the order or booking reference (any case) or, when it is only digits, part of the phone; `%` and `_` match themselves. `from` and `to` are ISO dates on the issue date, both days included; a bad date, or `to` before `from`, is `400`. `size` is 1 to 100 (20 when left out). A row is `{ "id", "invoiceNo", "status", "issueDate", "customerId", "customerName", "customerPhone", "source": { "type", "id", "refNo" }, "total", "paid", "balance" }`.
- **The detail.** `GET /admin/invoices/{id}` is the sample above with `source` also carrying the order's or appointment's `id`, `customer.email` left out when there is none, the payments oldest first (a payment has `method`, `amount`, `paidOn` and, when there is one, `reference`) and, only on a void invoice, `voidedReason`. `paid` is the payments added up and `balance` is `total - paid`; **a void invoice owes nothing** (`balance` `"0.00"`) though its payments stay on the record. The customer shown is the linked customer as they are now. An unknown id is `404`.
- **A document, never edited.** There is no way to edit or delete an invoice: a wrong one is voided and replaced.

Decided 2026-11-19 (phase 6, pull request 2, payments and void). Owner only.

- **Record a payment.** `POST /admin/invoices/{id}/payments` takes `{ "method", "amount", "paidOn", "reference" }`. `method` is `CASH` or `BANK_TRANSFER` (anything else is `400`). `amount` is more than 0 with at most 10 digits and 2 decimals (`400` on `amount`). `paidOn` is an ISO date, today in Colombo when left out, never in the future (`400` on `paidOn`), and may be earlier than the invoice's issue date (a customer may pay before the invoice is made). `reference` is the bank transfer's, up to 100 characters, trimmed and left out when blank. **Nothing else is read**: a status, a paid amount or a balance in the body is ignored (R4). The answer is `201` with a `Location` (the invoice) and **the invoice as it now is**, so a page can show the new status and balance without asking again.
- **One transaction, one lock (R4).** The invoice's row is locked, the payment is written and the status is worked out again from the payments' total: `UNPAID` when nothing is paid, `PARTIALLY_PAID` when something but not everything is, `PAID` when the whole total is. Two payments at the same moment take turns, so they can never together pass the total.
- **Refusals.** A payment above the balance is `409 OVERPAYMENT` and the message says how much is still owed ("The payment is more than the balance: 750.00 is still owed."); on a Paid invoice it is "That invoice is already paid in full.". A void invoice is `409 INVALID_STATUS_TRANSITION` ("A void invoice accepts no payments."). Nothing is written when a payment is refused.
- **Payments are only ever added.** There is no way to list, edit or delete one on its own. A mistake is put right in the open: the invoice is voided and replaced, and the payment stays on the record.
- **Void.** `PATCH /admin/invoices/{id}/void` takes `{ "reason" }` (required, up to 300 characters, trimmed; `400` on `reason`). It works from any live status, Paid included, and answers `200` with the invoice. The invoice **keeps its number, its lines and every payment**, shows `status` `VOID` and `voidedReason`, and owes nothing (`balance` `"0.00"`). It **cannot be undone**: a void invoice voided again is `409 INVALID_STATUS_TRANSITION` ("That invoice is already void."), and there is no way to set a status back. It frees the order or appointment, so a replacement can be issued with a new number. A void and a payment at the same moment end consistently: the void always goes through, and the payment is either recorded first (and stays on the record) or refused.

Decided 2026-11-19 (phase 6, pull request 3, the PDF). Owner only (a guest gets `401`, a customer `403`, an unknown id `404`, an id that is not a number `400`).

- **The file.** `GET /admin/invoices/{id}/pdf` answers `200` with `application/pdf`: one A4 page, or more when the lines need it (the table heading and "Page n of m" are on every page). `Content-Disposition: inline; filename="HC-0007.pdf"` (the browser's viewer shows it, and saving it names it after the invoice) and `Cache-Control: no-store` (it holds a customer's details and changes when a payment is recorded). The invoice is drawn as it is now, so the status, the payments and the balance are current.
- **Same invoice, same file.** The file records the issue date (midnight in Colombo) as its creation and modification date, the business (not the library) as its producer, and an identifier worked out from its own content. Downloading an invoice again, even weeks later, gives identical bytes; a payment or a void changes what it shows, and so the file.
- **Layout and branding** follow the design's Hale Invoice: the owner's logo (the supplied file, embedded), Cormorant Garamond for the headings, Jost for the text and IBM Plex Mono for the numbers, all embedded (SIL Open Font License 1.1, licences kept in `backend/src/main/resources/invoice/fonts/`). One template, `invoice/invoice.html`, only places a prepared document and holds no rule, so it can be restyled without touching billing code. Its rows and columns are tables, because the PDF library draws CSS 2.1 (no flexbox or grid); the sizes are the design's.
- **What it prints.** The business block (name, address lines, phone, email, registration number); Billed to (name, phone, email, address; a delivery order whose customer has no address prints the delivery address); the invoice number, issue date, reference ("Order reference" or "Booking reference") and document ("Product order", "Consultation" or "Treatment"); the status pill (Unpaid and Partially paid gold, Paid green, Void clay, as the dashboard's chips); the lines; Subtotal; Discount (only when there is one, "− Rs. 750"); Delivery (a row of its own, taken out of the lines, only when the last line is the order's delivery fee); Total; one row per payment ("Amount paid — 08 Nov, cash", with "(reference)" when there is one); and "Balance due". The payment method is the order's preference ("Cash" or "Bank transfer") and "Cash or bank transfer" for an appointment. The bank block (bank, account name and number, "Reference: HC-0007") is printed only on a live invoice for a bank transfer or an appointment, and only when the whole account is configured. The terms are printed when configured. The footer on every page has the thank-you, "name · address · phone" and "Page n of m".
- **Amounts** are "Rs. 2,000", with cents only when there are some ("Rs. 1,750.50") and thousands grouped. They are the invoice's own figures (R7): the subtotal is the invoice's own, less the delivery fee when that is shown as a row of its own.
- **A void invoice** shows "Voided 04 Nov 2026" (the date in Colombo), "Reason for void" where the bank block would be, "Not collectable — voided" as the balance, an "Amount paid" row for each payment it keeps (or "Amount paid  Rs. 0" when it has none), and the design's VOID mark behind the content on every page (clay at 12%, turned 22 degrees, 112.5 pt).
- **Business settings** are `hale.business.*` (`BUSINESS_NAME`, `BUSINESS_ADDRESS`, `BUSINESS_PHONE`, `BUSINESS_EMAIL`, `BUSINESS_REGISTRATION_NUMBER`, `INVOICE_TERMS`, documented in `.env.example`). The name and the phone default to the owner's real ones; the address (several lines separated by `|`), the email, the registration number and the terms are blank until the owner confirms them, and **a blank is simply not printed**: the invoice never shows a placeholder, "null" or half a bank account. The design's placeholder address, email, bank and terms are not used.
- **Text from people is text.** Names and descriptions with markup or quotes print as typed; control characters are dropped. A name in Sinhala or Tamil is not in the embedded fonts and prints as empty boxes until a font with those letters is chosen (an open item).

## 13. Customers (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/customers?q=&page=` | List by name, phone, or email |
| `GET /admin/customers/{id}` | Detail with linked orders, appointments, and eligibility |

Decided 2026-11-19 (phase 6, pull request 6, the customers API). Owner only (a guest gets `401`, a customer `403`). **Read-only**: customers are made by orders, bookings and registration, so there is no way to create, change or delete one here.

- **The list.** `GET /admin/customers?q=&page=&size=` is the usual page `{ "items", "page", "size", "totalItems", "totalPages" }`, sorted by name ignoring case and, for the same name, by id. `size` is 1 to 100 (20 when left out) and `page` is 0 or more; anything else is `400`. `q` is part of the **name or the email** (any case) or, when it looks like a phone number, part of the **phone**: only digits count (spaces, dashes, dots, brackets and a leading `+` are dropped, and a leading `0` is the local form of `94`), at least three of them, so `0712345678`, `071 234 5678`, `+94 71 234 5678` and `71234` all find `94712345678`. `%` and `_` match themselves. A blank or missing `q` is no search, and the text is trimmed.
- **A row** is `{ "id", "fullName", "phone", "email", "hasAccount", "orderCount", "bookingCount", "eligibility": { "eligible", "reason" } }`, and nothing else. `phone` is as stored (`94771234567`); `email` is left out when the customer gave none; `hasAccount` is whether the person registered (a guest is `false`), and nothing about the account itself is shown. The two counts are **every** order and **every** booking of that customer, of any status or type. `eligibility` is rule R1 (may they request a treatment), decided by the same function as `GET /admin/customers/{id}/eligibility` and the customer's own page, so they cannot disagree; `reason` is `NO_CONSULTATION`, `NOT_SUITABLE`, `FOLLOW_UP_NEEDED` or `REVOKED`, and is left out when `eligible` is true.
- **One customer.** `GET /admin/customers/{id}` answers

```json
{
  "id": 31, "fullName": "Nethmi Perera", "phone": "94771234567", "email": "nethmi@example.com", "address": "42/3 Test Avenue, Nugegoda",
  "hasAccount": true, "createdAt": "2026-10-28T04:10:00Z",
  "eligibility": { "customerId": 31, "eligible": true, "decidingRecord": { "…": "the consultation record that decided it, with the owner's notes" } },
  "orderCount": 6, "bookingCount": 3,
  "orders": [ { "id": 55, "orderNo": "ORD-000055", "status": "COMPLETED", "total": "13950.00", "createdAt": "2026-11-08T04:00:00Z" } ],
  "appointments": [ { "id": 17, "refNo": "BKG-000017", "type": "TREATMENT", "status": "REQUESTED", "serviceName": "Hydra Facial",
                      "requestedStart": "2026-11-14T05:00:00Z", "createdAt": "2026-11-08T04:10:00Z" } ]
}
```

  `email` and `address` are left out when there are none; `serviceName` when an appointment has no service (a consultation may have none), and `confirmedStart` until it is confirmed. `eligibility` is exactly the answer of the eligibility endpoint. `orders` and `appointments` are the customer's own, **newest first, at most the newest fifty of each**, and `orderCount` and `bookingCount` say how many there are in all (a customer of many years must not make a huge page). The `id` of an order or appointment is what the owner's order and appointment pages open. An unknown id is `404` and an id that is not a number `400`. No password, user id, or invoice is shown: invoices are found in the invoice list by the customer's name.
- **A fixed number of queries.** The list costs a page, its total, one query for all the page's counts and one for all its consultation records; one customer costs the customer, their records, and a page and a total for each of orders and bookings. Tests check that neither grows with the number of customers, orders, bookings or records.

## 14. Dashboard summary (Owner)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/summary` | Counts for the dashboard overview tiles (A17) |

```json
{
  "appointmentsAwaitingConfirmation": 4,
  "ordersAwaitingConfirmation": 2,
  "lowStockMaterials": 4,
  "unpaidInvoices": { "count": 3, "amountOutstanding": "24400.00" },
  "todaysConfirmedAppointments": 2
}
```

Counts only, computed over existing tables. The page lists the details with `GET /admin/calendar` (today), `GET /admin/materials/low-stock` and the existing order, appointment and invoice lists. No profit or cost-of-goods figure appears here (R6). Built last, in phase 6.

Decided 2026-11-19 (phase 6, pull request 8, the overview). Owner only (a guest gets `401`, a customer `403`). Read-only: nothing can be changed through it.

- **What each figure is.** Every one is counted by the database from the tables themselves, so it is always what the lists show.
  - `appointmentsAwaitingConfirmation`: appointments in status `REQUESTED`.
  - `ordersAwaitingConfirmation`: orders in status `PLACED`.
  - `lowStockMaterials`: the number of materials in `GET /admin/materials/low-stock` (switched on and at or below their minimum; one exactly at the minimum counts).
  - `unpaidInvoices`: the live invoices that still owe something (`UNPAID` or `PARTIALLY_PAID`; never `PAID` or `VOID`). `count` is how many, and `amountOutstanding` is what they owe in all, each invoice's total less its payments, as money with two decimals (`"0.00"` when nothing is owed). An invoice with many payments or lines is counted once.
  - `todaysConfirmedAppointments`: `CONFIRMED` appointments that overlap **today in Colombo** (midnight to midnight), the same rule as the calendar, so it is the number of entries `GET /admin/calendar` gives for today. One that runs past midnight is today's and tomorrow's; a request, or one already completed, is not counted.
- **Counts and one amount, nothing more**: no profit, cost or sales figure (R6), and no list. The page reads the details from the endpoints that already exist: the calendar for today, the low-stock list, and the order, appointment and invoice lists.
- **Five small queries**, however much the shop holds; a test checks the number does not grow.

## 14b. Overview figures (Owner)

Decided 2026-11-23 (the owner asked for her revenue and for everything that needs her, on the Overview). Five read-only endpoints under `/api/v1/admin/overview`, owner only (a guest gets `401`, a customer `403`), nothing can be changed through them. Every figure is a count or a total worked out by the database from the tables themselves, in a fixed number of queries; money is a string with two decimals. No profit, margin, cost-of-goods or usage figure exists in any of them (R5, R6); sales are the totals stored on the invoices (R7).

| Method and path | Purpose |
| --- | --- |
| `GET /admin/overview/attention` | What needs the owner now: eight groups, each `{ count, items }` with the first five, the longest waiting first |
| `GET /admin/overview/sales?year=` | Invoiced sales by month for a year (this one when left out), split products and treatments, with what was received; and this month and last month |
| `GET /admin/overview/best-sellers?month=YYYY-MM&size=` | The lines that sold best in a month (5 by default, 1 to 10) |
| `GET /admin/overview/activity?weeks=` | Orders placed and appointments held per week, 8 weeks by default (1 to 26), the current week last |
| `GET /admin/overview/order-status` | Orders counted by status |

- **Attention** (`appointmentRequests`, `ordersToConfirm`, `appointmentsToComplete`, `ordersInProgress`, `unpaidInvoices`, `notInvoiced`, `lowMaterials`, `outOfStockProducts`). Requests are `REQUESTED` appointments (waiting since they were sent); new orders are `PLACED` ones; appointments to complete are `CONFIRMED` ones whose end has passed (so a consultation's outcome is never forgotten, R1); orders in progress are `READY` or `DISPATCHED` (since they reached that step); `unpaidInvoices` is `{ count, amountOutstanding, items }` of the live invoices that still owe something, oldest issue date first, each with its `balance` (the same count and amount as the summary, R4); `notInvoiced` is completed orders and completed appointments that have no live (not void) invoice, so the sales figures are never quietly incomplete; `lowMaterials` is the low-stock list; `outOfStockProducts` is products on the shop (`active`) that are out of stock. A group's `count` is how many there are in all, `items` is cut at five.
- **Sales.** A sale is a live (not `VOID`) invoice, counted in the month of its issue date: `products` are invoices raised from an order, `treatments` invoices raised from an appointment (a consultation or a treatment), `total` their sum. An invoice is a sale and not a payment (R4), so `received` is separate: the payments the owner recorded, by the day they were made, on live invoices. `thisMonth` and `lastMonth` are always the current and previous months in Colombo, whatever `year` is.
- **Best sellers.** The lines of live invoices issued in the month, added up by the name copied onto the line (R7), biggest amount first; `kind` is `PRODUCT` or `TREATMENT`. An order's delivery fee is a line of its own on the invoice and is left out.
- **Activity.** Weeks run Monday to Sunday in Colombo. `orders` are placed orders that were not cancelled, `appointments` are `CONFIRMED` or `COMPLETED` ones by the time they were confirmed for. Weeks with none are there with zeros.
- **Order status.** Every order still open (`PLACED`, `CONFIRMED`, `READY`, `DISPATCHED`) whatever its age, and the finished ones (`COMPLETED`, `CANCELLED`) only for the last 30 days (`finishedDays`).
- A year outside 2000 to 2100, a month that is not `YYYY-MM`, a `size` outside 1 to 10 and `weeks` outside 1 to 26 are `400`, never guessed.

## 15. Operations

| Path | Purpose |
| --- | --- |
| `GET /actuator/health` | Health check (open); other actuator endpoints stay closed. When the database is unreachable it answers `503` with status `DOWN` within about 2 seconds (`spring.datasource.hikari.connection-timeout`) |
| `GET /v3/api-docs` | OpenAPI JSON (development and staging). Only when `OPENAPI_ENABLED=true`; otherwise `404`. Open to anyone when on |
| `GET /swagger-ui.html` | The Swagger page that reads it (same switch) |

Decided 2026-11-19 (phase 7, pull request 4). springdoc-openapi 3.2.0 writes the description from the controllers and DTOs, so it cannot drift from the code. It describes only `/api/v1/**` (60 paths, 72 operations, grouped by controller), and says what code alone cannot: the title and a description of who may call what and how the login cookie and the `X-XSRF-TOKEN` header work; a `cookieAuth` scheme (an API key in the `hale_session` cookie) that **every `/admin/**`, `/me/**`, treatment request and `GET /auth/me` operation requires**; and that **money is a string** with two decimals (`"2000.00"`), as the API really sends it. It never mentions profit (R6). It is off unless `OPENAPI_ENABLED=true`: `make setup` turns it on in a developer's `.env`, and a deployed site leaves it unset. Known limit: springdoc cannot see that a controller answers `201` or `409`, so it lists the default `200`; this document is the authority for status codes and error codes.

## 16. Rule to endpoint map

| Rule | Endpoint(s) | Test to write first |
| --- | --- | --- |
| R1 | `POST /appointments/treatment`, `GET /me/eligibility` | Rejected with no consultation, `NOT_SUITABLE`, `FOLLOW_UP`, revoked; accepted with `SUITABLE` |
| R2 | `POST /appointments/*` | A customer cannot create a `CONFIRMED` appointment |
| R3 | `POST /admin/appointments/{id}/confirm`, `/reschedule` | Overlap fails, adjacent times pass, concurrent confirms cannot both succeed |
| R4 | `POST /admin/invoices/{id}/payments` | Partial then full payment; overpayment rejected |
| R5 | `GET /admin/reports/purchases*` | Totals equal the sum of purchases by month and material; no usage data |
| R6 | All report and dashboard endpoints, `GET /admin/overview/*` | No endpoint returns profit; the overview's sales are invoiced totals, never margin or net |
| R7 | `POST /orders`, `POST /admin/invoices`, `GET /admin/overview/sales`, `/best-sellers` | Tampered client total ignored; later price change does not alter existing orders or invoices, nor the sales already counted |

## 17. Security matrix

| Endpoint group | Public | Customer | Owner |
| --- | --- | --- | --- |
| `/auth/*` | yes | yes | yes |
| Catalogue reads, `GET /business`, `POST /orders`, `POST /appointments/consultation` | yes | yes | yes |
| `POST /appointments/treatment`, `/me/**` | no | yes (own data only) | no |
| `/admin/**` | no | no | yes |

Tests to write: a customer calling `/admin/**` gets `403`; no login gets `401`; a customer cannot read another customer's order; guest lookup with only one of reference or phone gets `404`; CORS rejects another origin; rate limit returns `429`.
