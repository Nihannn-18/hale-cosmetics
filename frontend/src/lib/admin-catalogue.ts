import { describeFailure } from "@/lib/auth-messages";
import { sendJson, type PostResult } from "@/lib/browser-api";
import type { AdminProduct, AdminService } from "@/lib/admin-types";
import type { ServiceKind } from "@/lib/catalogue";
import type { ChipTone } from "@/lib/status-chip";

// The owner's Products and Services lists and forms (Admin-v2-Catalogue): the filters, the chips, and what is said about a photograph.

// --- products -----------------------------------------------------------------------------------------------------------------

export type ProductShow = "live" | "hidden" | "out";

// The four pills above the products, in the board's order. "On the shop" is a product that is active, "Hidden" one that is not, and
// "Out of stock" one that is not in stock (hidden or not).
export const PRODUCT_FILTERS: { label: string; show: ProductShow | undefined }[] = [
  { label: "All", show: undefined },
  { label: "On the shop", show: "live" },
  { label: "Hidden", show: "hidden" },
  { label: "Out of stock", show: "out" },
];

const PRODUCT_SHOWS: readonly string[] = ["live", "hidden", "out"];

// ?show=hidden in the address. Anything but one of the three words is no filter, and the first is used when the address repeats it.
export function parseProductShow(value: string | string[] | undefined): ProductShow | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && PRODUCT_SHOWS.includes(first) ? (first as ProductShow) : undefined;
}

export const productsHref = (show: ProductShow | undefined): string => (show ? `/admin/products?show=${show}` : "/admin/products");

export function matchesProductShow(product: Pick<AdminProduct, "active" | "inStock">, show: ProductShow | undefined): boolean {
  if (show === "live") return product.active;
  if (show === "hidden") return !product.active;
  if (show === "out") return !product.inStock;
  return true;
}

// How many products each pill holds: the API's own list, counted. A pill's count is only drawn when the list holds every product.
export function productCounts(products: Pick<AdminProduct, "active" | "inStock">[]): Record<ProductShow | "all", number> {
  return {
    all: products.length,
    live: products.filter((product) => matchesProductShow(product, "live")).length,
    hidden: products.filter((product) => matchesProductShow(product, "hidden")).length,
    out: products.filter((product) => matchesProductShow(product, "out")).length,
  };
}

// The API sends a page of at most 100 and the owner's catalogue is far smaller. When it ever is not, the counts would be short, so they are
// left out rather than drawn wrong.
export const isWholeList = (totalItems: number, shown: number): boolean => totalItems <= shown;

export type ChipSpec = { word: string; tone: ChipTone };

// There are no stock counts in v1 (CLAUDE.md): a product is in stock or it is not, and the shop shows one that is not with an Out of stock chip.
export const stockChip = (product: Pick<AdminProduct, "inStock">): ChipSpec =>
  product.inStock ? { word: "In stock", tone: "done" } : { word: "Out of stock", tone: "stopped" };

// What the list says once a stock change has worked, in the words of its button.
export const stockDone = (inStock: boolean): string => (inStock ? "Back in stock" : "Marked out of stock");

export type StockResult = { ok: true } | { ok: false; message: string; sessionEnded: boolean };
type SendPatch = (method: "PATCH", path: string, body: unknown) => Promise<PostResult<unknown>>;

// PATCH /admin/products/{id} with only the stock flag (the API's patch changes just what it is sent). The request is a parameter so a test can hand in its own.
export async function setProductStock(id: number, inStock: boolean, send: SendPatch = sendJson): Promise<StockResult> {
  const result = await send("PATCH", `/admin/products/${id}`, { inStock });

  if (result.ok) return { ok: true };
  if (result.status === 401 || result.status === 403) return { ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true };
  return { ok: false, message: describeFailure(result, []).formError || "We could not change the product. Try again.", sessionEnded: false };
}

export const shopChip = (product: Pick<AdminProduct, "active">): ChipSpec =>
  product.active ? { word: "Shown", tone: "done" } : { word: "Hidden", tone: "neutral" };

// "Yours" is a photograph the owner uploaded; a product without one is drawn as a plate (the stock photographs belong to the site's pages, not to products).
export const photoChip = (product: Pick<AdminProduct, "imageUrl">): ChipSpec =>
  product.imageUrl ? { word: "Yours", tone: "done" } : { word: "Missing", tone: "waiting" };

// --- services -----------------------------------------------------------------------------------------------------------------

export type ServiceShow = "live" | "withdrawn";

