# Hale Cosmetics: Database Design

PostgreSQL 17. Schema changes only through Flyway migrations in `backend/src/main/resources/db/migration` (`V<n>__<description>.sql`). Hibernate runs with `ddl-auto=validate` and never creates or alters tables. The SQL below is the target design to turn into migrations; adjust names in code and here together.

## 1. Conventions

- 17 tables in five groups: people, catalogue, orders, booking, inventory, billing.
- Every table has `id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` (set `updated_at` in the application).
- Money: `NUMERIC(12,2)`, LKR. Quantities of raw materials: `NUMERIC(12,3)`.
- Times: `TIMESTAMPTZ` stored in UTC; displayed in Asia/Colombo.
- Enum-like columns use `VARCHAR` with `CHECK` constraints that match the Java enums (easier to migrate than PostgreSQL enum types).
- Phone and email are normalised before saving (phone: digits with country code 94; email: trimmed, lower-case).
- Foreign keys everywhere; index every foreign key and the common filter columns.
- Order items and invoice lines copy product or service name and unit price at creation (rule R7), so later price changes never alter history.

## 2. Entity relationship overview

```
users 1──0..1 customers 1──* orders 1──* order_items *──1 products *──1 product_categories
                 │                │
                 │                └──0..1 invoices 1──* invoice_lines
                 │                                  1──* payments
                 ├──* appointments *──0..1 services
                 │        │  *──1 resources
                 │        └──0..1 invoices
                 └──* consultation_records *──1 appointments

suppliers 1──* raw_materials 1──* raw_material_purchases
                          └──1──* stock_movements
```

An invoice links to exactly one of an order or an appointment.

## 3. Sequences

```sql
CREATE SEQUENCE order_no_seq START 1;
CREATE SEQUENCE appointment_ref_seq START 1;
CREATE SEQUENCE invoice_no_seq START 1;
```

Reference formats (decided 2026-11-09): orders `ORD-000001`, appointments `BKG-000001`, invoices `HC-0001`. The sample numbers in the design mock-ups are placeholders. Numbers are never reused, including for void invoices.

## 4. Table definitions

### 4.1 People

```sql
CREATE TABLE users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('OWNER','CUSTOMER')),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));

CREATE TABLE customers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT UNIQUE REFERENCES users(id),       -- null for guests
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  address VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_customers_phone ON customers (phone);
CREATE INDEX ix_customers_email ON customers (lower(email));
```

Guests get a `customers` row with `user_id` null, so orders and bookings always link to a customer. Registering links to an existing guest row only when both the normalised email and phone match (decided, see decisions file). The owner is a `users` row with no `customers` row.

### 4.2 Catalogue

```sql
CREATE TABLE product_categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id BIGINT NOT NULL REFERENCES product_categories(id),
  name VARCHAR(150) NOT NULL,
  description TEXT,
  how_to_use TEXT,
  size_label VARCHAR(50),                           -- e.g. '15 ml'
  packaging_type VARCHAR(20) NOT NULL DEFAULT 'JAR' -- drives the product plate render
    CHECK (packaging_type IN ('DROPPER','JAR','TUBE','SOAP','OIL_BOTTLE')),
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  image_url VARCHAR(500),                           -- optional; plate is shown if null
  image_alt VARCHAR(200),
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_products_category ON products (category_id);
CREATE INDEX ix_products_active ON products (active);

CREATE TABLE services (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
  kind VARCHAR(15) NOT NULL DEFAULT 'TREATMENT' CHECK (kind IN ('TREATMENT','CONSULTATION')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

`packaging_type` and `size_label` are small additions to the original column list, needed by the product plate image system (see design file). Products are never hard-deleted; set `active = false`. `products.how_to_use` and `services.kind` were added in phase 2: the product page shows usage text, and a consultation has a priced row that invoices can copy (rule R7).

### 4.3 Orders

```sql
CREATE TABLE orders (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_no VARCHAR(20) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  fulfilment_type VARCHAR(20) NOT NULL CHECK (fulfilment_type IN ('DELIVERY','COLLECTION')),
  delivery_address VARCHAR(500),
  payment_preference VARCHAR(20) NOT NULL CHECK (payment_preference IN ('CASH','BANK_TRANSFER')),
  status VARCHAR(20) NOT NULL DEFAULT 'PLACED'
    CHECK (status IN ('PLACED','CONFIRMED','READY','DISPATCHED','COMPLETED','CANCELLED')),
  subtotal NUMERIC(12,2) NOT NULL,
  delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL,
  notes VARCHAR(1000),
  confirmed_at TIMESTAMPTZ,                         -- V5: when each step was reached, empty until it is
  ready_at TIMESTAMPTZ,
  dispatched_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_orders_delivery_address
    CHECK (fulfilment_type <> 'DELIVERY' OR delivery_address IS NOT NULL),
  CONSTRAINT ck_orders_total CHECK (total = subtotal + delivery_fee)
);
CREATE INDEX ix_orders_customer ON orders (customer_id);
CREATE INDEX ix_orders_status ON orders (status);
CREATE INDEX ix_orders_created ON orders (created_at DESC);

