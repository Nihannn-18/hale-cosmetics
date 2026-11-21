"use client";

import { useEffect, useState } from "react";

import { toQuoteItems, type Cart } from "@/lib/cart";
import { requestQuote, type FulfilmentType, type Quote, type QuoteResult } from "@/lib/quote";

// What a cart or checkout page shows about prices: nothing to price, waiting for the first answer (or for a new one, with
// the last quote kept to show dimmed so the numbers do not jump to blank), the answer, or the words for a failure.
export type QuoteState =
  | { status: "empty" }
  | { status: "loading"; previous: Quote | null }
  | { status: "ready"; quote: Quote }
  | { status: "error"; message: string };

// The rules for what to show, kept apart from React so they can be tested. key names one request (the cart, the delivery
// choice and the retry count); an answer only counts for the request it was asked for.
export function deriveQuoteState(
  itemsJson: string,
  key: string,
  answer: { key: string; result: QuoteResult } | null,
  previous: Quote | null,
): QuoteState {
  if (itemsJson === "[]") return { status: "empty" };
  if (answer && answer.key === key) {
    return answer.result.status === "ready"
      ? { status: "ready", quote: answer.result.quote }
      : { status: "error", message: answer.result.message };
  }
  return { status: "loading", previous };
}

// Every quick change of quantity would be a request; waiting a moment lets a run of clicks become one.
const WAIT_MS = 200;

// Asks the API to price the cart for delivery or collection, and asks again whenever the cart or the choice changes.
// The browser never adds a price (rule R7); this is where every number on the page comes from.
export function useQuote(cart: Cart | null, fulfilmentType: FulfilmentType): { state: QuoteState; retry: () => void } {
  const itemsJson = JSON.stringify(cart ? toQuoteItems(cart) : []);
  const [attempt, setAttempt] = useState(0);
  const key = `${fulfilmentType}|${attempt}|${itemsJson}`;
  const [answer, setAnswer] = useState<{ key: string; result: QuoteResult } | null>(null);
  const [previous, setPrevious] = useState<Quote | null>(null);

  useEffect(() => {
    const items: { productId: number; quantity: number }[] = JSON.parse(itemsJson);
    if (items.length === 0) return;

    let outdated = false;
    const timer = setTimeout(() => {
      requestQuote(items, fulfilmentType).then((result) => {
        if (outdated) return;
        setAnswer({ key, result });
        if (result.status === "ready") setPrevious(result.quote);
      });
    }, WAIT_MS);

    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [itemsJson, fulfilmentType, key]);

  return {
    state: deriveQuoteState(itemsJson, key, answer, previous),
    retry: () => setAttempt((count) => count + 1),
  };
}
