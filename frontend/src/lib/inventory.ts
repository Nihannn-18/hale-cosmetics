import { colomboDate } from "@/lib/booking-time";
import { formatDate, formatDay } from "@/lib/order-status";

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

// The Date column of the movements: "04 Nov" as the design has it, in Colombo time. A movement of another year also says the
// year, so an old one is not mistaken for this year's. A time that cannot be read is a dash (formatDay and formatDate say so).
export function formatMovementDate(createdAt: string, now: Date): string {
  const year = colomboDate(createdAt).slice(0, 4);
  return year === colomboDate(now.toISOString()).slice(0, 4) ? formatDay(createdAt) : formatDate(createdAt);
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

export function movementTypeWord(type: MovementType): string {
  return type === "PURCHASE" ? "Purchase" : "Adjustment";
}

const NUMBER_WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

// The heading of the low stock box: "Four materials are at or below their minimum". Words up to ten, digits after that.
export function lowStockHeading(count: number): string {
  const number = count >= 1 && count <= 10 ? NUMBER_WORDS[count] : String(count);
  return count === 1 ? `${number} material is at or below its minimum` : `${number} materials are at or below their minimum`;
}

// How a material is named in a select: with its unit, so a quantity is never typed against the wrong one.
export function materialOption(material: RawMaterial): string {
  return `${material.name} (${material.unit})${material.active ? "" : ", switched off"}`;
}

export const STOCK_TABS = [
  { key: "materials", label: "Materials" },
  { key: "movements", label: "Movements" },
  { key: "low-stock", label: "Low stock" },
  { key: "report", label: "Monthly report" },
  { key: "suppliers", label: "Suppliers" },
] as const;

export type StockTab = (typeof STOCK_TABS)[number]["key"];

// ?tab=movements in the address: one of the keys exactly, or the Materials tab. The first is taken when the address repeats it.
export function parseStockTab(value: string | string[] | undefined): StockTab {
  const first = Array.isArray(value) ? value[0] : value;
  const found = STOCK_TABS.find((tab) => tab.key === first);
  return found ? found.key : "materials";
}

// The address of a tab. Only the movements have pages, counted from 1; the first page's address has no page in it.
export function stockHref(tab: StockTab, page?: number): string {
  if (tab === "materials") return "/admin/materials";
  const query = new URLSearchParams({ tab });
  if (tab === "movements" && page !== undefined && page > 1) query.set("page", String(page));
  return `/admin/materials?${query.toString()}`;
}
