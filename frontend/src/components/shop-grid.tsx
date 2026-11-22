import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/states";

// The shop's grid (Public-v2-Shopping): four across, then three, two and one as the page container narrows (the boards measure the page,
// not the screen, so a narrow window and a narrow column behave the same), with 32, 24 and 20 px between.
const GRID =
  "mt-10 grid grid-cols-4 gap-8 @max-[1140px]/page:grid-cols-3 @max-[1140px]/page:gap-6 @max-[900px]/page:grid-cols-2 @max-[900px]/page:gap-5 @max-[560px]/page:grid-cols-1";

export function ShopGrid({ children }: { children: ReactNode }) {
  return <ul className={GRID}>{children}</ul>;
}

// The loading state: eight cards in the grid's own shape, a cream shimmer where the picture will be and three bars of text.
export function ProductGridSkeleton() {
  return (
    <div className={GRID} role="status" aria-label="Loading products">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} aria-hidden="true" className="overflow-hidden rounded-card bg-paper shadow-[0_4px_14px_rgba(17,17,17,0.06)]">
          <span className="skeleton-cream block aspect-photo w-full" />
          <div className="px-[18px] pb-5 pt-4">
            <Skeleton className="h-[17px] w-4/5" />
            <Skeleton className="mt-2.5 h-[13px] w-[52%]" />
            <Skeleton className="mt-3 h-4 w-[36%]" />
          </div>
        </div>
      ))}
    </div>
  );
}