CREATE TABLE order_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  product_name VARCHAR(150) NOT NULL,               -- copied at order time
  unit_price NUMERIC(12,2) NOT NULL,                -- copied at order time
  quantity INT NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_order_items_total CHECK (line_total = unit_price * quantity)
);
CREATE INDEX ix_order_items_order ON order_items (order_id);
```

`delivery_fee` and `subtotal` are additions so the flat delivery fee stays visible on invoices. `READY` applies to collection orders and `DISPATCHED` to delivery orders; the service layer enforces which one is legal. The five `*_at` columns (migration `V5__order_status_dates.sql`, decided 2026-11-13) hold the date of each step for the owner's stepper. An order passes through each status at most once, so one nullable column per status is enough; `PLACED` is `created_at`.

### 4.4 Booking

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE resources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('STAFF','ROOM')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE appointments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ref_no VARCHAR(20) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  type VARCHAR(15) NOT NULL CHECK (type IN ('CONSULTATION','TREATMENT')),
  service_id BIGINT REFERENCES services(id),        -- required for TREATMENT, optional for CONSULTATION
  requested_start TIMESTAMPTZ NOT NULL,
  confirmed_start TIMESTAMPTZ,
  confirmed_end TIMESTAMPTZ,
  resource_id BIGINT REFERENCES resources(id),
  status VARCHAR(15) NOT NULL DEFAULT 'REQUESTED'
    CHECK (status IN ('REQUESTED','CONFIRMED','COMPLETED','REJECTED','CANCELLED')),
  notes VARCHAR(1000),                              -- customer's concern notes
  decision_reason VARCHAR(500),                     -- owner's reason for reject/cancel
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_appt_treatment_service CHECK (type <> 'TREATMENT' OR service_id IS NOT NULL),
  CONSTRAINT ck_appt_confirmed_fields CHECK (
    status NOT IN ('CONFIRMED','COMPLETED')
    OR (confirmed_start IS NOT NULL AND confirmed_end IS NOT NULL AND resource_id IS NOT NULL)),
  CONSTRAINT ck_appt_time_order CHECK (confirmed_end IS NULL OR confirmed_end > confirmed_start)
);
CREATE INDEX ix_appt_customer ON appointments (customer_id);
CREATE INDEX ix_appt_status ON appointments (status);
CREATE INDEX ix_appt_confirmed_start ON appointments (confirmed_start);

-- Rule R3 at database level: no two confirmed appointments overlap on one resource
ALTER TABLE appointments ADD CONSTRAINT ex_appt_no_overlap
  EXCLUDE USING gist (
    resource_id WITH =,
    tstzrange(confirmed_start, confirmed_end) WITH &&
  ) WHERE (status = 'CONFIRMED');

CREATE TABLE consultation_records (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id BIGINT NOT NULL UNIQUE REFERENCES appointments(id),
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  outcome VARCHAR(15) NOT NULL CHECK (outcome IN ('SUITABLE','NOT_SUITABLE','FOLLOW_UP')),
  notes TEXT,                                       -- owner only, never returned to customers
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_consult_customer ON consultation_records (customer_id);
```

Eligibility (rule R1): a customer is eligible when their most recent non-revoked row in `consultation_records` has `outcome = 'SUITABLE'`. A later `FOLLOW_UP` or `NOT_SUITABLE` record therefore removes eligibility until a new `SUITABLE` record is made (decided, see decisions file).

