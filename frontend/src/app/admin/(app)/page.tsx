import type { Metadata } from "next";

import { ActivitySection, AttentionSection, BestSellersSection, HeroLoading, HeroSection, Loading, MoneyFiguresSection, OrderStatusSection, PurchasesSection, SalesByMonthSection, TodaySection } from "@/components/overview-sections";
import { colomboNow } from "@/lib/booking-time";

export const metadata: Metadata = { title: "Overview" };

// The owner's overview (decided with the developer on 2026-11-23): the greeting and how many things need her, straight under it the money (this
// month's sales, what was received, what is still to collect) so her revenue is in the first screen, then each kind of thing that needs her
// now, then today and where the orders stand, then sales month by month, what sold best, how busy the weeks have been and what she spent on
// raw materials. Every part is read and drawn on its own, so a slow or failed part never holds up or hides the others. No profit or cost
// figure appears anywhere (rules R5 and R6).
export default async function OverviewPage() {
  const now = colomboNow(new Date());
  const current = now.date.slice(0, 7);

  return (
    <div className="flex flex-col gap-5">
      <HeroLoading>
        <HeroSection date={now.date} minutes={now.minutes} />
      </HeroLoading>

      <Loading title="Sales this month" height={140}>
        <MoneyFiguresSection />
      </Loading>

      <Loading title="Needs you now" height={220}>
        <AttentionSection date={now.date} />
      </Loading>

      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-5 @max-[900px]/page:grid-cols-1">
        <Loading title="Today" height={120}>
          <TodaySection date={now.date} />
        </Loading>
        <Loading title="Where your orders stand" height={120}>
          <OrderStatusSection />
        </Loading>
      </div>

      <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] items-start gap-5 @max-[1100px]/page:grid-cols-1">
        <Loading title="Sales by month" height={260}>
          <SalesByMonthSection current={current} />
        </Loading>
        <Loading title="Best sellers" height={260}>
          <BestSellersSection />
        </Loading>
      </div>

      <div className="grid grid-cols-2 items-start gap-5 @max-[1100px]/page:grid-cols-1">
        <Loading title="How busy you have been" height={260}>
          <ActivitySection />
        </Loading>
        <Loading title="What you spent on raw materials" height={260}>
          <PurchasesSection current={current} />
        </Loading>
      </div>
    </div>
  );
}
