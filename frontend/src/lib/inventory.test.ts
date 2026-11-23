import { describe, expect, it } from "vitest";

import {
  formatMovementChange,
  formatMovementWhen,
  formatPurchaseDate,
  formatQuantity,
  formatUnitCost,
  levelPercent,
  lowLine,
  materialChip,
  materialOption,
  movementTone,
  movementWhat,
  parseStockTab,
  plainQuantity,
  STOCK_TABS,
  stockHref,
  UNITS,
  type RawMaterial,
} from "@/lib/inventory";

describe("UNITS", () => {
  it("are the five the API accepts, in the order of the unit select", () => {
    expect([...UNITS]).toEqual(["g", "kg", "ml", "l", "units"]);
  });
});

// The design shows "120 g", "3.2 kg" and "14 l": the API's three decimals ("120.000") without the zeros that mean nothing.
describe("formatQuantity", () => {
  it("drops the zeros after the point and puts the unit after a space", () => {
    expect(formatQuantity("120.000", "g")).toBe("120 g");
    expect(formatQuantity("3.200", "kg")).toBe("3.2 kg");
    expect(formatQuantity("14.000", "l")).toBe("14 l");
    expect(formatQuantity("180.000", "units")).toBe("180 units");
    expect(formatQuantity("0.125", "kg")).toBe("0.125 kg");
    expect(formatQuantity("0.000", "ml")).toBe("0 ml");
  });

  it("groups thousands", () => {
    expect(formatQuantity("1050.500", "g")).toBe("1,050.5 g");
    expect(formatQuantity("1000000.000", "ml")).toBe("1,000,000 ml");
  });

  it("refuses text that is not a quantity, instead of showing something made up", () => {
    for (const bad of ["", "abc", "-1.000", "1.2345", "1,000", " 1", "1e3"]) {
      expect(() => formatQuantity(bad, "g")).toThrow(RangeError);
    }
  });
});

// "Rs. 42 / g" in the design; a bottle or a jar has no "/ unit" because it is bought one at a time.
describe("formatUnitCost", () => {
  it("shows the price per unit of measure", () => {
    expect(formatUnitCost("42.0000", "g")).toBe("Rs. 42 / g");
    expect(formatUnitCost("2400.0000", "kg")).toBe("Rs. 2,400 / kg");
    expect(formatUnitCost("1150.0000", "l")).toBe("Rs. 1,150 / l");
    expect(formatUnitCost("0.5000", "ml")).toBe("Rs. 0.50 / ml");
  });

  it("has no per-unit suffix for things counted in units", () => {
    expect(formatUnitCost("65.0000", "units")).toBe("Rs. 65");
    expect(formatUnitCost("48.5000", "units")).toBe("Rs. 48.50");
  });

  it("keeps the cents when there are any and the extra decimals only when they matter", () => {
    expect(formatUnitCost("1.5000", "g")).toBe("Rs. 1.50 / g");
    expect(formatUnitCost("1150.2500", "l")).toBe("Rs. 1,150.25 / l");
    expect(formatUnitCost("33.3333", "g")).toBe("Rs. 33.3333 / g");
    expect(formatUnitCost("66.6670", "g")).toBe("Rs. 66.667 / g");
    expect(formatUnitCost("0.0000", "g")).toBe("Rs. 0 / g");
  });

  it("refuses text that is not a cost", () => {
    for (const bad of ["", "abc", "-1.0000", "1.23456", "1,5"]) {
      expect(() => formatUnitCost(bad, "g")).toThrow(RangeError);
    }
  });
});

describe("formatPurchaseDate", () => {
  it("writes a plain date as the design does: day, short month, year", () => {
    expect(formatPurchaseDate("2026-10-21")).toBe("21 Oct 2026");
    expect(formatPurchaseDate("2026-01-05")).toBe("05 Jan 2026");
    expect(formatPurchaseDate("2025-12-31")).toBe("31 Dec 2025");
  });

  it("shows a dash for a material that has never been bought, or a date it cannot read", () => {
    expect(formatPurchaseDate(undefined)).toBe("—");
    expect(formatPurchaseDate("21/10/2026")).toBe("—");
    expect(formatPurchaseDate("2026-13-01")).toBe("—");
    expect(formatPurchaseDate("2026-10-32")).toBe("—");
  });
});

