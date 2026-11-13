-- Orders: the order itself, its lines, and the sequence the order numbers come from (ORD-000001, ORD-000002 ...).
-- See docs/03-database-design.md, section 4.3.
--
-- The database protects the rules the code also enforces, so a bug can never save an order whose totals do not add up:
--   * total = subtotal + delivery_fee, and a line's total = unit price x quantity
--   * a delivery order has an address
--   * status, fulfilment type and payment preference can only be one of the allowed words
-- order_items copy the product's name and price at the moment of ordering (rule R7), so a later price change or
-- rename never alters an order that was already placed. product_id is kept only to link back to the catalogue.

CREATE SEQUENCE order_no_seq START 1;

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
