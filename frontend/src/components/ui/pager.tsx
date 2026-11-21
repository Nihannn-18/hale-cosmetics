import Link from "next/link";

type Way = { href: string; label: string };

const BUTTON =
  "press inline-flex h-action items-center rounded-pill border border-line-1 bg-paper px-5 text-[15px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring";

// The pager under a table (DS-v2-Components.dc.html): Newer and Older as quiet round buttons around the page number, 44 px high. It shows
// only the way there is, and nothing at all when there is a single page. The two are links, because the page lives in the address.
export function Pager({ page, newer, older }: { page: number; newer?: Way; older?: Way }) {
  if (!newer && !older) return null;

  return (
    <nav aria-label="Pages" className="flex items-center gap-3 border-t border-line-1 px-7 pb-6 pt-[18px]">
      {newer ? (
        <Link href={newer.href} className={BUTTON}>
          {newer.label}
        </Link>
      ) : null}
      {older ? (
        <Link href={older.href} className={BUTTON}>
          {older.label}
        </Link>
      ) : null}
      <span className="t-small text-ink-3">{`Page ${page}`}</span>
    </nav>
  );
}
