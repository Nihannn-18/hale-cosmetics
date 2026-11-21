import Link from "next/link";

import { STOCK_TABS, stockHref, type StockTab } from "@/lib/inventory";

const PILL = "inline-flex min-h-[34px] items-center rounded-[3px] border px-[13px] text-[12px] transition-colors duration-(--motion-micro) ease-hale";

// The tabs of the Raw materials page: the chosen one is dark, as the filter pills of the orders are. They are links, so each tab
// has its own address and the browser's back button works.
export function StockTabs({ tab }: { tab: StockTab }) {
  return (
    <nav aria-label="Raw material sections" className="flex flex-wrap gap-[10px]">
      {STOCK_TABS.map((item) => {
        const chosen = item.key === tab;
        return (
          <Link
            key={item.key}
            href={stockHref(item.key)}
            aria-current={chosen ? "page" : undefined}
            className={`${PILL} ${chosen ? "border-espresso-900 bg-espresso-900 text-ivory" : "border-espresso-900/20 hover:border-espresso-900/50"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
