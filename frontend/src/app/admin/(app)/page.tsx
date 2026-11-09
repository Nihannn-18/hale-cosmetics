import type { Metadata } from "next";

export const metadata: Metadata = { title: "Overview" };

// The overview with its attention tiles is built last (requirement A17, phase 6), when orders, appointments, stock
// and invoices exist to count. Until then this page only says so, rather than showing numbers that are not real.
export default function OverviewPage() {
  return (
    <div className="max-w-[52ch]">
      <h1 className="font-display text-[length:clamp(26px,3vw,36px)] font-light">Welcome back</h1>
      <p className="mt-3 text-[15px] leading-[1.7] text-espresso-900/68">
        Your dashboard is being built one part at a time. The overview of what needs your attention appears here once
        orders, appointments and stock are in.
      </p>
    </div>
  );
}