In `V6__booking.sql` every check has a name (`ck_resource_type`, `ck_appt_type`, `ck_appt_status`, `ck_appt_treatment_service`, `ck_appt_confirmed_fields`, `ck_appt_time_order`, `ck_consult_outcome`) and the exclusion constraint is `ex_appt_no_overlap`, so a refused write says which rule it broke. The migration also seeds the two resources ("Owner / therapist", staff, and "Treatment room", room) and creates `appointment_ref_seq`. Only `CONFIRMED` appointments hold a time: a request, a rejection, a cancellation and a completed appointment never block one, and an appointment that ends when the next starts does not clash with it.

The exclusion constraint is a safety net. The service still checks overlap first so it can return a friendly `APPOINTMENT_CLASH` error. Staff and a room are separate resources; for v1 each confirmed appointment holds one resource (default: one staff resource and one room, seeded).

### 4.5 Inventory

```sql
CREATE TABLE suppliers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_suppliers_name ON suppliers (lower(name));

CREATE TABLE raw_materials (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  unit VARCHAR(10) NOT NULL,
  supplier_id BIGINT REFERENCES suppliers(id),
  low_stock_threshold NUMERIC(12,3) NOT NULL DEFAULT 0,
  current_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_material_unit CHECK (unit IN ('g','kg','ml','l','units')),
  CONSTRAINT ck_material_threshold CHECK (low_stock_threshold >= 0),
  CONSTRAINT ck_material_stock CHECK (current_stock >= 0)
);
CREATE UNIQUE INDEX ux_materials_name ON raw_materials (lower(name));
CREATE INDEX ix_materials_supplier ON raw_materials (supplier_id);

CREATE TABLE raw_material_purchases (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  material_id BIGINT NOT NULL REFERENCES raw_materials(id),
  supplier_id BIGINT REFERENCES suppliers(id),
  purchase_date DATE NOT NULL,
  quantity NUMERIC(12,3) NOT NULL,
  unit_cost NUMERIC(14,4) NOT NULL,
  total_cost NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_purchase_quantity CHECK (quantity > 0),
  CONSTRAINT ck_purchase_unit_cost CHECK (unit_cost >= 0),
  CONSTRAINT ck_purchase_total CHECK (total_cost >= 0)
);
CREATE INDEX ix_purchases_material ON raw_material_purchases (material_id);
CREATE INDEX ix_purchases_date ON raw_material_purchases (purchase_date);

CREATE TABLE stock_movements (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  material_id BIGINT NOT NULL REFERENCES raw_materials(id),
  type VARCHAR(15) NOT NULL,
  quantity_change NUMERIC(12,3) NOT NULL,
  reference_id BIGINT REFERENCES raw_material_purchases(id),
  reason VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_movement_type CHECK (type IN ('PURCHASE','ADJUSTMENT')),
  CONSTRAINT ck_movement_change CHECK (quantity_change <> 0),
  CONSTRAINT ck_movement_reason CHECK (type <> 'ADJUSTMENT' OR (reason IS NOT NULL AND btrim(reason) <> '')),
  CONSTRAINT ck_movement_purchase CHECK (
    (type = 'PURCHASE' AND reference_id IS NOT NULL AND quantity_change > 0)
    OR (type = 'ADJUSTMENT' AND reference_id IS NULL))
);
CREATE INDEX ix_movements_material ON stock_movements (material_id, created_at DESC);
```

Decided 2026-11-18 (phase 5, pull request 1), the migration above is `V7__inventory.sql`:

- **A purchase keeps the total as typed.** The owner types the total from the supplier's invoice, so `total_cost` is stored as typed and `unit_cost` is worked out from it (total divided by quantity, four decimals) for the materials list. The earlier rule `total_cost = round(quantity * unit_cost, 2)` is gone, because a total such as 100.00 for 3 kg has no unit cost that multiplies back to it. The monthly report adds up `total_cost`.
- **Units** are `g`, `kg`, `ml`, `l` and `units` (the design says units, not pcs), kept by a check constraint.
- **Names are unique** ignoring case, for materials and for suppliers (a unique index on `lower(name)`).
- **Movements are tied down.** A `PURCHASE` movement points at its purchase (`reference_id`, a foreign key) and only adds stock; an `ADJUSTMENT` points at nothing and always has a reason that is not blank. The only two types are `PURCHASE` and `ADJUSTMENT`, so no row can record usage (rule R5).