describe("formatMovementWhen", () => {
  it("is the whole day and the time on Colombo's clock, as the board writes it", () => {
    expect(formatMovementWhen("2026-12-02T05:50:00Z")).toBe("02 Dec 2026 11.20");
    expect(formatMovementWhen("2026-11-28T04:10:00Z")).toBe("28 Nov 2026 09.40");
  });

  it("goes by Colombo's day, which starts at 18:30 UTC the evening before", () => {
    expect(formatMovementWhen("2026-11-03T20:00:00Z")).toBe("04 Nov 2026 01.30");
    expect(formatMovementWhen("2026-11-03T18:29:00Z")).toBe("03 Nov 2026 23.59");
  });

  it("gives the hour two digits, so the times line up in a column", () => {
    expect(formatMovementWhen("2026-11-04T03:35:00Z")).toBe("04 Nov 2026 09.05");
  });

  it("shows a dash for a time it cannot read", () => {
    expect(formatMovementWhen("yesterday")).toBe("—");
  });
});

// The design writes "+ 10 l" and "− 1.8 kg": a sign, a space, and a real minus sign.
describe("formatMovementChange", () => {
  it("puts a plus before a gain and a minus sign before a loss", () => {
    expect(formatMovementChange("10.000", "l")).toBe("+ 10 l");
    expect(formatMovementChange("500.000", "g")).toBe("+ 500 g");
    expect(formatMovementChange("-1.800", "kg")).toBe("− 1.8 kg");
    expect(formatMovementChange("-220.000", "units")).toBe("− 220 units");
  });

  it("uses the minus sign, not a hyphen", () => {
    expect(formatMovementChange("-50.000", "g").charCodeAt(0)).toBe(0x2212);
    expect(formatMovementChange("-50.000", "g")).not.toContain("-");
  });

  it("refuses text that is not a change", () => {
    for (const bad of ["", "abc", "+5.000", "--5", "5.0000"]) {
      expect(() => formatMovementChange(bad, "g")).toThrow(RangeError);
    }
  });
});

describe("movementTone", () => {
  it("is a gain for a positive change and a loss for a negative one", () => {
    expect(movementTone("10.000")).toBe("gain");
    expect(movementTone("0.001")).toBe("gain");
    expect(movementTone("-0.001")).toBe("loss");
    expect(movementTone("-50.000")).toBe("loss");
  });
});

describe("movementWhat", () => {
  it("says a purchase was recorded", () => {
    expect(movementWhat({ type: "PURCHASE" })).toBe("Purchase recorded");
    expect(movementWhat({ type: "PURCHASE", reason: "ignored" })).toBe("Purchase recorded");
  });

  it("says why an adjustment was made, in the owner's words (rule R5: nothing is 'used in a batch')", () => {
    expect(movementWhat({ type: "ADJUSTMENT", reason: "Counted and corrected" })).toBe("Counted and corrected");
    expect(movementWhat({ type: "ADJUSTMENT" })).toBe("Adjustment");
  });
});

describe("lowLine", () => {
  it("says how many are below the level the owner set, in words up to ten", () => {
    expect(lowLine(0)).toBe("Nothing is below the level you set.");
    expect(lowLine(1)).toBe("One is below the level you set.");
    expect(lowLine(2)).toBe("Two are below the level you set.");
    expect(lowLine(10)).toBe("Ten are below the level you set.");
  });

  it("uses digits after that", () => {
    expect(lowLine(11)).toBe("11 are below the level you set.");
    expect(lowLine(120)).toBe("120 are below the level you set.");
  });
});

describe("materialChip", () => {
  it("says Low in clay for what the API says is low, Fine in green for the rest", () => {
    expect(materialChip({ active: true, low: true })).toEqual({ word: "Low", tone: "stopped" });
    expect(materialChip({ active: true, low: false })).toEqual({ word: "Fine", tone: "done" });
  });

  it("says Switched off, in grey, for a material that is not in use", () => {
    expect(materialChip({ active: false, low: false })).toEqual({ word: "Switched off", tone: "neutral" });
    expect(materialChip({ active: false, low: true })).toEqual({ word: "Switched off", tone: "neutral" });
  });

  it("draws no Getting low: the app has no rule that gives it a meaning", () => {
    expect(materialChip({ active: true, low: false }).word).not.toBe("Getting low");
  });
});

describe("levelPercent", () => {
  it("is what is in hand against three times the minimum", () => {
    expect(levelPercent("150.000", "100.000")).toBe(50);
    expect(levelPercent("240.000", "100.000")).toBe(80);
  });

  it("is full at three times the minimum or more, and never over 100", () => {
    expect(levelPercent("300.000", "100.000")).toBe(100);
    expect(levelPercent("9000.000", "100.000")).toBe(100);
  });

  it("is never under 4, so a bar is always seen", () => {
    expect(levelPercent("0.000", "100.000")).toBe(4);
    expect(levelPercent("2.000", "100.000")).toBe(4);
  });

  it("is full for a material with no minimum that has some in hand, and 4 when it has none", () => {
    expect(levelPercent("12.000", "0.000")).toBe(100);
    expect(levelPercent("0.000", "0.000")).toBe(4);
  });
});

