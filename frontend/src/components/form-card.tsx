import type { ReactNode } from "react";

// A card of a dashboard form (Admin-v2-Catalogue): a white box with a hairline and 8 px corners, padded 20 px, its title at 15 px and, at the
// right of the title, whatever the card wants to say about itself (the photograph's chip). The title is an h3: the page's one h1 is in the top bar
// and the record's name under it is an h2. The first-round form cards (a hairline under the title) are AdminCard, which the dashboard's
// detail pages use.
export function FormCard({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line-1 bg-paper p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