Invariant: `raw_materials.current_stock` equals the sum of `stock_movements.quantity_change` for that material. Every purchase or adjustment inserts the movement and updates `current_stock` in one transaction, and the integration tests assert the invariant. Opening stock is entered as the first adjustment. Rows are never updated or deleted once written; corrections are new adjustments. There is no usage or consumption table in v1 (rule R5).

### 4.6 Billing

```sql
CREATE SEQUENCE invoice_no_seq START 1;

CREATE TABLE invoices (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_no VARCHAR(20) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  order_id BIGINT REFERENCES orders(id),
  appointment_id BIGINT REFERENCES appointments(id),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  subtotal NUMERIC(12,2) NOT NULL,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total NUMERIC(12,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
  voided_reason VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_invoice_no_format CHECK (invoice_no ~ '^HC-[0-9]{4,}$'),
  CONSTRAINT ck_invoice_status CHECK (status IN ('UNPAID','PARTIALLY_PAID','PAID','VOID')),
  CONSTRAINT ck_invoice_one_source CHECK (num_nonnulls(order_id, appointment_id) = 1),
  CONSTRAINT ck_invoice_total CHECK (total = subtotal - discount AND total > 0),
  CONSTRAINT ck_invoice_void_reason CHECK ((status = 'VOID') = (voided_reason IS NOT NULL AND btrim(voided_reason) <> ''))
);
CREATE INDEX ix_invoices_customer ON invoices (customer_id);
CREATE INDEX ix_invoices_status ON invoices (status);
CREATE INDEX ix_invoices_issue_date ON invoices (issue_date DESC, id DESC);
CREATE UNIQUE INDEX ux_invoices_order ON invoices (order_id) WHERE order_id IS NOT NULL AND status <> 'VOID';
CREATE UNIQUE INDEX ux_invoices_appt ON invoices (appointment_id) WHERE appointment_id IS NOT NULL AND status <> 'VOID';

CREATE TABLE invoice_lines (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description VARCHAR(250) NOT NULL,              
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_invoice_line_description CHECK (btrim(description) <> ''),
  CONSTRAINT ck_invoice_line_total CHECK (line_total = unit_price * quantity)
);
CREATE INDEX ix_invoice_lines_invoice ON invoice_lines (invoice_id);

CREATE TABLE payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES invoices(id),
  method VARCHAR(20) NOT NULL CHECK (method IN ('CASH','BANK_TRANSFER')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  paid_on DATE NOT NULL,
  reference VARCHAR(100),                         
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_payments_invoice ON payments (invoice_id);
```

Decided 2026-11-19 (phase 6, pull request 1), the migration above is `V8__billing.sql`. It differs from the first draft in these ways, each also enforced by the database:

- **A total is more than nothing** (`total > 0`, the draft said `>= 0`): a payment is always of something and never more than the total, so an invoice for 0 could never be paid and would sit Unpaid for ever. The service refuses to make one (`NOTHING_TO_INVOICE`).
- **The invoice number has a shape** (`HC-` and at least four digits), so a number from a mock-up such as `INV-2026-0184` can never be stored.
- **Only a void invoice has a reason, and every void invoice has one** that is not blank.
- **A line has a description that is not blank and a price that is not negative**, besides the quantity and the exact line total.
- **An invoice with payments cannot be deleted**: the payments' foreign key has no `ON DELETE CASCADE`, so the database refuses. (Invoices are never deleted anyway: a wrong one is voided.)
- Two indexes the draft did not list: `ix_invoices_issue_date` (the history is newest first) and `ix_invoice_lines_invoice`.

`invoice_no_seq` is created by the same migration. It starts at 1 and hands out each number once; a number lost to a refused save is never given again, so numbers are unique and never reused but may have gaps.

The partial unique indexes allow one live invoice per order or appointment; voiding an invoice lets the owner issue a replacement. Invoice status is stored but always recomputed from payments in the same transaction: `UNPAID` when paid is 0, `PARTIALLY_PAID` when 0 < paid < total, `PAID` when paid = total. A payment that would exceed the total is rejected (`OVERPAYMENT`). Void invoices accept no payments and are never deleted.

