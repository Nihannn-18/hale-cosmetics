import { PillButton } from "@/components/ui/pill-button";

// A product that is not there, or not for sale any more (Public-v2-Shopping, "Product" with no product). The page's status is 404; this is
// what the customer sees in the place where the product would have been.
export default function ProductNotFound() {
  return (
    <div className="flex flex-col items-center gap-3.5 rounded-card border border-line-1 px-8 py-24 text-center font-ui">
      <h1 className="text-[28px] font-medium leading-[1.2] tracking-[-0.015em]">We could not find that product</h1>
      <p className="max-w-[440px] t-body text-ink-3">It may have been taken off the shop. Everything we sell is on the shop page.</p>
      <div className="mt-2.5">
        <PillButton href="/shop">Back to the shop</PillButton>
      </div>
    </div>
  );
}
