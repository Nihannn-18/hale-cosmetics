import Link from "next/link";
import type { ReactNode } from "react";

import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import type { RawMaterial } from "@/lib/inventory";
import { attentionTiles, lowStockLine, type Summary, type TileTone, type TodayRow } from "@/lib/overview";

const SECTION = "border-b border-espresso-900/12 pb-3 text-[11px] uppercase tracking-[0.18em] text-espresso-900/68";
const ROW = "border-b border-espresso-900/8 py-4";

// The colour of a tile's number in the design: gold for what waits on the owner, plain for new orders, clay for what is running low,
// and green for what is already settled.
const NUMBER: Record<TileTone, string> = {
  gold: "text-champagne-900",
  plain: "text-espresso-900",
  clay: "text-clay-700",
  forest: "text-forest-700",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className={SECTION}>{title}</div>
      {children}
    </div>
  );
}

// The Overview of the dashboard design: "Needs your attention" with five tiles in one box, each going to the page that has what it
// counts, then Today's appointments and Low stock side by side. The tiles' numbers are the API's own counts, and the two lists are
// read from the calendar and the low-stock list; if one of them could not be loaded (null) it says so and the rest still shows.
// Only confirmed appointments are on the calendar (a request is not a booking until the owner confirms it, rule R2), so that is
// all the list can show, though the design draws a request in it too. No profit or cost figure appears anywhere (rule R6).
export function AdminOverview({ summary, today, lowStock }: { summary: Summary; today: TodayRow[] | null; lowStock: RawMaterial[] | null }) {
  return (
    <div>
      <h2 className="font-display text-[length:clamp(26px,3vw,36px)] font-light">Needs your attention</h2>

      {/* One box with hairlines between the tiles. The lines are the tiles' own right and bottom borders, and the grid is pulled 1px
          out of the box on those two sides so the box clips the outer ones: when the tiles wrap, an empty place stays empty instead
          of showing a block of the line's colour. */}
      <div className="mt-6 overflow-hidden rounded-[4px] border border-espresso-900/12">
        <div className="-mb-px -mr-px grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
          {attentionTiles(summary).map((tile) => (
            <Link
              key={tile.key}
              href={tile.href}
              className="border-b border-r border-espresso-900/12 bg-ivory px-5 py-[22px] text-left transition-colors duration-(--motion-micro) ease-hale hover:bg-sand-50"
            >
              <div className="text-[11px] uppercase tracking-[0.14em] text-espresso-900/68">{tile.label}</div>
              <div className={`mt-[10px] font-display text-[40px] font-light ${NUMBER[tile.tone]}`}>{tile.count}</div>
              <div className="mt-[6px] text-[12px] text-espresso-900/68">{tile.note}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-[34px] grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-7">
        <Section title="Today's appointments">
          {today === null ? (
            <p className="mt-4 text-[14px] text-espresso-900/68">We could not load today&apos;s appointments.</p>
          ) : today.length === 0 ? (
            <p className="mt-4 text-[14px] text-espresso-900/68">Nothing is booked for today.</p>
          ) : (
            today.map((row) => (
              <Link
                key={row.id}
                href={`/admin/appointments/${row.id}`}
                className={`${ROW} flex items-center justify-between gap-4 transition-colors duration-(--motion-micro) ease-hale hover:bg-sand-50`}
              >
                <div className="min-w-0">
                  <div className="text-[15px]">{row.who}</div>
                  <div className="mt-1 text-[12px] text-espresso-900/68">{row.what}</div>
                </div>
                <div className="whitespace-nowrap text-right">
                  <div className="text-[14px]">{row.time}</div>
                  <div className="mt-[6px]">
                    <AppointmentStatusBadge status={row.status} variant="small" />
                  </div>
                </div>
              </Link>
            ))
          )}
        </Section>

        <Section title="Low stock — raw materials">
          {lowStock === null ? (
            <p className="mt-4 text-[14px] text-espresso-900/68">We could not load the low stock list.</p>
          ) : lowStock.length === 0 ? (
            <p className="mt-4 text-[14px] text-espresso-900/68">Nothing is running low.</p>
          ) : (
            lowStock.map((material) => (
              <div key={material.id} className={`${ROW} flex items-baseline justify-between gap-4`}>
                <div className="min-w-0 text-[15px]">{material.name}</div>
                <div className="whitespace-nowrap text-[13px] text-clay-700">{lowStockLine(material)}</div>
              </div>
            ))
          )}
        </Section>
      </div>
    </div>
  );
}
