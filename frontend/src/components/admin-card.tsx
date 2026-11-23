import type { ReactNode } from "react";

// A card of the dashboard (Admin-v2-Core): a white box with a hairline and 8 px corners, a heading row that has a hairline under it, and
// what it holds. The heading is an h2 (the top bar's title is the page's h1). `action` is a small control at the heading's right end and
// `note` a line of grey words beside it (the outcome panel's); the body has no padding of its own, because a table or a list runs to the
// card's edges and a form pads itself.
export function AdminCard({
  title,
  action,
  note,
  className = "",
  children,
}: {
  title: string;
  action?: ReactNode;
  note?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-card border border-line-1 bg-paper ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line-1 px-[18px] py-4">
        <h2 className="text-[16px] font-semibold">{title}</h2>
        {note ? <span className="text-right text-[12px] text-ink-3">{note}</span> : null}
        {action}
      </div>
      {children}
    </section>
  );
}