describe("materialOption", () => {
  const material = (overrides: Partial<RawMaterial>): RawMaterial => ({
    id: 3,
    name: "Alpha arbutin powder",
    unit: "g",
    lowStockThreshold: "250.000",
    currentStock: "120.000",
    active: true,
    low: true,
    ...overrides,
  });

  it("is the name with its unit, so a quantity is never typed against the wrong one", () => {
    expect(materialOption(material({}))).toBe("Alpha arbutin powder (g)");
    expect(materialOption(material({ name: "Amber dropper bottles", unit: "units" }))).toBe("Amber dropper bottles (units)");
  });

  it("says when the material is switched off", () => {
    expect(materialOption(material({ active: false }))).toBe("Alpha arbutin powder (g), switched off");
  });
});

describe("the tabs", () => {
  it("are the board's five, in its order: Materials, Purchases, Suppliers, Stock movements and Reports", () => {
    expect(STOCK_TABS.map((tab) => tab.label)).toEqual(["Materials", "Purchases", "Suppliers", "Stock movements", "Reports"]);
    expect(STOCK_TABS.map((tab) => tab.key)).toEqual(["materials", "purchases", "suppliers", "movements", "reports"]);
  });

  it("are chosen by ?tab= in the address, and Materials when it is missing or not one of them", () => {
    expect(parseStockTab(undefined)).toBe("materials");
    for (const key of ["materials", "purchases", "suppliers", "movements", "reports"]) expect(parseStockTab(key), key).toBe(key);
    expect(parseStockTab("")).toBe("materials");
    expect(parseStockTab("MOVEMENTS")).toBe("materials");
    expect(parseStockTab("nonsense")).toBe("materials");
  });

  it("still understand the addresses made before the board: Low stock is a chip on each material now, and the Monthly report is Reports", () => {
    expect(parseStockTab("low-stock")).toBe("materials");
    expect(parseStockTab("report")).toBe("reports");
  });

  it("take the first when the address repeats it", () => {
    expect(parseStockTab(["suppliers", "movements"])).toBe("suppliers");
    expect(parseStockTab(["report", "suppliers"])).toBe("reports");
    expect(parseStockTab([])).toBe("materials");
  });
});

describe("stockHref", () => {
  it("is the page itself for Materials, and ?tab= for the others", () => {
    expect(stockHref("materials")).toBe("/admin/materials");
    expect(stockHref("purchases")).toBe("/admin/materials?tab=purchases");
    expect(stockHref("suppliers")).toBe("/admin/materials?tab=suppliers");
    expect(stockHref("movements")).toBe("/admin/materials?tab=movements");
    expect(stockHref("reports")).toBe("/admin/materials?tab=reports");
  });

  it("adds a page for the purchases and the movements only, and not for the first page", () => {
    expect(stockHref("movements", { page: 1 })).toBe("/admin/materials?tab=movements");
    expect(stockHref("movements", { page: 3 })).toBe("/admin/materials?tab=movements&page=3");
    expect(stockHref("purchases", { page: 2 })).toBe("/admin/materials?tab=purchases&page=2");
    expect(stockHref("suppliers", { page: 3 })).toBe("/admin/materials?tab=suppliers");
    expect(stockHref("materials", { page: 2 })).toBe("/admin/materials");
    expect(stockHref("reports", { page: 2 })).toBe("/admin/materials?tab=reports");
  });

  it("adds a month for the purchases and the reports only, with the month before the page", () => {
    expect(stockHref("purchases", { month: "2026-11" })).toBe("/admin/materials?tab=purchases&month=2026-11");
    expect(stockHref("purchases", { month: "all" })).toBe("/admin/materials?tab=purchases&month=all");
    expect(stockHref("purchases", { month: "2026-11", page: 2 })).toBe("/admin/materials?tab=purchases&month=2026-11&page=2");
    expect(stockHref("reports", { month: "2026-10" })).toBe("/admin/materials?tab=reports&month=2026-10");
    expect(stockHref("movements", { month: "2026-11" })).toBe("/admin/materials?tab=movements");
    expect(stockHref("materials", { month: "2026-11" })).toBe("/admin/materials");
  });
});

// What a form field holds when it is filled in from a quantity: the number alone, as one would type it.
describe("plainQuantity", () => {
  it("drops the zeros after the point and keeps no unit and no grouping", () => {
    expect(plainQuantity("250.000")).toBe("250");
    expect(plainQuantity("3.200")).toBe("3.2");
    expect(plainQuantity("0.125")).toBe("0.125");
    expect(plainQuantity("0.000")).toBe("0");
    expect(plainQuantity("1050.500")).toBe("1050.5");
  });

  it("refuses text that is not a quantity", () => {
    for (const bad of ["", "abc", "-1.000", "1.2345"]) expect(() => plainQuantity(bad)).toThrow(RangeError);
  });
});
