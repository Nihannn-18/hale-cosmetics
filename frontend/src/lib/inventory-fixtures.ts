import type { RawMaterial, StockMovement, Supplier } from "@/lib/inventory";

// Whole materials, movements and suppliers for tests, with one thing changed at a time (the pattern of
// admin-appointment-fixtures.ts). A default field can hide a missing-field case, so a test of a missing field deletes it.
export function aMaterial(overrides: Partial<RawMaterial> = {}): RawMaterial {
  return {
    id: 3,
    name: "Alpha arbutin powder",
    unit: "g",
    supplier: { id: 4, name: "Colombo Botanicals" },
    lowStockThreshold: "250.000",
    currentStock: "640.000",
    active: true,
    low: false,
    lastPurchase: { purchaseDate: "2026-10-21", unitCost: "42.0000" },
    ...overrides,
  };
}

export function aMovement(overrides: Partial<StockMovement> = {}): StockMovement {
  return {
    id: 9,
    materialId: 3,
    material: "Alpha arbutin powder",
    unit: "g",
    type: "ADJUSTMENT",
    quantityChange: "-50.000",
    reason: "Spillage during filling",
    createdAt: "2026-11-04T05:00:00Z",
    ...overrides,
  };
}

export function aSupplier(overrides: Partial<Supplier> = {}): Supplier {
  return { id: 4, name: "Colombo Botanicals", phone: "0112345678", ...overrides };
}
