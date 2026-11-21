import type { PackagingType, Product } from "@/lib/catalogue";

// The shopping cart. It lives in the browser (there is no cart table: the server only ever sees the cart as an order or
// a quote request). It holds which products and how many, plus just enough to draw each line (name, size, picture). It
// never holds a price: every price and total on the cart and checkout pages comes from the API (rule R7), so there is
// nothing here to tamper with and nothing that can go out of date.

// The same limits as an order: the API refuses more, and the cart keeps to them so the person finds out here.
export const MAX_QUANTITY_PER_PRODUCT = 20;
export const MAX_LINES = 20;

export type CartProduct = Pick<
  Product,
  "id" | "name" | "sizeLabel" | "categoryName" | "packagingType" | "imageUrl" | "imageAlt"
>;
export type CartLine = { product: CartProduct; quantity: number };
export type Cart = { lines: CartLine[] };

export const EMPTY_CART: Cart = { lines: [] };

// What a product page hands over when someone adds it: only the display fields, never the price.
export function toCartProduct(product: CartProduct): CartProduct {
  return {
    id: product.id,
    name: product.name,
    sizeLabel: product.sizeLabel,
    categoryName: product.categoryName,
    packagingType: product.packagingType,
    imageUrl: product.imageUrl,
    imageAlt: product.imageAlt,
  };
}

// "added": it all went in. "capped": the cart now holds the most of that product an order can, which may be less than was
// asked. "full": the cart already has the most different products an order can hold, so a new one did not go in.
export type AddOutcome = "added" | "capped" | "full";

function wholeQuantity(quantity: number): number {
  return Number.isFinite(quantity) ? Math.max(1, Math.floor(quantity)) : 1;
}

export function addToCart(cart: Cart, product: CartProduct, quantity: number): { cart: Cart; outcome: AddOutcome } {
  const wanted = wholeQuantity(quantity);
  const existing = cart.lines.find((line) => line.product.id === product.id);

  if (!existing) {
    if (cart.lines.length >= MAX_LINES) return { cart, outcome: "full" };
    const kept = Math.min(wanted, MAX_QUANTITY_PER_PRODUCT);
    return {
      cart: { lines: [...cart.lines, { product, quantity: kept }] },
      outcome: wanted > MAX_QUANTITY_PER_PRODUCT ? "capped" : "added",
    };
  }

  const total = existing.quantity + wanted;
  if (existing.quantity >= MAX_QUANTITY_PER_PRODUCT) return { cart, outcome: "capped" };
  const kept = Math.min(total, MAX_QUANTITY_PER_PRODUCT);
  return {
    cart: { lines: cart.lines.map((line) => (line === existing ? { product, quantity: kept } : line)) },
    outcome: total > MAX_QUANTITY_PER_PRODUCT ? "capped" : "added",
  };
}

// Zero or less removes the line. A product that is not in the cart leaves the very same cart back, so nothing needs to
// be saved or redrawn.
export function setQuantity(cart: Cart, productId: number, quantity: number): Cart {
  if (!cart.lines.some((line) => line.product.id === productId)) return cart;
  if (!(quantity >= 1)) return removeLine(cart, productId);
  const kept = Math.min(Math.floor(quantity), MAX_QUANTITY_PER_PRODUCT);
  return { lines: cart.lines.map((line) => (line.product.id === productId ? { ...line, quantity: kept } : line)) };
}

// A product that is not in the cart leaves the very same cart back. Taking out the last line gives the one shared empty
// cart, so "is the cart empty, and did it change" can be answered by comparing objects.
export function removeLine(cart: Cart, productId: number): Cart {
  if (!cart.lines.some((line) => line.product.id === productId)) return cart;
  const lines = cart.lines.filter((line) => line.product.id !== productId);
  return lines.length === 0 ? EMPTY_CART : { lines };
}

// The number on the cart icon: items, not lines.
export function countItems(cart: Cart): number {
  return cart.lines.reduce((sum, line) => sum + line.quantity, 0);
}

// The body of POST /orders/quote and POST /orders: product ids and quantities, nothing else.
export function toQuoteItems(cart: Cart): { productId: number; quantity: number }[] {
  return cart.lines.map((line) => ({ productId: line.product.id, quantity: line.quantity }));
}

// --- saving and reading ----------------------------------------------------------------------------------------------

const VERSION = 1;
const PACKAGING_TYPES: readonly PackagingType[] = ["DROPPER", "JAR", "TUBE", "SOAP", "OIL_BOTTLE"];

export function serialiseCart(cart: Cart): string {
  // Written out field by field, so nothing else a caller attached to a product (a price, say) is ever saved.
  const lines = cart.lines.map((line) => ({ product: toCartProduct(line.product), quantity: line.quantity }));
  return JSON.stringify({ version: VERSION, lines });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableText(value: unknown): string | null | undefined {
  if (value === null) return null;
  return typeof value === "string" ? value : undefined;
}

// A picture address is a web address or a path on this site. Anything else (a script address, a protocol-relative
// address that leads somewhere else) is not trusted.
function isSafeImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^\/(?![/\\])/.test(value);
}

function parseProduct(value: unknown): CartProduct | null {
  if (!isRecord(value)) return null;
  const { id, name, categoryName, packagingType } = value;
  const sizeLabel = nullableText(value.sizeLabel);
  const imageUrl = nullableText(value.imageUrl);
  const imageAlt = nullableText(value.imageAlt);

  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) return null;
  if (typeof name !== "string" || name.trim() === "") return null;
  if (typeof categoryName !== "string") return null;
  if (!PACKAGING_TYPES.includes(packagingType as PackagingType)) return null;
  if (sizeLabel === undefined || imageUrl === undefined || imageAlt === undefined) return null;
  if (imageUrl !== null && !isSafeImageUrl(imageUrl)) return null;

  return { id, name, sizeLabel, categoryName, packagingType: packagingType as PackagingType, imageUrl, imageAlt };
}

// Reads what was saved. The saved text can be anything (an old version, a hand edit, another tab half way through a
// write), so this never throws: what is not a usable cart is an empty one, and a damaged line is dropped while the good
// ones stay.
export function parseCart(raw: string | null): Cart {
  if (!raw) return EMPTY_CART;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_CART;
  }
  if (!isRecord(data) || data.version !== VERSION || !Array.isArray(data.lines)) return EMPTY_CART;

  const lines: CartLine[] = [];
  const seen = new Set<number>();
  for (const entry of data.lines) {
    if (lines.length >= MAX_LINES) break;
    if (!isRecord(entry)) continue;
    const product = parseProduct(entry.product);
    const quantity = entry.quantity;
    if (!product || seen.has(product.id)) continue;
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) continue;
    seen.add(product.id);
    lines.push({ product, quantity: Math.min(quantity, MAX_QUANTITY_PER_PRODUCT) });
  }
  return lines.length === 0 ? EMPTY_CART : { lines };
}