export const SERVICE_FILTERS: { label: string; show: ServiceShow | undefined }[] = [
  { label: "All", show: undefined },
  { label: "Offered", show: "live" },
  { label: "Withdrawn", show: "withdrawn" },
];

export function parseServiceShow(value: string | string[] | undefined): ServiceShow | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return first === "live" || first === "withdrawn" ? first : undefined;
}

export const servicesHref = (show: ServiceShow | undefined): string => (show ? `/admin/services?show=${show}` : "/admin/services");

export function matchesServiceShow(service: Pick<AdminService, "active">, show: ServiceShow | undefined): boolean {
  if (show === "live") return service.active;
  if (show === "withdrawn") return !service.active;
  return true;
}

export function serviceCounts(services: Pick<AdminService, "active">[]): Record<ServiceShow | "all", number> {
  return {
    all: services.length,
    live: services.filter((service) => service.active).length,
    withdrawn: services.filter((service) => !service.active).length,
  };
}

// Rule R1 gates every treatment and never a consultation, so this is read from the service's kind: it is not a switch the owner can turn off.
export const gateChip = (kind: ServiceKind): ChipSpec => (kind === "TREATMENT" ? { word: "Required", tone: "waiting" } : { word: "Not needed", tone: "neutral" });

export const offerChip = (service: Pick<AdminService, "active">): ChipSpec =>
  service.active ? { word: "Offered", tone: "done" } : { word: "Withdrawn", tone: "stopped" };

// What the gate card says about the chosen kind (the board's two notes). The first is the treatment's: the gate box on its page, and the
// request button that stays off until the owner has recorded a suitable consultation (R1).
export const GATE_NOTE: Record<ServiceKind, string> = {
  TREATMENT:
    "The treatment page shows the gate box. Only a customer whose consultation you recorded as suitable sees the request button turned on.",
  CONSULTATION: "Anyone can request this one straight away. The consultation itself is the service that has no gate.",
};

// "Offer this treatment" for a treatment, and for the consultation, which is edited in the same form, its own word.
export const offerLabel = (kind: ServiceKind): string => (kind === "TREATMENT" ? "Offer this treatment" : "Offer this consultation");

// --- the photograph -----------------------------------------------------------------------------------------------------------

// The shop frames every product 3:4 (width to height). A picture within 1.5 percent of that is 3:4 for this purpose, so a 1200 x 1601 export
// is not called wrong. A picture with no size at all divides to NaN or infinity, which is never within the tolerance, so it is not 3:4 either.
const PORTRAIT = 3 / 4;
const TOLERANCE = 0.015;

export function isThreeByFour(width: number, height: number): boolean {
  return Math.abs(width / height - PORTRAIT) <= TOLERANCE;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

// "4:3" for a picture whose sides reduce to small numbers, and its size in pixels for any other ("1234 x 987 px").
export function ratioWords(width: number, height: number): string {
  const divisor = gcd(width, height);
  const wide = width / divisor;
  const tall = height / divisor;
  return wide <= 20 && tall <= 20 ? `${wide}:${tall}` : `${width} × ${height} px`;
}

// The advisory beside a photograph that is not 3:4: the board's words. It says what will happen and blocks nothing.
export function notThreeByFour(width: number, height: number): { lead: string; rest: string } {
  return {
    lead: `This photograph is ${ratioWords(width, height)}, not 3:4.`,
    rest: "It will be used, and the shop will crop the middle of it — the preview above shows what that looks like. If the bottle is near an edge it will be cut. Re-shooting it portrait is better, but nothing is blocked.",
  };
}

export type PhotoState = "none" | "ok" | "odd";

// The chip at the top of the photograph card.
export function photoStateChip(state: PhotoState): ChipSpec {
  if (state === "none") return { word: "Missing", tone: "waiting" };
  return state === "odd" ? { word: "Not 3:4", tone: "waiting" } : { word: "Yours, 3:4", tone: "done" };
}

// --- saving -------------------------------------------------------------------------------------------------------------------

// What the form says when the photograph's description is missing: the board's words. The API refuses a photograph without one as well.
export const ALT_REQUIRED = "Write a photo description before you save. The shop cannot publish a picture without one.";

export type SavedKind = "added" | "saved";

// Where a form sends the owner after it saved: the list, with what happened in the address so the list can say it (the dashboard's notice).
export const savedHref = (list: "/admin/products" | "/admin/services", kind: SavedKind): string => `${list}?saved=${kind}`;

// The words of that notice, from the address: only the two known words give one, so an address cannot make the page say anything else.
export function savedNotice(thing: "Product" | "Service", value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === "added") return `${thing} added`;
  return first === "saved" ? `${thing} saved` : null;
}
