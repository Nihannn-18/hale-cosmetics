import Link from "next/link";

import { STOCK_TABS, stockHref, type StockTab } from "@/lib/inventory";

// Written whole, so Tailwind finds each class: the chosen tab is ink and bold with a 2 px line drawn under it from its centre (260 ms), the others
// are the quiet grey.
const TAB =
  "relative inline-flex h-[42px] items-center whitespace-nowrap px-4 text-[14px] transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring pointer-coarse:min-h-11 after:absolute after:inset-x-2.5 after:-bottom-px after:h-0.5 after:rounded-hair after:bg-ink after:content-[''] after:origin-center after:transition-transform after:duration-260 after:ease-hale";
const CHOSEN = `${TAB} font-semibold text-ink after:scale-x-100`;
const OTHER = `${TAB} font-medium text-ink-3 hover:text-ink after:scale-x-0`;

// The tabs of the Raw materials page (Admin-v2-Materials): a row of words over a hairline, the chosen one underlined. They are links, so each
// tab has its own address and the browser's back button works. The board's counts after the words are not drawn: the API sends a page of
// purchases and of movements at a time, so the page cannot know how many there are in all.
export function StockTabs({ tab }: { tab: StockTab }) {
  return (
    <nav aria-label="Raw material sections" className="flex gap-1 overflow-x-auto border-b border-line-1">
      {STOCK_TABS.map((item) => (
        <Link key={item.key} href={stockHref(item.key)} aria-current={item.key === tab ? "page" : undefined} className={item.key === tab ? CHOSEN : OTHER}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