## 5. Seed data (migration `V3__seed_catalogue.sql`; the `resources` rows go in the booking migration)

- `resources`: one `STAFF` ("Owner / therapist") and one `ROOM` ("Treatment room").
- `product_categories`: Serums, Sun care, Whitening, Blemish care, Soaps, Hair, Body.
- `products`, `services`: the catalogue in the specification file (prices to confirm), with the design's wording. The services include a Consultation row with kind `CONSULTATION`.
- The owner user is **not** seeded in SQL. It is created at startup from environment variables so no password lives in Git.

## 6. Reports

Monthly purchase report (rule R5, titled "Raw material purchase expenditure", no profit figure):

```sql
SELECT date_trunc('month', p.purchase_date)::date AS month,
       m.id AS material_id, m.name AS material, m.unit,
       SUM(p.quantity)   AS quantity,
       SUM(p.total_cost) AS total_cost
FROM raw_material_purchases p
JOIN raw_materials m ON m.id = p.material_id
WHERE p.purchase_date >= :from AND p.purchase_date < :to
GROUP BY 1, m.id, m.name, m.unit
ORDER BY 1, m.name;
```

Month-to-month comparison runs this over a range and the service computes per-month totals and the change versus the previous month.

Low-stock list: `SELECT * FROM raw_materials WHERE active AND current_stock <= low_stock_threshold`.

Dashboard summary (A17): plain count queries over `appointments`, `orders`, `raw_materials` and `invoices`, plus a sum of unpaid balances. No new tables and no profit figure.

Overview figures (A19, 2026-11-23): read-only aggregate queries, no new tables and no migration. Sales are `SUM(invoices.total)` of live (not `VOID`) invoices by `issue_date` month, split by which of `order_id` and `appointment_id` is set (products and treatments); received is `SUM(payments.amount)` by `paid_on` month on live invoices; best sellers are `SUM(invoice_lines.line_total)` grouped by the copied description (an order's `Delivery` line left out); activity is counts by Colombo week of `orders.created_at` (not cancelled) and `appointments.confirmed_start` (confirmed or completed); the attention lists read `appointments`, `orders`, `invoices`, `raw_materials` and `products` directly, with `NOT EXISTS` for completed work that has no live invoice. No profit, cost or usage figure.

## 7. Integrity checklist (turn each into a test)

1. An invoice cannot have both or neither of `order_id` and `appointment_id`.
2. Two confirmed appointments on one resource cannot overlap (database rejects the second).
3. A `TREATMENT` appointment cannot exist without `service_id`.
4. `current_stock` always equals the sum of stock movements per material.
5. Order and invoice totals equal the sum of their lines (plus fee or minus discount).
6. Payments never exceed the invoice total; invoice status always matches the payments total.
7. Changing a product price does not change existing `order_items` or `invoice_lines`.
8. Numbers from sequences are unique and never reused.

## 8. Migration plan

| Migration | Contents |
| --- | --- |
| `V1__baseline.sql` | Already exists (`SELECT 1;`) |
| `V2__people_and_catalogue.sql` | `users`, `customers`, `product_categories`, `products`, `services` |
| `V3__seed_catalogue.sql` | Categories, products and services (phase 2; prices and durations to confirm with the owner) |
| `V4__orders.sql` | `orders`, `order_items`, `order_no_seq` (phase 3; `OrderSchemaTests` checks every constraint) |
| `V5__order_status_dates.sql` | `orders.confirmed_at`, `ready_at`, `dispatched_at`, `completed_at`, `cancelled_at` (phase 3, the owner's order stepper) |
| `V6__booking.sql` | `btree_gist`, `resources` (with the seed rows), `appointments`, `consultation_records`, `appointment_ref_seq` |
| `V7__inventory.sql` | `suppliers`, `raw_materials`, `raw_material_purchases`, `stock_movements` |
| `V8__billing.sql` | `invoices`, `invoice_lines`, `payments`, `invoice_no_seq` |

Create each migration with the phase that needs it, not all at once. Never edit a migration after it is merged to `development` or `main`; add a new one.
