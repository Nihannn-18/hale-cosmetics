-- The date each step of an order's lifecycle was reached, for the stepper in the owner's order screen.
-- An order passes through each status at most once (PLACED, CONFIRMED, then READY or DISPATCHED, then COMPLETED, or
-- CANCELLED), so one nullable column per status says everything: the date is empty until the status is reached.
-- PLACED needs no column, it is created_at. Orders that already exist are all still PLACED, so nothing is filled in.
-- See docs/03-database-design.md, section 4.3.

ALTER TABLE orders
  ADD COLUMN confirmed_at TIMESTAMPTZ,
  ADD COLUMN ready_at TIMESTAMPTZ,
  ADD COLUMN dispatched_at TIMESTAMPTZ,
  ADD COLUMN completed_at TIMESTAMPTZ,
  ADD COLUMN cancelled_at TIMESTAMPTZ;
