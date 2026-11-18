-- Booking: the people and rooms an appointment can use, the appointments themselves, the owner's consultation records, and
-- the sequence the reference numbers come from (BKG-000001, BKG-000002 ...). See docs/03-database-design.md, section 4.4.
--
-- The database protects the rules the code also enforces, so a bug can never save:
--   * an appointment in a status the lifecycle does not have, or a treatment with no service
--   * a confirmed or completed appointment with no time or no resource
--   * rule R3: two CONFIRMED appointments that overlap on the same resource. The service checks first, so the owner gets a
--     friendly "that time is taken", and this constraint is the backstop when two requests race each other.
-- A request is not a booking (rule R2): a new appointment is REQUESTED, with no confirmed time and no resource, and only the
-- owner's Confirm gives it both.

-- btree_gist lets one exclusion constraint compare a resource id with "=" and a time range with "overlaps".
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE SEQUENCE appointment_ref_seq START 1;

-- Who or what an appointment uses. For v1 there is one staff member and one room, as the owner said; an appointment holds
-- one resource, chosen when the owner confirms it.
CREATE TABLE resources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(10) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_resource_type CHECK (type IN ('STAFF','ROOM'))
);

INSERT INTO resources (name, type) VALUES
  ('Owner / therapist', 'STAFF'),
  ('Treatment room', 'ROOM');

CREATE TABLE appointments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ref_no VARCHAR(20) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  type VARCHAR(15) NOT NULL,
  service_id BIGINT REFERENCES services(id),        -- required for a treatment, optional for a consultation
  requested_start TIMESTAMPTZ NOT NULL,             -- only what the customer would like: nothing is booked yet
  confirmed_start TIMESTAMPTZ,
  confirmed_end TIMESTAMPTZ,
  resource_id BIGINT REFERENCES resources(id),
  status VARCHAR(15) NOT NULL DEFAULT 'REQUESTED',
  notes VARCHAR(1000),                              -- the customer's concern notes
  decision_reason VARCHAR(500),                     -- the owner's reason for a rejection or a cancellation
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_appt_type CHECK (type IN ('CONSULTATION','TREATMENT')),
  CONSTRAINT ck_appt_status CHECK (status IN ('REQUESTED','CONFIRMED','COMPLETED','REJECTED','CANCELLED')),
  CONSTRAINT ck_appt_treatment_service CHECK (type <> 'TREATMENT' OR service_id IS NOT NULL),
  CONSTRAINT ck_appt_confirmed_fields CHECK (
    status NOT IN ('CONFIRMED','COMPLETED')
    OR (confirmed_start IS NOT NULL AND confirmed_end IS NOT NULL AND resource_id IS NOT NULL)),
  CONSTRAINT ck_appt_time_order CHECK (confirmed_end IS NULL OR confirmed_end > confirmed_start)
);
CREATE INDEX ix_appt_customer ON appointments (customer_id);
CREATE INDEX ix_appt_status ON appointments (status);
CREATE INDEX ix_appt_confirmed_start ON appointments (confirmed_start);

-- Rule R3 at the database: no two CONFIRMED appointments overlap on one resource. A range [start, end) does not include
-- its end, so an appointment that ends at 11:00 and one that starts at 11:00 do not clash. Only CONFIRMED ones count, so a
-- request, a rejection, a cancellation and a finished appointment never block a time.
ALTER TABLE appointments ADD CONSTRAINT ex_appt_no_overlap
  EXCLUDE USING gist (
    resource_id WITH =,
    tstzrange(confirmed_start, confirmed_end) WITH &&
  ) WHERE (status = 'CONFIRMED');

-- What the owner decided after a consultation (rule R1). The most recent record that has not been revoked says whether the
-- customer may request treatments. The notes are the owner's alone and are never sent to a customer.
CREATE TABLE consultation_records (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  appointment_id BIGINT NOT NULL UNIQUE REFERENCES appointments(id),
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  outcome VARCHAR(15) NOT NULL,
  notes TEXT,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_consult_outcome CHECK (outcome IN ('SUITABLE','NOT_SUITABLE','FOLLOW_UP'))
);
CREATE INDEX ix_consult_customer ON consultation_records (customer_id);
