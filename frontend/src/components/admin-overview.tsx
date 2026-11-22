import Link from "next/link";
import type { ReactNode } from "react";

import { StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import type { AdminAppointmentRow } from "@/lib/admin-appointments";
import type { RawMaterial } from "@/lib/inventory";
import { askedFor, attentionTiles, lowStockLine, todayHeading, type Summary, type TileTone, type TodayRow } from "@/lib/overview";

// The colour of a tile's number in the board: amber for what waits on the owner, clay for what is running low, plain for the rest.
const NUMBER: Record<TileTone, string> = { amber: "text-amber", plain: "text-ink", clay: "text-clay" };

// Every other card here is this: a white box with a hairline, a heading row and what it holds.
function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line-1 bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-line-1 px-[18px] py-4">
        <h2 className="text-[16px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const LINK = "link-draw inline-flex items-center focus-visible:focus-ring pointer-coarse:min-h-11";

// The board's table is denser than the shared one: 14 px words (on the table) and 14 px of padding in each cell, which is what lets five
// columns fit the card beside today's. The padding is only tightened from 900 px of the page, where the rows are rows; below it they stack and the
// table's own stacked padding applies.
const DENSE = "@min-[900px]/page:px-3.5! @min-[900px]/page:first:pl-3.5! @min-[900px]/page:last:pr-3.5!";

// How many requests the card lists; the rest are on the Appointments page behind "All appointments".
const WAITING_SHOWN = 5;

// The Overview of the dashboard (Admin-v2-Core): five tiles, each going to the page that has what it counts; the requests that wait for
// the owner, with a way to the whole list; today's confirmed appointments; and what needs attention. The tiles' numbers are the API's own
// counts. The lists are read separately; if one of them could not be loaded (null) it says so and the rest still shows. Only confirmed
// appointments are on the calendar (a request is not a booking until the owner confirms it, rule R2), so that is all today's card can
// show. "Needs attention" lists what this page has data for, the materials at or below their minimum; the board's other two lines (an
// invoice unpaid for 21 days, a product out of stock but still in the shop) need figures the Overview is not sent. No profit or cost figure
// appears anywhere (rule R6).
export function AdminOverview({
  summary,
  todayDate,
  waiting,
  today,
  lowStock,
}: {
  summary: Summary;
  todayDate: string;
  waiting: AdminAppointmentRow[] | null;
  today: TodayRow[] | null;
  lowStock: RawMaterial[] | null;
}) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-3.5 @max-[1240px]/page:grid-cols-3 @max-[560px]/page:grid-cols-2">
        {attentionTiles(summary).map((tile) => (
          <Link
            key={tile.key}
            href={tile.href}
            className="press block rounded-card border border-line-1 bg-paper px-[18px] py-4 transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring"
          >
            <div className="text-[12px] font-semibold tracking-[0.03em] text-ink-3">{tile.label}</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={`text-[32px] font-light leading-9 tracking-[-0.02em] ${NUMBER[tile.tone]}`}>{tile.count}</span>
              {tile.unit ? <span className="text-[13px] text-ink-3">{tile.unit}</span> : null}
            </div>
            <div className="mt-1.5 text-[13px] leading-[19px] text-ink-3">{tile.note}</div>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-5 @max-[900px]/page:grid-cols-1">
        <Card
          title="Awaiting confirmation"
          action={
            <Link
              href="/admin/appointments"
              className="press inline-flex h-8 items-center rounded-pill border border-line-1 bg-paper px-3.5 text-[13px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring pointer-coarse:min-h-11"
            >
              All appointments
            </Link>
          }
        >
          {waiting === null ? (
            <p className="px-[18px] py-7 text-center text-[14px] text-ink-3">We could not load the requests.</p>
          ) : waiting.length === 0 ? (
            <p className="px-[18px] py-7 text-center text-[14px] text-ink-3">No requests are waiting for you.</p>
          ) : (
            <Table className="text-[14px]!">
              <THead>
                <tr>
                  <Th className={DENSE}>Reference</Th>
                  <Th className={DENSE}>Customer</Th>
                  <Th className={DENSE}>Service</Th>
                  <Th className={DENSE}>Asked for</Th>
                  <Th className={DENSE}>Status</Th>
                </tr>
              </THead>
              <TBody>
                {waiting.slice(0, WAITING_SHOWN).map((row) => (
                  <Tr key={row.id}>
                    <Td className={`${DENSE} whitespace-nowrap font-ref text-[13px]`}>
                      <Link href={`/admin/appointments/${row.id}`} className={LINK}>
                        {row.refNo}
                      </Link>
                    </Td>
                    <Td className={DENSE}>{row.customerName}</Td>
                    <Td className={`${DENSE} text-ink-2`}>{row.serviceName ?? "Consultation"}</Td>
                    <Td className={`${DENSE} whitespace-nowrap text-ink-3`}>{askedFor(row.requestedStart)}</Td>
                    <Td className={DENSE}>
                      <StatusChip kind="appointment" status={row.status} size="sm" />
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>

        <div className="flex flex-col gap-5">
          <Card title={todayHeading(todayDate)}>
            {today === null ? (
              <p className="px-[18px] py-7 text-center text-[14px] text-ink-3">We could not load today&apos;s appointments.</p>
            ) : today.length === 0 ? (
              <p className="px-[18px] py-7 text-center text-[14px] text-ink-3">Nothing booked today.</p>
            ) : (
              <ul className="py-1.5">
                {today.map((row) => (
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

          <Card title="Needs attention">
            {lowStock === null ? (
              <p className="px-[18px] py-7 text-center text-[14px] text-ink-3">We could not load the low stock list.</p>
            ) : lowStock.length === 0 ? (
              <p className="px-[18px] py-7 text-center text-[14px] text-ink-3">Nothing needs your attention.</p>
            ) : (
              <ul className="py-1.5">
                {lowStock.map((material) => (
                  <li key={material.id} className="flex items-start gap-3 px-[18px] py-[11px]">
                    <span aria-hidden="true" className="mt-1.5 size-2 flex-none rounded-pill bg-clay" />
                    <span className="min-w-0 flex-1 text-[14px] leading-[21px] text-ink-2">
                      {material.name} is at or below its minimum: {lowStockLine(material)}.
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
