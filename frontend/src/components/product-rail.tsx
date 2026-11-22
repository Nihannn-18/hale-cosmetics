"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { RoundArrowButton } from "@/components/ui/round-arrow-button";

// The landing page's carousel (Public-v2-Landing-1440, "From the shop"): cards that snap along a rail you can drag or swipe, with a light
// glass arrow at each end (from 900 px up) that moves it a card and a half, a thin line under it that shows how far along it is, and
// arrows that fade and stop answering at the ends. The part without hooks is RailView, so it can be tested.
const STEP = 360;

export type RailPosition = { atStart: boolean; atEnd: boolean; progress: number };

export function railPosition(scrollLeft: number, clientWidth: number, scrollWidth: number): RailPosition {
  const reach = scrollWidth - clientWidth;
  return {
    atStart: scrollLeft <= 2,
    atEnd: reach <= 2 || scrollLeft >= reach - 2,
    progress: scrollWidth > 0 ? Math.min(1, (scrollLeft + clientWidth) / scrollWidth) : 1,
  };
}

type ViewProps = {
  position: RailPosition;
  railRef: React.Ref<HTMLUListElement>;
  onScroll: () => void;
  onPrevious: () => void;
  onNext: () => void;
  children: ReactNode;
};

export function RailView({ position, railRef, onScroll, onPrevious, onNext, children }: ViewProps) {
  return (
    <div className="relative">
      <div className="absolute left-0 top-1/2 z-[4] -translate-y-1/2 @max-[900px]/page:hidden">
        <RoundArrowButton direction="previous" label="Previous products" tone="glass" disabled={position.atStart} onClick={onPrevious} />
      </div>
      <div className="absolute right-0 top-1/2 z-[4] -translate-y-1/2 @max-[900px]/page:hidden">
        <RoundArrowButton direction="next" label="More products" tone="glass" disabled={position.atEnd} onClick={onNext} />
      </div>
      <div className="mx-24 @max-[900px]/page:mx-0">
        <ul
          ref={railRef}
          onScroll={onScroll}
          className="flex snap-x snap-mandatory gap-8 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </ul>
        <div aria-hidden="true" className="mt-7 h-0.5 rounded-hair bg-line-1">
          <div className="h-0.5 rounded-hair bg-ink transition-[width] duration-(--t-state) ease-linear" style={{ width: `${Math.round(position.progress * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

export function ProductRail({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLUListElement>(null);
  const [position, setPosition] = useState<RailPosition>({ atStart: true, atEnd: false, progress: 0.5 });

  function measure() {
    const node = rail.current;
    if (node) setPosition(railPosition(node.scrollLeft, node.clientWidth, node.scrollWidth));
  }

  // The rail is measured when it is first drawn and whenever its size changes, so a rail with nothing to scroll has both arrows still.
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  return (
    <RailView
      position={position}
      railRef={rail}
      onScroll={measure}
      onPrevious={() => rail.current?.scrollBy({ left: -STEP })}
      onNext={() => rail.current?.scrollBy({ left: STEP })}
    >
      {children}
    </RailView>
  );
}
