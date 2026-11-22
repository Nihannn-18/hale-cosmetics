import { z } from "zod";

import { describeFailure } from "@/lib/auth-messages";
import { postJson, type BrowserEnv } from "@/lib/browser-api";
import { looksLikeAnOrder, type OrderResponse, type PaymentPreference } from "@/lib/orders";
import { PHONE_MESSAGE, normalisePhone } from "@/lib/phone";
import type { FulfilmentType } from "@/lib/quote";

// What the checkout form holds and checks. The API checks everything again and its answer always wins; the messages here
// are the design's own, so a mistake is pointed out as the person types.
export type CheckoutValues = {
  fullName: string;
  phone: string;
  email: string;
  fulfilmentType: FulfilmentType;
  deliveryAddress: string;
  paymentPreference: PaymentPreference;
  // "Anything we should know?" (optional): the API takes up to 1000 characters.
  notes: string;
};

export type CheckoutField = keyof CheckoutValues;

// asGuest is false for a logged-in customer: the API uses their account's own details, so none are asked for or sent.
export function checkoutSchema({ asGuest }: { asGuest: boolean }) {
  return z
    .object({
      fullName: z.string().trim(),
      phone: z.string().trim(),
      email: z.string().trim(),
      fulfilmentType: z.enum(["DELIVERY", "COLLECTION"]),
      deliveryAddress: z.string().trim(),
      paymentPreference: z.enum(["CASH", "BANK_TRANSFER"]),
      notes: z.string().trim(),
    })
    .superRefine((values, context) => {
      function problem(path: CheckoutField, message: string) {
        context.addIssue({ code: "custom", path: [path], message });
      }

      if (asGuest) {
        if (values.fullName === "") problem("fullName", "Enter the name we should ask for.");
        else if (values.fullName.length > 150) problem("fullName", "Use 150 characters or fewer.");

        if (normalisePhone(values.phone) === null) problem("phone", PHONE_MESSAGE);

        if (!z.string().email().safeParse(values.email).success) problem("email", "Please enter a full email address.");
        else if (values.email.length > 255) problem("email", "Use 255 characters or fewer.");
      }

      if (values.notes.length > 1000) problem("notes", "Use 1000 characters or fewer.");

      if (values.fulfilmentType === "DELIVERY") {
        if (values.deliveryAddress === "") problem("deliveryAddress", "Enter the delivery address.");
        else if (values.deliveryAddress.length > 500) problem("deliveryAddress", "Use 500 characters or fewer.");
      }
    });
}

// The body of POST /orders. There is no price, line total, fee or total in it, and the API would ignore one (rule R7): the
// server works them all out. A logged-in customer sends no contact details, because the API uses their account's.
export type OrderRequest = {
  customer?: { fullName: string; phone: string; email: string };
  fulfilmentType: FulfilmentType;
  deliveryAddress?: string;
  paymentPreference: PaymentPreference;
  notes?: string;
  items: { productId: number; quantity: number }[];
};

export function buildOrderRequest(
  values: CheckoutValues,
  items: { productId: number; quantity: number }[],
  asGuest: boolean,
): OrderRequest {
  return {
    ...(asGuest
      ? { customer: { fullName: values.fullName.trim(), phone: values.phone.trim(), email: values.email.trim() } }
      : {}),
    fulfilmentType: values.fulfilmentType,
    ...(values.fulfilmentType === "DELIVERY" ? { deliveryAddress: values.deliveryAddress.trim() } : {}),
    paymentPreference: values.paymentPreference,
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    items,
  };
}

export type PlaceOrderOutcome =
  | { status: "placed"; order: OrderResponse }
  | {
      status: "failed";
      // For the whole form. Absent when every problem belongs to a field.
      formError?: string;
      fieldErrors: Partial<Record<CheckoutField, string>>;
      // True when a product in the cart can no longer be ordered, so the page asks for the prices again.
      unavailable: boolean;
    };

// The API names the contact fields "customer.fullName" and so on; the form calls them fullName, phone and email.
const API_FIELDS: Record<string, CheckoutField> = {
  "customer.fullName": "fullName",
  "customer.phone": "phone",
  "customer.email": "email",
  deliveryAddress: "deliveryAddress",
  fulfilmentType: "fulfilmentType",
  paymentPreference: "paymentPreference",
  notes: "notes",
};

export type CheckoutFailure = Extract<PlaceOrderOutcome, { status: "failed" }>;

// Everything checkout does to the world, handed in so the order of events can be tested without a browser.
export type CheckoutEffects = {
  place: (request: OrderRequest) => Promise<PlaceOrderOutcome>;
  // Keep the placed order for the confirmation page.
  saveOrder: (order: OrderResponse) => void;
  // Let the page hold still on a short line: the cart is about to be cleared and it must not flash "empty".
  onPlaced: () => void;
  clearCart: () => void;
  goToConfirmation: () => void;
};

// Places the order the form describes. Only when the API says it is placed does anything else happen: the order is
// kept for the confirmation, the page holds still, the cart is cleared (so it is never lost for an order that failed),
// and the person is sent on. A refusal touches nothing and is handed back, so the form can show why.
export async function completeCheckout(
  values: CheckoutValues,
  items: { productId: number; quantity: number }[],
  asGuest: boolean,
  effects: CheckoutEffects,
): Promise<CheckoutFailure | null> {
  const outcome = await effects.place(buildOrderRequest(values, items, asGuest));
  if (outcome.status === "failed") return outcome;

  effects.saveOrder(outcome.order);
  effects.onPlaced();
  effects.clearCart();
  effects.goToConfirmation();
  return null;
}

export async function placeOrder(request: OrderRequest, env?: BrowserEnv): Promise<PlaceOrderOutcome> {
  const result = await postJson<unknown>("/orders", request, env);

  if (result.ok) {
    if (looksLikeAnOrder(result.data)) return { status: "placed", order: result.data };
    return {
      status: "failed",
      formError: "We could not confirm your order. Please check your orders before trying again.",
      fieldErrors: {},
      unavailable: false,
    };
  }

  const failure = describeFailure(result, Object.keys(API_FIELDS));
  const fieldErrors: Partial<Record<CheckoutField, string>> = {};
  for (const [apiField, message] of Object.entries(failure.fieldErrors)) {
    fieldErrors[API_FIELDS[apiField]] = message;
  }
  return {
    status: "failed",
    ...(failure.formError ? { formError: failure.formError } : {}),
    fieldErrors,
    unavailable: result.error.code === "PRODUCT_UNAVAILABLE",
  };
}
