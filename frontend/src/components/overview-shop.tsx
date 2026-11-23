import Link from "next/link";

import { AdminCard as Card } from "@/components/admin-card";
import { ColumnChart, SegmentBar, type Column } from "@/components/charts";
import { StatusChip } from "@/components/ui/status-chip";
import { ordersHref } from "@/lib/admin-orders";
import { todayHeading, type TodayRow } from "@/lib/overview";
import { weekLabel, type Activity, type OrderStatusCounts } from "@/lib/overview-data";

// The Overview's picture of the shop (decided with the developer on 2026-11-23): today's confirmed appointments, how busy the weeks have been,
// and where the orders stand. Only confirmed appointments are on the calendar (a request is not a booking until the owner confirms it, rule R2).
// Counts only: there is no profit or cost figure (rule R6).

const QUIET = "px-[18px] py-7 text-center text-[14px] text-ink-3";

export function TodayCard({ date, rows }: { date: string; rows: TodayRow[] | null }) {
  return (
    <Card
      title={todayHeading(date)}
      action={
        <Link
          href="/admin/calendar"
          className="press inline-flex h-8 items-center rounded-pill border border-line-1 bg-paper px-3.5 text-[13px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring pointer-coarse:min-h-11"
        >
          Calendar
        </Link>
      }
    >
      {rows === null ? (
        <p className={QUIET}>We could not load today&apos;s appointments.</p>
      ) : rows.length === 0 ? (
        <p className={QUIET}>Nothing booked today.</p>
      ) : (
        <ul className="py-1.5">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/appointments/${row.id}`}
                className="flex items-center gap-3.5 px-[18px] py-[11px] transition-colors duration-(--t-state) ease-linear hover:bg-paper-2 focus-visible:focus-ring pointer-coarse:min-h-11"
              >
                <span className="w-[52px] flex-none font-ref text-[13px] text-ink-2">{row.time}</span>
                <span className="min-w-0 flex-1 text-[14px]">
                  {row.who} · <span className="text-ink-3">{row.what}</span>
                </span>
                <StatusChip kind="appointment" status={row.status} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// Orders placed and appointments held, week by week.
export function ActivityCard({ activity }: { activity: Activity }) {
  const last = activity.weeks.length - 1;
  const columns: Column[] = activity.weeks.map((week, index) => ({
    key: week.weekStart,
    label: weekLabel(week.weekStart),
    values: [week.orders, week.appointments],
    words: `Week of ${weekLabel(week.weekStart)}: ${week.orders} ${week.orders === 1 ? "order" : "orders"}, ${week.appointments} ${week.appointments === 1 ? "appointment" : "appointments"}`,
    state: index === last ? "current" : undefined,
  }));

  return (
    <Card title="How busy you have been" note={`Last ${activity.weeks.length} weeks`}>
      <div className="px-[18px] py-4">
        <ColumnChart
          label={`Orders placed and appointments held in each of the last ${activity.weeks.length} weeks`}
          mode="grouped"
          series={[
            { key: "orders", label: "Orders placed", swatch: "bg-fern" },
            { key: "appointments", label: "Appointments held", swatch: "bg-fern-2" },
          ]}
          columns={columns}
          table={{
            caption: "Orders placed and appointments held, by week",
            heads: ["Week starting", "Orders placed", "Appointments held"],
            rows: activity.weeks.map((week) => [weekLabel(week.weekStart), String(week.orders), String(week.appointments)]),
          }}
        />
      </div>
    </Card>
  );
}

// Where the orders stand: every open order, and the finished ones of the last 30 days.
export function OrderStatusCard({ status }: { status: OrderStatusCounts }) {
  const segments = [
    { key: "placed", label: "Placed", count: status.placed, fill: "bg-amber", href: ordersHref({ status: "PLACED" }) },
    { key: "confirmed", label: "Confirmed", count: status.confirmed, fill: "bg-fern-2", href: ordersHref({ status: "CONFIRMED" }) },
    { key: "ready", label: "Ready", count: status.ready, fill: "bg-fern", href: ordersHref({ status: "READY" }) },
    { key: "dispatched", label: "Dispatched", count: status.dispatched, fill: "bg-ink-3", href: ordersHref({ status: "DISPATCHED" }) },
    { key: "completed", label: "Completed", count: status.completed, fill: "bg-green", href: ordersHref({ status: "COMPLETED" }) },
    { key: "cancelled", label: "Cancelled", count: status.cancelled, fill: "bg-clay", href: ordersHref({ status: "CANCELLED" }) },
  ];
  const open = status.placed + status.confirmed + status.ready + status.dispatched;

  return (
    <Card title="Where your orders stand" note={`Finished: last ${status.finishedDays} days`}>
      <div className="px-[18px] py-5">
        <SegmentBar label={`${open} orders open; ${status.completed} completed and ${status.cancelled} cancelled in the last ${status.finishedDays} days`} segments={segments} />
      </div>
    </Card>
  );
}
