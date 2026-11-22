"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { CartSkeleton, EmptyCart } from "@/components/cart-content";
import { ChoicePills } from "@/components/choice-pills";
import { OrderSummary } from "@/components/order-summary";
import { TextAreaField, TextField } from "@/components/ui/fields";
import { toQuoteItems, type Cart } from "@/lib/cart";
import { browserCartStore } from "@/lib/cart-store";
import {
  checkoutSchema,
  completeCheckout,
  placeOrder,
  type CheckoutField,
  type CheckoutValues,
} from "@/lib/checkout";
import { browserSessionStorage, saveLastOrder } from "@/lib/last-order";
import { formatPrice } from "@/lib/money";
import { useCart } from "@/lib/use-cart";
import { useQuote, type QuoteState } from "@/lib/use-quote";

// Who is logged in, as far as checkout cares: their name and email, shown instead of the contact fields.
export type CheckoutAccount = { fullName: string; email: string };

const GUEST_RESOLVER = zodResolver(checkoutSchema({ asGuest: true }));
const ACCOUNT_RESOLVER = zodResolver(checkoutSchema({ asGuest: false }));

const HEADING = "text-[19px] font-semibold leading-[27px]";

function Ring({ selected }: { selected: boolean }) {
  return (
    <span aria-hidden="true" className={`grid size-[18px] place-items-center rounded-pill border ${selected ? "border-ink" : "border-line-2"}`}>
      <span className={`size-2 rounded-pill ${selected ? "bg-ink" : "bg-transparent"}`} />
    </span>
  );
}

// "Continue as guest" is what the person is doing; "Use my account" is a way out to log in, which brings them straight back here with their
// cart (it is kept in the browser).
function GuestChoice() {
  return (
    <div role="group" aria-label="How do you want to order?" className="flex flex-wrap gap-5 text-[15px]">
      <span className="inline-flex min-h-11 items-center gap-2.5 text-ink">
        <Ring selected />
        Continue as guest
      </span>
      <Link href={`/account/login?next=${encodeURIComponent("/checkout")}`} className="link-draw inline-flex min-h-11 items-center gap-2.5 text-ink-2 focus-visible:focus-ring">
        <Ring selected={false} />
        Use my account
      </Link>
    </div>
  );
}

// What the collection note says about the fee. The number is the API's: nothing is written here until the quote has answered.
export function collectionNote(state: QuoteState): string {
  const call = "We will call you when it is ready to collect.";
  if (state.status !== "ready") return call;
  return `${state.quote.deliveryFee === "0.00" ? "No delivery fee" : `${formatPrice(state.quote.deliveryFee)} delivery fee`}. ${call}`;
}

type CheckoutFormBodyProps = {
  cart: Cart;
  account: CheckoutAccount | null;
  // Called once the order is placed, so the page above can hold still while it moves on.
  onPlaced?: () => void;
};

// The checkout's form and summary (Public-v2-Shopping, "Checkout"), for a cart that has something in it.
export function CheckoutFormBody({ cart, account, onPlaced }: CheckoutFormBodyProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  const asGuest = account === null;
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutValues>({
    resolver: asGuest ? GUEST_RESOLVER : ACCOUNT_RESOLVER,
    // As the design starts: delivery, cash.
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      fulfilmentType: "DELIVERY",
      deliveryAddress: "",
      paymentPreference: "CASH",
      notes: "",
    },
  });
  const fulfilment = useWatch({ control, name: "fulfilmentType" });

  // Both prices are asked for, so the collection note can say what its fee is. The summary shows the one that is chosen.
  const delivery = useQuote(cart, "DELIVERY");
  const collection = useQuote(cart, "COLLECTION");
  const chosen = fulfilment === "DELIVERY" ? delivery.state : collection.state;

  async function onSubmit(values: CheckoutValues) {
    setFormError(undefined);
    const failure = await completeCheckout(values, toQuoteItems(cart), asGuest, {
      place: (request) => placeOrder(request),
      saveOrder: (order) => saveLastOrder(order, browserSessionStorage()),
      onPlaced: () => onPlaced?.(),
      clearCart: () => browserCartStore().clear(),
      goToConfirmation: () => router.push("/checkout/confirmed"),
    });
    if (failure === null) return;

    for (const [field, message] of Object.entries(failure.fieldErrors)) {
      setError(field as CheckoutField, { message });
    }
    setFormError(failure.formError);
    if (failure.unavailable) {
      // A product has gone: ask for the prices again, which flags it in the summary.
      delivery.retry();
      collection.retry();
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8"
    >
      <div className="min-w-0">
        <h2 className={HEADING}>Who the order is for</h2>
        {account ? (
          <p className="mt-[18px] t-body">
            Ordering as <span className="font-medium">{account.fullName}</span> <span className="text-ink-3">({account.email})</span>.
          </p>
        ) : (
          <>
            <div className="mt-[18px] grid grid-cols-2 gap-6 @max-[560px]/page:grid-cols-1 @max-[560px]/page:gap-5">
              <TextField label="Full name" autoComplete="name" placeholder="Your name" error={errors.fullName?.message} {...register("fullName")} />
              <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="07XXXXXXXX" error={errors.phone?.message} {...register("phone")} />
              <div className="col-span-full">
                <TextField label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register("email")} />
              </div>
            </div>
            <div className="mt-3">
              <GuestChoice />
            </div>
          </>
        )}

        <h2 className={`mt-9 ${HEADING}`}>How you want it</h2>
        <ChoicePills
          label="Delivery or collection"
          defaultValue="DELIVERY"
          registration={register("fulfilmentType")}
          options={[
            { value: "DELIVERY", label: "Delivery" },
            { value: "COLLECTION", label: "Collection" },
          ]}
        />
        {fulfilment === "DELIVERY" ? (
          <div className="mt-5">
            <TextAreaField
              label="Delivery address"
              rows={3}
              autoComplete="street-address"
              placeholder="House number, street, town"
              error={errors.deliveryAddress?.message}
              {...register("deliveryAddress")}
            />
          </div>
        ) : (
          <div className="mt-4 rounded-panel bg-green-tint px-[18px] py-3.5 text-[15px] leading-[23px] text-green">{collectionNote(collection.state)}</div>
        )}

        <h2 className={`mt-9 ${HEADING}`}>How you want to pay</h2>
        <p className="mt-2 text-[15px] leading-[23px] text-ink-3">There is no card payment on this site.</p>
        <ChoicePills
          label="Payment preference"
          defaultValue="CASH"
          registration={register("paymentPreference")}
          options={[
            { value: "CASH", label: "Cash" },
            { value: "BANK_TRANSFER", label: "Bank transfer" },
          ]}
        />

        <div className="mt-7">
          <TextAreaField label="Anything we should know?" rows={3} placeholder="Optional" error={errors.notes?.message} {...register("notes")} />
        </div>
      </div>

      <OrderSummary cart={cart} quote={chosen} busy={isSubmitting} formError={formError} />
    </form>
  );
}

// The checkout page's body. The cart comes from this browser. Once the order is placed this holds still on a short line,
// because the cart is cleared at that moment and the page must not flash the empty state on its way out.
export function CheckoutForm({ account }: { account: CheckoutAccount | null }) {
  const cart = useCart();
  const [placed, setPlaced] = useState(false);

  if (placed) {
    return (
      <p role="status" className="t-body text-ink-3">
        Order placed. Opening your confirmation…
      </p>
    );
  }
  if (cart === null) return <CartSkeleton />;
  if (cart.lines.length === 0) return <EmptyCart />;
  return <CheckoutFormBody cart={cart} account={account} onPlaced={() => setPlaced(true)} />;
}
