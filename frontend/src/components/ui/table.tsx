import type { ComponentProps } from "react";

// The table of the v2 design (DS-v2-Components.dc.html), at the dashboard's density. Below 900 px of its page container (an ancestor
// with the @container/page class, which the page shell provides) the columns would run past the card and cut Status off, so every row
// stacks instead: the header goes, the reference takes its own line and the other fields wrap beneath it (Handover, the consistency
// audit). The table scrolls inside its own box if it must, and never makes the page scroll sideways.
const STACK = "@max-[900px]/page:";

export function Table({ className = "", ...table }: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse text-[15px] text-ink ${STACK}block ${className}`} {...table} />
    </div>
  );
}

export function THead(props: ComponentProps<"thead">) {
  return <thead className={`${STACK}hidden`} {...props} />;
}

export function TBody(props: ComponentProps<"tbody">) {
  return <tbody className={`${STACK}block`} {...props} />;
}

// A heading cell: quiet, 13 px, sentence case, on light grey. scope="col" ties each cell below to its heading for a screen reader.
export function Th({ className = "", ...cell }: ComponentProps<"th">) {
  return (
    <th scope="col" className={`bg-paper-3 px-4 py-3 text-left text-[13px] font-semibold text-ink-3 first:pl-7 last:pr-7 ${className}`} {...cell} />
  );
}

// A row: a hairline above it and a tint on hover. "waiting" tints a row that waits for the owner (a chip on it is white: onTint).
export function Tr({ waiting = false, className = "", ...row }: ComponentProps<"tr"> & { waiting?: boolean }) {
  return (
    <tr
      className={`border-t border-line-1 transition-colors duration-(--t-state) ease-linear ${
        waiting ? "bg-amber-tint" : "hover:bg-paper-2"
      } ${STACK}flex ${STACK}flex-wrap ${STACK}items-baseline ${STACK}gap-x-3 ${STACK}gap-y-[3px] ${STACK}px-3.5 ${STACK}py-3 ${className}`}
      {...row}
    />
  );
}

export function Td({ className = "", ...cell }: ComponentProps<"td">) {
  return (
    <td
      className={`px-4 py-3 align-middle first:pl-7 last:pr-7 ${STACK}block ${STACK}border-0 ${STACK}p-0 ${STACK}first:pl-0 ${STACK}last:pr-0 ${STACK}first:basis-full ${className}`}
      {...cell}
    />
  );
}
