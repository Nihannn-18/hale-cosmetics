import type { Purchase, RawMaterial, StockMovement, Supplier } from "@/lib/inventory";
import type { PurchaseReport, ReportLine } from "@/lib/report";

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

export function aPurchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: 21,
    materialId: 3,
    material: "Alpha arbutin powder",
    unit: "g",
    supplier: { id: 4, name: "Colombo Botanicals" },
    purchaseDate: "2026-12-02",
    quantity: "500.000",
    unitCost: "42.0000",
    totalCost: "21000.00",
    createdAt: "2026-12-02T05:50:00Z",
    ...overrides,
  };
}

export function aSupplier(overrides: Partial<Supplier> = {}): Supplier {
  return { id: 4, name: "Colombo Botanicals", phone: "0112345678", ...overrides };
}

export function aReportLine(overrides: Partial<ReportLine> = {}): ReportLine {
  return {
    materialId: 3,
    material: "Alpha arbutin powder",
    unit: "g",
    quantity: "1250.000",
    totalCost: "52500.00",
    previousTotalCost: "42000.00",
    change: "10500.00",
    ...overrides,
  };
}

// November 2026 against October, with a rise, no change, and a fall: the design's table.
export function aReport(overrides: Partial<PurchaseReport> = {}): PurchaseReport {
  return {
    title: "Raw material purchase expenditure",
    month: "2026-11",
    previousMonth: "2026-10",
    lines: [
      aReportLine(),
      aReportLine({ materialId: 4, material: "Amber dropper bottles", unit: "units", quantity: "500.000", totalCost: "32500.00", previousTotalCost: "32500.00", change: "0.00" }),
      aReportLine({ materialId: 5, material: "Shea butter, raw", unit: "kg", quantity: "12.000", totalCost: "28800.00", previousTotalCost: "36000.00", change: "-7200.00" }),
    ],
    total: "113800.00",
    previousTotal: "110500.00",
    change: "3300.00",
    ...overrides,
  };
}
