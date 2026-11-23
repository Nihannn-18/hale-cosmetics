import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { axisWords, niceMax } from "@/lib/overview-data";

// The dashboard's charts (decided with the developer on 2026-11-23): plain HTML and CSS drawn on the server, so they cost no script and no
// dependency, and their words stay a real size at any width. Each carries its figures as real text too: an image label that says
// what it shows and a table for a screen reader, so nothing is only in the picture. The bars grow in 700 ms, and for reduced motion they are
// simply there. Heights are only geometry: no money is added up here (rule R7), and every amount a person reads comes from the API's text.

export type ColumnSeries = { key: string; label: string; swatch: string };

// One column of a chart: its label under the axis, one value for each series (in the series' order), what it says when it is pointed at,
// and whether it is the current period or one still to come.
export type Column = { key: string; label: string; values: number[]; words: string; state?: "current" | "future" };

const TICKS = [0, 1, 2, 3, 4];

// A chart of columns, stacked (the bars of the series one on top of the other) or grouped (the series side by side), drawn in HTML and CSS so
// its words are real text at their real size at any width (an SVG that scales down shrinks its labels with it). `table` is the same figures as
// rows of words, for a screen reader.
export function ColumnChart({
  label,
  series,
  columns,
  mode,
  table,
}: {
  label: string;
  series: ColumnSeries[];
  columns: Column[];
  mode: "stacked" | "grouped";
  table: { caption: string; heads: string[]; rows: string[][] };
}) {
  const tallest = Math.max(0, ...columns.map((column) => (mode === "stacked" ? column.values.reduce((sum, value) => sum + value, 0) : Math.max(0, ...column.values))));
  const top = niceMax(tallest);
  const percent = (value: number) => `${(value / top) * 100}%`;

  return (
    <div>
      <div role="img" aria-label={label} className="pl-9">
        <div className="relative h-[200px] @max-[560px]/page:h-[170px]">
          {TICKS.map((step) => (
            <div key={step} className={`absolute inset-x-0 border-t ${step === 0 ? "border-line-2" : "border-line-soft"}`} style={{ bottom: `${step * 25}%` }}>
              <span className="absolute right-full top-0 mr-2 -translate-y-1/2 text-[11px] leading-none tabular-nums text-ink-3">{axisWords((top / 4) * step)}</span>
            </div>
          ))}
          <div className="absolute inset-0 flex">
            {columns.map((column, index) => {
              const future = column.state === "future";
              return (
                <div key={column.key} data-column={column.key} data-state={column.state ?? "past"} title={column.words} className="relative flex h-full min-w-0 flex-1 items-end justify-center px-0.5">
                  {column.state === "current" ? <div aria-hidden="true" className="absolute inset-x-0.5 inset-y-0 rounded-[6px] bg-fern-tint" /> : null}
                  {!future ? (
                    <div
                      className={`relative flex h-full ${mode === "stacked" ? "w-[60%] max-w-[34px] flex-col-reverse" : "w-[78%] max-w-[34px] items-end gap-px"}`}
                      style={{ "--i": index } as CSSProperties}
                    >
                      {column.values.map((value, seriesIndex) =>
                        value > 0 ? (
                          <div
                            key={series[seriesIndex].key}
                            className={`chart-grow ${mode === "stacked" ? "w-full" : "flex-1"} ${seriesIndex === column.values.length - 1 || mode === "grouped" ? "rounded-t-[3px]" : ""} ${series[seriesIndex].swatch}`}
                            style={{ height: percent(value) }}
                          />
                        ) : null,
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-2 flex">
          {columns.map((column) => (
            <div key={column.key} className={`min-w-0 flex-1 truncate text-center text-[12px] leading-4 @max-[560px]/page:text-[11px] ${column.state === "current" ? "font-semibold text-ink" : "text-ink-3"}`}>
              {column.label}
            </div>
          ))}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2">
        {series.map((entry) => (
          <li key={entry.key} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`size-2.5 rounded-[3px] ${entry.swatch}`} />
            {entry.label}
          </li>
        ))}
      </ul>
      {/* The table is inside a box that is hidden: a table with sr-only on itself ignores its 1 px width and widens the page. */}
      <div className="sr-only">
        <table>
          <caption>{table.caption}</caption>
          <thead>
            <tr>
              {table.heads.map((head) => (
                <th key={head} scope="col">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, index) => (index === 0 ? <th key={cell} scope="row">{cell}</th> : <td key={index}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---- a ranked list with bars --------------------------------------------------------------------------------------------------------

export type RankedRow = { key: string; name: string; chip: ReactNode; detail: string; amount: string; share: number; fill: string };

// A short ranked list: the name, what kind it is, how many, the amount (the API's own text), and a bar as long as its share of the biggest.
export function RankedBars({ rows }: { rows: RankedRow[] }) {
  return (
    <ol className="divide-y divide-line-soft">
      {rows.map((row, index) => (
        <li key={row.key} className="px-[18px] py-3">
          <div className="flex items-baseline gap-3">
            <span aria-hidden="true" className="w-4 flex-none text-[13px] font-semibold text-ink-3">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{row.name}</span>
            <span className="flex-none text-[15px] font-semibold tabular-nums">{row.amount}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2.5 pl-7">
            <span className="flex-none">{row.chip}</span>
            <span className="text-[13px] text-ink-3">{row.detail}</span>
          </div>
          <div aria-hidden="true" className="mt-2 ml-7 h-1.5 overflow-hidden rounded-pill bg-paper-3">
            <div className={`chart-extend h-full rounded-pill ${row.fill}`} style={{ width: `${Math.max(2, Math.round(row.share * 100))}%`, "--i": index } as CSSProperties} />
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---- one bar in segments ------------------------------------------------------------------------------------------------------------

export type Segment = { key: string; label: string; count: number; fill: string; href: string };

// A single bar cut into segments, as long as each one's count, with a legend of links under it (each goes to that status's orders).
export function SegmentBar({ label, segments }: { label: string; segments: Segment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  return (
    <div>
      <div role="img" aria-label={label} className="flex h-3.5 gap-0.5 overflow-hidden rounded-pill bg-paper-3">
        {total > 0
          ? segments
              .filter((segment) => segment.count > 0)
              .map((segment, index) => (
                <div
                  key={segment.key}
                  className={`chart-extend h-full first:rounded-l-pill last:rounded-r-pill ${segment.fill}`}
                  style={{ flexGrow: segment.count, flexBasis: 0, "--i": index } as CSSProperties}
                />
              ))
          : null}
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-x-4 gap-y-3 @max-[560px]/page:grid-cols-2">
        {segments.map((segment) => (
          <li key={segment.key}>
            <Link href={segment.href} className="group block rounded-card focus-visible:focus-ring pointer-coarse:min-h-11">
              <span className="flex items-center gap-2 text-[13px] text-ink-3">
                <span aria-hidden="true" className={`size-2.5 rounded-[3px] ${segment.fill}`} />
                {segment.label}
              </span>
              <span className="mt-0.5 block text-[22px] font-light leading-7 tracking-[-0.01em] text-ink group-hover:underline">{segment.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
