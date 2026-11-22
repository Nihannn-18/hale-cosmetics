import { PillButton } from "@/components/ui/pill-button";
import { TextLink } from "@/components/ui/text-link";

// The 404 of the v2 design (Public-v2-Shopping, "404"): centred and quiet, with the shop first, then Home, then Track an order.
export function NotFoundContent() {
  return (
    <div className="mx-auto max-w-[760px] px-6 py-[72px] text-center font-ui">
      <div className="text-[15px] font-medium tracking-[0.08em] text-ink-3">404</div>
      <h1 className="mt-[18px] text-[clamp(34px,4.1vw,58px)] font-medium leading-[1.14] tracking-[-0.02em]">This page does not exist</h1>
      <p className="mx-auto mt-[18px] max-w-[440px] text-[17px] font-light leading-[27px] text-ink-2">
        The link may be old, or the page may have been taken down. Everything we sell and every treatment we offer is one click away.
      </p>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <PillButton href="/shop">Shop skincare</PillButton>
        <TextLink href="/">Home</TextLink>
        <PillButton href="/track" tone="outline">
          Track an order
        </PillButton>
      </div>
    </div>
  );
}
