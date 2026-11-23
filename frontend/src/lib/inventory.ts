import { clockStamp } from "@/lib/admin-appointments";
import { formatDate } from "@/lib/order-status";

// What the owner's inventory endpoints return (docs/02-api-design.md, section 10). Quantities are strings with three decimals
// and money has two (a unit cost four): they are shown as the API sent them and never added up here.
export const UNITS = ["g", "kg", "ml", "l", "units"] as const;
export type Unit = (typeof UNITS)[number];

export type SupplierRef = { id: number; name: string };

export type Supplier = { id: number; name: string; phone?: string };

// The date and unit cost of the material's most recent purchase; left out when it has never been bought.
export type LastPurchase = { purchaseDate: string; unitCost: string };

export type RawMaterial = {
  id: number;
  name: string;
  unit: Unit;
  supplier?: SupplierRef;
  lowStockThreshold: string;
  currentStock: string;
  active: boolean;
  // True when the material is active and at or below its minimum: the API says it, so no page holds that rule.
  low: boolean;
  lastPurchase?: LastPurchase;
};

// The two kinds of movement there are. There is no "used in batch" (rule R5): the website records purchases and corrections,
// not consumption.
export type MovementType = "PURCHASE" | "ADJUSTMENT";

export type StockMovement = {
  id: number;
  materialId: number;
  material: string;
  unit: Unit;
  type: MovementType;
  // Signed: a purchase is always a gain, an adjustment may be either.
  quantityChange: string;
  reason?: string;
  purchaseId?: number;
  createdAt: string;
};

// A page of 20, like the orders. The API allows up to 100.
export const MOVEMENTS_PAGE_SIZE = 20;

// The API sends three decimals ("120.000"); a quantity is whole or has one to three decimals, never a sign here.
const QUANTITY = /^(0|[1-9]\d*)(?:\.(\d{1,3}))?$/;
// A unit cost has up to four decimals ("1.5000").
const COST = /^(0|[1-9]\d*)(?:\.(\d{1,4}))?$/;

