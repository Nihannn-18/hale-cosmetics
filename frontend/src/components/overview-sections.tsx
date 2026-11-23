import { Suspense, type ReactNode } from "react";

import { AdminCard as Card } from "@/components/admin-card";
import { AttentionCards, OverviewHero } from "@/components/overview-attention";
import { BestSellersCard, CardUnavailable, MoneyFigures, PurchasesCard, SalesByMonthCard } from "@/components/overview-money";
import { ActivityCard, OrderStatusCard, TodayCard } from "@/components/overview-shop";
import { Skeleton } from "@/components/ui/states";
import {
  loadAdminActivity,
  loadAdminAttention,
  loadAdminBestSellers,
  loadAdminCalendar,
  loadAdminOrderStatus,
  loadAdminResources,
  loadAdminSales,
  loadAdminYear,
} from "@/lib/admin-load";
import { viewRange } from "@/lib/calendar";
import { todayRows } from "@/lib/overview";

// The Overview's parts, each read on its own and drawn on its own (decided with the developer on 2026-11-23): the page streams in as each answer
// arrives, a slow figure never holds up the rest, and one that cannot be loaded says so in its own card while the others still show.

function CardSkeleton({ title, height }: { title: string; height: number }) {
  return (
    <div aria-busy="true">
      <Card title={title}>
        <div className="px-[18px] py-4">
          <Skeleton block className="w-full" />
          <span className="mt-3 block" style={{ height }}>
            <Skeleton block className="h-full w-full" />
          </span>
        </div>
      </Card>
    </div>
  );
}

export function Loading({ title, height = 200, children }: { title: string; height?: number; children: ReactNode }) {
  return <Suspense fallback={<CardSkeleton title={title} height={height} />}>{children}</Suspense>;
}

export function HeroLoading({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[132px] rounded-card bg-fern-tint" />}>{children}</Suspense>
  );
}

export async function HeroSection({ date, minutes }: { date: string; minutes: number }) {
  const attention = await loadAdminAttention();
  return <OverviewHero attention={attention.status === "ready" ? attention.attention : null} date={date} minutes={minutes} />;
}

export async function AttentionSection({ date }: { date: string }) {
  const attention = await loadAdminAttention();
  return <AttentionCards attention={attention.status === "ready" ? attention.attention : null} date={date} />;
}

export async function TodaySection({ date }: { date: string }) {
  const range = viewRange("day", date);
  const [calendar, resources] = await Promise.all([loadAdminCalendar(range.from, range.to), loadAdminResources()]);
  return <TodayCard date={date} rows={calendar.status === "ready" ? todayRows(calendar.entries, resources.status === "ready" ? resources.resources : []) : null} />;
}

export async function OrderStatusSection() {
  const loaded = await loadAdminOrderStatus();
  return loaded.status === "ready" ? <OrderStatusCard status={loaded.counts} /> : <CardUnavailable title="Where your orders stand" what="the orders" />;
}

export async function MoneyFiguresSection() {
  const [sales, attention] = await Promise.all([loadAdminSales(), loadAdminAttention()]);
  if (sales.status !== "ready") return <CardUnavailable title="Sales this month" what="the sales" />;
  const unpaid = attention.status === "ready" ? attention.attention.unpaidInvoices : null;
  return <MoneyFigures sales={sales.sales} outstanding={unpaid ? unpaid.amountOutstanding : null} unpaidCount={unpaid ? unpaid.count : null} />;
}

export async function SalesByMonthSection({ current }: { current: string }) {
  const sales = await loadAdminSales();
  return sales.status === "ready" ? <SalesByMonthCard sales={sales.sales} current={current} /> : <CardUnavailable title="Sales by month" what="the sales" />;
}

export async function BestSellersSection() {
  const best = await loadAdminBestSellers();
  return best.status === "ready" ? <BestSellersCard best={best.best} /> : <CardUnavailable title="Best sellers" what="the best sellers" />;
}

export async function ActivitySection() {
  const activity = await loadAdminActivity();
  return activity.status === "ready" ? <ActivityCard activity={activity.activity} /> : <CardUnavailable title="How busy you have been" what="the weeks" />;
}

export async function PurchasesSection({ current }: { current: string }) {
  const report = await loadAdminYear(current.slice(0, 4));
  return report.status === "ready" ? <PurchasesCard report={report.report} current={current} /> : <CardUnavailable title="What you spent on raw materials" what="the purchases" />;
}
