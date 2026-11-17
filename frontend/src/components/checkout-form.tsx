"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";

import { CartSkeleton, EmptyCart } from "@/components/cart-content";
import { OrderSummary } from "@/components/order-summary";
import { TextField } from "@/components/text-field";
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

const SECTION_HEADING =
  "border-b border-hairline pb-3 text-[11px] font-normal uppercase tracking-[0.18em] text-espresso-900/45";

// The two radio-like choices from the design: Delivery or Collection, Cash on delivery or Bank transfer. They are real
// radio buttons (so the keyboard and screen readers work as they should) drawn as the design's cards.
function ChoiceCards({
  headingId,
  options,
  defaultValue,
  registration,
}: {
  headingId: string;
  options: { value: string; label: string; note: ReactNode }[];
  // The choice that is selected to begin with. It is written on the radio itself (defaultChecked), so it is right from
  // the first paint and does not wait for the form library to set it after the page loads.
  defaultValue: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div role="radiogroup" aria-labelledby={headingId} className="mt-5 flex flex-wrap gap-3">
      {options.map((option) => (
        <label
          key={option.value}
          className="flex-[1_1_200px] cursor-pointer rounded-md border border-espresso-900/18 px-[18px] py-4 text-left transition-colors duration-(--motion-micro) ease-hale has-[:checked]:border-champagne-500 has-[:checked]:bg-sand-75 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne-700"
        >
          <input type="radio" value={option.value} defaultChecked={option.value === defaultValue} className="sr-only" {...registration} />
          <span className="block text-[15px]">{option.label}</span>
          <span className="mt-[5px] block text-[12px] text-espresso-900/58">{option.note}</span>
        </label>
      ))}
    </div>
  );
}

function Ring({ selected }: { selected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-[18px] place-items-center rounded-full border ${selected ? "border-espresso-900" : "border-espresso-900/35"}`}
    >
      <span className={`size-2 rounded-full ${selected ? "bg-espresso-900" : "bg-transparent"}`} />
    </span>
  );
}

// "Continue as guest" is what the person is doing; "Use my account" is a way out to log in, which brings them straight
// back here with their cart (it is kept in the browser).
function GuestChoice() {
  return (
    <div role="group" aria-label="How do you want to order?" className="flex flex-wrap gap-5 text-[14px]">
      <span className="inline-flex min-h-11 items-center gap-[10px]">
        <Ring selected />
        Continue as guest
      </span>
      <Link
        href={`/account/login?next=${encodeURIComponent("/checkout")}`}
        className="inline-flex min-h-11 items-center gap-[10px] transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-700"
      >
        <Ring selected={false} />
        Use my account
      </Link>
    </div>
  );
}

// What the Delivery and Collection cards say about the fee. The numbers are the API's: nothing is written here, and
// nothing is shown until the quote has answered.
function feeNote(state: QuoteState): ReactNode {
  if (state.status === "ready") {
    return state.quote.deliveryFee === "0.00" ? "No delivery fee" : `${formatPrice(state.quote.deliveryFee)} delivery fee`;
  }
  return state.status === "error" ? "" : "Working out the fee…";
}

type CheckoutFormBodyProps = {
  cart: Cart;
  account: CheckoutAccount | null;
  // Called once the order is placed, so the page above can hold still while it moves on.
  onPlaced?: () => void;
};

// The checkout page's form and summary, for a cart that has something in it.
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
    // As the design starts: delivery, cash on delivery.
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      fulfilmentType: "DELIVERY",
      deliveryAddress: "",
      paymentPreference: "CASH",
    },
  });
  const fulfilment = useWatch({ control, name: "fulfilmentType" });
  const payment = useWatch({ control, name: "paymentPreference" });

  // Both prices are asked for, so each card can say what its fee is. The summary shows the one that is chosen.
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
      className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-start gap-[clamp(28px,4vw,60px)]"
    >
      <div className="grid min-w-0 gap-[34px]">
        <section>
          <h2 id="contact-heading" className={SECTION_HEADING}>
            1 — Contact
          </h2>
          {account ? (
            <p className="mt-5 text-[15px] leading-[1.7]">
              Ordering as <span className="font-medium">{account.fullName}</span>{" "}
              <span className="text-espresso-900/55">({account.email})</span>.
            </p>
          ) : (
            <div className="mt-5 grid gap-5">
              <TextField label="Full name" autoComplete="name" placeholder="Nethmi Perera" error={errors.fullName?.message} {...register("fullName")} />
              <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="07x xxx xxxx" error={errors.phone?.message} {...register("phone")} />
              <TextField label="Email" type="email" autoComplete="email" placeholder="you@example.lk" error={errors.email?.message} {...register("email")} />
              <GuestChoice />
            </div>
          )}
        </section>

        <section>
          <h2 id="fulfilment-heading" className={SECTION_HEADING}>
            2 — Delivery or collection
          </h2>
          <ChoiceCards
            headingId="fulfilment-heading"
            defaultValue="DELIVERY"
            registration={register("fulfilmentType")}
            options={[
              { value: "DELIVERY", label: "Delivery", note: feeNote(delivery.state) },
              { value: "COLLECTION", label: "Collection", note: feeNote(collection.state) },
            ]}
          />
          {fulfilment === "DELIVERY" ? (
            <div className="mt-[22px]">
              <TextField
                label="Address"
                autoComplete="street-address"
                placeholder="Street, city"
                error={errors.deliveryAddress?.message}
                {...register("deliveryAddress")}
              />
            </div>
          ) : null}
        </section>

        <section>
          <h2 id="payment-heading" className={SECTION_HEADING}>
            3 — Payment
          </h2>
          <ChoiceCards
            headingId="payment-heading"
            defaultValue="CASH"
            registration={register("paymentPreference")}
            options={[
              { value: "CASH", label: "Cash on delivery", note: "Pay the courier or at collection" },
              { value: "BANK_TRANSFER", label: "Bank transfer", note: "Details sent with your confirmation" },
            ]}
          />
        </section>
      </div>

      <OrderSummary
        cart={cart}
        quote={chosen}
        fulfilmentLabel={fulfilment === "DELIVERY" ? "Delivery" : "Collection"}
        paymentLabel={payment === "CASH" ? "Cash on delivery" : "Bank transfer"}
        busy={isSubmitting}
        formError={formError}
      />
    </form>
  );
}

// The checkout page's body. The cart comes from this browser. Once the order is placed this holds still on a short line,
// because the cart is cleared at that moment and the page must not flash "Your cart is empty" on its way out.
export function CheckoutForm({ account }: { account: CheckoutAccount | null }) {
  const cart = useCart();
  const [placed, setPlaced] = useState(false);

  if (placed) {
    return (
      <p role="status" className="text-[15px] text-espresso-900/68">
        Order placed. Opening your confirmation…
      </p>
    );
  }
  if (cart === null) return <CartSkeleton />;
  if (cart.lines.length === 0) return <EmptyCart />;
  return <CheckoutFormBody cart={cart} account={account} onPlaced={() => setPlaced(true)} />;
}