function group(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// "120.000" and "g" are "120 g"; "3.200" and "kg" are "3.2 kg". Works on the text, so nothing is rounded.
export function formatQuantity(quantity: string, unit: Unit): string {
  const match = QUANTITY.exec(quantity);
  if (!match) throw new RangeError(`Not a quantity: ${JSON.stringify(quantity)}`);
  const decimals = (match[2] ?? "").replace(/0+$/, "");
  return `${group(match[1])}${decimals === "" ? "" : `.${decimals}`} ${unit}`;
}

// The number alone, as one would type it into a field: "250.000" is "250". No unit and no grouping.
export function plainQuantity(quantity: string): string {
  const match = QUANTITY.exec(quantity);
  if (!match) throw new RangeError(`Not a quantity: ${JSON.stringify(quantity)}`);
  const decimals = (match[2] ?? "").replace(/0+$/, "");
  return `${match[1]}${decimals === "" ? "" : `.${decimals}`}`;
}

// "42.0000" per g is "Rs. 42 / g". Things counted in units have no "/ units": a bottle is bought one at a time. Cents are
// kept when there are any, and decimals beyond them only when they are not zero ("Rs. 33.3333 / g").
export function formatUnitCost(unitCost: string, unit: Unit): string {
  const match = COST.exec(unitCost);
  if (!match) throw new RangeError(`Not a cost: ${JSON.stringify(unitCost)}`);
  const decimals = (match[2] ?? "").replace(/0+$/, "");
  const shown = decimals === "" ? "" : `.${decimals.padEnd(2, "0")}`;
  const price = `Rs. ${group(match[1])}${shown}`;
  return unit === "units" ? price : `${price} / ${unit}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A purchase date is a plain date ("2026-10-21", Colombo's calendar day), so it is written from its own digits, with no time
// zone to get in the way: "21 Oct 2026". A material that has never been bought has none: a dash.
export function formatPurchaseDate(date: string | undefined): string {
  const match = date === undefined ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return "—";
  const [, year, month, day] = match;
  const real = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (real.getUTCFullYear() !== Number(year) || real.getUTCMonth() !== Number(month) - 1 || real.getUTCDate() !== Number(day)) return "—";
  return `${day} ${MONTHS[Number(month) - 1]} ${year}`;
}

// A signed change as the design writes it: "+ 10 l", "− 1.8 kg" (a real minus sign, not a hyphen).
export function formatMovementChange(change: string, unit: Unit): string {
  const negative = change.startsWith("-");
  const amount = formatQuantity(negative ? change.slice(1) : change, unit);
  return `${negative ? "−" : "+"} ${amount}`;
}

export function movementTone(change: string): "gain" | "loss" {
  return change.startsWith("-") ? "loss" : "gain";
}

// What happened, in the board's column: a purchase says so, and an adjustment says why it was made (the reason the owner wrote, which the API
// requires). The board's "Used in a batch" is not recorded (rule R5: nothing records consumption).
export function movementWhat(movement: Pick<StockMovement, "type" | "reason">): string {
  return movement.type === "PURCHASE" ? "Purchase recorded" : (movement.reason ?? "Adjustment");
}

// "02 Dec 2026 11.20": a movement's day and time on Colombo's clock, the day whole and the hour with two digits, as the board writes it.
export function formatMovementWhen(createdAt: string): string {
  const day = formatDate(createdAt);
  return day === "—" ? day : `${day} ${clockStamp(createdAt)}`;
}

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

// The line above the materials, from the API's own `low` flags: "Two are below the level you set." Words up to ten, digits after that.
export function lowLine(count: number): string {
  if (count === 0) return "Nothing is below the level you set.";
  if (count === 1) return "One is below the level you set.";
  return `${count <= 10 ? NUMBER_WORDS[count] : String(count)} are below the level you set.`;
}

// The chip at the end of a material's row: Low when the API says so (it is active and at or below its minimum), Switched off for one that is
// not in use, otherwise Fine. The board's "Getting low" is a threshold of its own making (one and a half times the minimum) that the app has
// no rule for, so it is not drawn.
export function materialChip(material: Pick<RawMaterial, "active" | "low">): { word: string; tone: "stopped" | "done" | "neutral" } {
  if (!material.active) return { word: "Switched off", tone: "neutral" };
  return material.low ? { word: "Low", tone: "stopped" } : { word: "Fine", tone: "done" };
}

// How full the level bar is, from what is in hand against three times the minimum, never under 4 percent so a bar is always seen and
// never over 100: the board's own rule. It is a picture of the quantities, so it is the one place they are turned into numbers.
export function levelPercent(currentStock: string, lowStockThreshold: string): number {
  const stock = Number(currentStock);
  const threshold = Number(lowStockThreshold);
  if (!(threshold > 0)) return stock > 0 ? 100 : 4;
  return Math.max(4, Math.min(100, Math.round((stock / (threshold * 3)) * 100)));
}

// How a material is named in a select: with its unit, so a quantity is never typed against the wrong one.
export function materialOption(material: RawMaterial): string {
  return `${material.name} (${material.unit})${material.active ? "" : ", switched off"}`;
}

// The five tabs of the Raw materials board, in its order.
export const STOCK_TABS = [
  { key: "materials", label: "Materials" },
  { key: "purchases", label: "Purchases" },
  { key: "suppliers", label: "Suppliers" },
  { key: "movements", label: "Stock movements" },
  { key: "reports", label: "Reports" },
] as const;

export type StockTab = (typeof STOCK_TABS)[number]["key"];

// What an address that was made before the board's tabs still means: the Low stock tab is now a chip on each material, and the Monthly report
// is the Reports tab.
const OLD_TABS: Record<string, StockTab> = { "low-stock": "materials", report: "reports" };

// ?tab=movements in the address: one of the keys exactly (or an old name), or the Materials tab. The first is taken when the address repeats it.
export function parseStockTab(value: string | string[] | undefined): StockTab {
  const first = Array.isArray(value) ? value[0] : value;
  const found = STOCK_TABS.find((tab) => tab.key === first);
  return found ? found.key : (OLD_TABS[first ?? ""] ?? "materials");
}

// The address of a tab. The purchases and the movements have pages, counted from 1 (the first page's address has none in it); the purchases and
// the report have a month ("2026-11", or "all" for every purchase).
export function stockHref(tab: StockTab, options: { page?: number; month?: string } = {}): string {
  if (tab === "materials") return "/admin/materials";
  const query = new URLSearchParams({ tab });
  if (options.month !== undefined && (tab === "purchases" || tab === "reports")) query.set("month", options.month);
  if (options.page !== undefined && options.page > 1 && (tab === "purchases" || tab === "movements")) query.set("page", String(options.page));
  return `/admin/materials?${query.toString()}`;
}

// A purchase as the API sends it (docs/02-api-design.md, section 10): the unit cost is the API's own division of the total by the quantity.
export type Purchase = {
  id: number;
  materialId: number;
  material: string;
  unit: Unit;
  supplier?: SupplierRef;
  purchaseDate: string;
  quantity: string;
  unitCost: string;
  totalCost: string;
  createdAt: string;
};

// A page of 20, like the movements. The API allows up to 100.
export const PURCHASES_PAGE_SIZE = 20;
