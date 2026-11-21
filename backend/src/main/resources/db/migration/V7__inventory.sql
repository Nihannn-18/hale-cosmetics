-- Inventory: the suppliers Hale buys from, the raw materials, what was bought, and every change to a material's stock.
-- See docs/03-database-design.md, section 4.5.
--
-- Rule R5, purchases are not consumption: there is deliberately no table or column for using a material in a batch. Stock
-- goes up when something is bought and moves by hand with a reason (a manual adjustment). Nothing here records cost of
-- goods, and nothing records profit (rule R6).
--
-- The database protects what the code also enforces: stock can never be negative, a purchase has a quantity, and every
-- adjustment has a reason. raw_materials.current_stock always equals the sum of that material's stock_movements; the service
-- writes the movement and the new stock in one transaction.

CREATE TABLE suppliers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Two suppliers with the same name, in any case, would only confuse the owner's pick list.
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

-- What was bought. The owner types the total from the supplier's invoice (decided in phase 5), so total_cost is stored as typed
-- and unit_cost is worked out from it (total / quantity, four decimals) for the materials list. The monthly report adds up
-- total_cost.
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

-- Every change to a material's stock, forever: rows are never updated or deleted, and a correction is a new adjustment.
-- A purchase's movement points at the purchase (reference_id) and only ever adds; an adjustment points at nothing and always
-- says why.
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
