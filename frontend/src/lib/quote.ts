import { describeFailure } from "@/lib/auth-messages";
import { postJson, type BrowserEnv } from "@/lib/browser-api";

// What a cart would cost, as POST /orders/quote answers (docs/02-api-design.md, section 5). The cart and checkout pages
// only display this: the browser never adds up a price (rule R7), so the total shown is the total charged.
export type FulfilmentType = "DELIVERY" | "COLLECTION";

export type QuoteLine = {
  productId: number;
  // An unknown product has no name, and a product that cannot be ordered has no price or line total.
  productName?: string;
  unitPrice?: string;
  quantity: number;
  lineTotal?: string;
  available: boolean;
};

export type Quote = {
  fulfilmentType: FulfilmentType;
  items: QuoteLine[];
  subtotal: string;
  deliveryFee: string;
  total: string;
  // True only when every line can be ordered.
  canOrder: boolean;
};

export type QuoteResult = { status: "ready"; quote: Quote } | { status: "error"; message: string };

const COULD_NOT_PRICE = "We could not price your cart. Please try again.";

function looksLikeAQuote(data: unknown): data is Quote {
  if (typeof data !== "object" || data === null) return false;
  const quote = data as Partial<Quote>;
  return (
    Array.isArray(quote.items) &&
    typeof quote.subtotal === "string" &&
    typeof quote.deliveryFee === "string" &&
    typeof quote.total === "string" &&
    typeof quote.canOrder === "boolean"
  );
}

// Asks the API to price the cart for delivery or collection. A failure becomes a value with words for the page to show.
export async function requestQuote(
  items: { productId: number; quantity: number }[],
  fulfilmentType: FulfilmentType,
  env?: BrowserEnv,
): Promise<QuoteResult> {
  const result = await postJson<unknown>("/orders/quote", { fulfilmentType, items }, env);

  if (!result.ok) {
    return { status: "error", message: describeFailure(result, []).formError ?? COULD_NOT_PRICE };
  }
  if (!looksLikeAQuote(result.data)) return { status: "error", message: COULD_NOT_PRICE };
  return { status: "ready", quote: result.data };
}
