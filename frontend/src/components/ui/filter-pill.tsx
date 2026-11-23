import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// The one filter pill (Handover, "The one pill treatment"): every filter that sits on a white ground is this control, whether it
// sorts the shop by category, a list by status or type, a calendar by view, or a report by month. Chosen: an ink fill with a white
// label, so the choice never depends on a hairline being visible (18.88 to 1 against the page). Not chosen: white with a quiet label and
// a 1 px line that turns ink on hover. 34 px high, 38 px for the shop's categories, and 44 px on a touch screen.
type Shared = {
  selected: boolean;
  // How many are in this view. On the ink pill it is the label at 60 percent opacity; on a white pill the quieter ink-3, because the label's ink-2
  // at 60 percent would be about 3.4 to 1 on white and a muted word must hold 4.5 to 1 (axe found it on the products list).
  count?: number;
  size?: "default" | "category";
  children: ReactNode;
};

type AsButton = Shared & Omit<ComponentProps<"button">, "children"> & { href?: undefined };
type AsLink = Shared & Omit<ComponentProps<typeof Link>, "children"> & { href: string };

export function FilterPill(props: AsButton | AsLink) {
  const { selected, count, size = "default", children, ...rest } = props;

  const look = selected
    ? "border-ink bg-ink font-semibold text-paper"
    : "border-line-2 bg-paper font-medium text-ink-2 hover:border-ink";
  const height = size === "category" ? "h-quiet" : "h-pill";
  const className = `press inline-flex ${height} items-center gap-1.5 whitespace-nowrap rounded-pill border px-4 text-[14px] leading-none transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring pointer-coarse:min-h-11 ${look}`;

  const content = (
    <>
      {children}
      {count === undefined ? null : <span className={selected ? "font-medium opacity-60" : "font-medium text-ink-3"}>{count}</span>}
    </>
  );

  if (typeof rest.href === "string") {
    const { href, ...link } = rest as Omit<AsLink, keyof Shared>;
    return (
      <Link href={href} aria-current={selected ? "true" : undefined} className={className} {...link}>
        {content}
      </Link>
    );
  }

  const { href: _unused, ...button } = rest as Omit<AsButton, keyof Shared>;
  void _unused;
  return (
    <button type="button" aria-pressed={selected} className={className} {...button}>
      {content}
    </button>
  );
}
