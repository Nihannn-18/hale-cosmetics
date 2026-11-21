-- Billing: invoices, their lines, the payments recorded against them, and the sequence the invoice numbers come from (HC-0001,
-- HC-0002 ...). See docs/03-database-design.md, section 4.6. The rules the code also enforces are written here too, so they hold
-- even if the code is wrong: an invoice is for exactly one order or appointment (rule R7: its lines copy the prices), its total is
-- exactly the subtotal less the discount, only a void invoice has a reason, and a payment is always of something (rule R4).

-- One number each, never taken back: the database hands them out once, even when two invoices are made at the same moment, so
-- numbers are unique and never reused (a void invoice keeps its number).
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
  -- Stored, but always worked out again from the payments in the same transaction that records one (rule R4).
  status VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
  voided_reason VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_invoice_no_format CHECK (invoice_no ~ '^HC-[0-9]{4,}$'),
  CONSTRAINT ck_invoice_status CHECK (status IN ('UNPAID','PARTIALLY_PAID','PAID','VOID')),
  CONSTRAINT ck_invoice_one_source CHECK (num_nonnulls(order_id, appointment_id) = 1),
  -- More than nothing: a payment is always of something and never more than the total, so a total of 0 could never be paid.
  CONSTRAINT ck_invoice_total CHECK (total = subtotal - discount AND total > 0),
  -- A void invoice says why, and only a void invoice does.
  CONSTRAINT ck_invoice_void_reason CHECK ((status = 'VOID') = (voided_reason IS NOT NULL AND btrim(voided_reason) <> ''))
);
CREATE INDEX ix_invoices_customer ON invoices (customer_id);
CREATE INDEX ix_invoices_status ON invoices (status);
CREATE INDEX ix_invoices_issue_date ON invoices (issue_date DESC, id DESC);
-- One live invoice for an order or an appointment; a void invoice frees the link, so a replacement can be issued.
CREATE UNIQUE INDEX ux_invoices_order ON invoices (order_id) WHERE order_id IS NOT NULL AND status <> 'VOID';
CREATE UNIQUE INDEX ux_invoices_appt ON invoices (appointment_id) WHERE appointment_id IS NOT NULL AND status <> 'VOID';

CREATE TABLE invoice_lines (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description VARCHAR(250) NOT NULL,                -- copied when the invoice is made (rule R7)
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_invoice_line_description CHECK (btrim(description) <> ''),
  CONSTRAINT ck_invoice_line_total CHECK (line_total = unit_price * quantity)
);
CREATE INDEX ix_invoice_lines_invoice ON invoice_lines (invoice_id);

-- A payment is recorded against an invoice and never removed: an invoice with payments cannot be deleted (no ON DELETE CASCADE).
CREATE TABLE payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES invoices(id),
  method VARCHAR(20) NOT NULL CHECK (method IN ('CASH','BANK_TRANSFER')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  paid_on DATE NOT NULL,
  reference VARCHAR(100),                           -- the bank transfer's reference
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_payments_invoice ON payments (invoice_id);
