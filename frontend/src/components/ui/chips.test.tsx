import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Chip, StatusChip } from "@/components/ui/status-chip";
import { EyebrowChip } from "@/components/ui/eyebrow-chip";
import { FilterPill } from "@/components/ui/filter-pill";

// The chips of the v2 design (DS-v2-Components.dc.html): the status chip, the eyebrow chip and the one filter pill.
describe("StatusChip", () => {
  it("shows the word of the status, in a tinted pill", () => {
    const html = renderToStaticMarkup(<StatusChip kind="appointment" status="REQUESTED" />);

    expect(html).toContain(">Requested<");
    expect(html).toContain("bg-amber-tint");
    expect(html).toContain("text-amber");
    expect(html).toContain("rounded-pill");
  });

  it.each([
    ["order", "CONFIRMED", "bg-green-tint text-green"],
    ["order", "CANCELLED", "bg-clay-tint text-clay"],
    ["invoice", "PARTIALLY_PAID", "bg-amber-tint text-amber"],
    ["consultation", "NOT_SUITABLE", "bg-clay-tint text-clay"],
  ] as const)("colours %s %s as %s", (kind, status, classes) => {
    // The table mixes kinds, so the kind and the status are not tied together for the type checker; the component's own types are.
    expect(renderToStaticMarkup(<StatusChip kind={kind} status={status as never} />)).toContain(classes);
  });

  it("is 30 px high by default and can be 24 or 28 px for tables and lists", () => {
    expect(renderToStaticMarkup(<StatusChip kind="order" status="PLACED" />)).toContain("h-[30px]");
    expect(renderToStaticMarkup(<StatusChip kind="order" status="PLACED" size="sm" />)).toContain("h-6");
    expect(renderToStaticMarkup(<StatusChip kind="order" status="PLACED" size="md" />)).toContain("h-7");
  });

  it("never relies on colour alone: the word is always there, in text a screen reader reads", () => {
    const html = renderToStaticMarkup(<StatusChip kind="invoice" status="VOID" />);

    expect(html).toMatch(/>Void</);
    expect(html).not.toContain("aria-hidden");
  });

  it("can be given its own words and tone for a chip that is not a lifecycle status", () => {
    const html = renderToStaticMarkup(<Chip tone="waiting">Consultation needed</Chip>);

    expect(html).toContain("Consultation needed");
    expect(html).toContain("bg-amber-tint");
  });

  it("is sentence case: no capitals are forced and no letters are spaced out", () => {
    const html = renderToStaticMarkup(<StatusChip kind="invoice" status="PARTIALLY_PAID" />);

    expect(html).not.toContain("uppercase");
    expect(html).not.toContain("tracking-");
  });
});

describe("EyebrowChip", () => {
  it("is a light grey pill, 36 px high, on a light ground", () => {
    const html = renderToStaticMarkup(<EyebrowChip>Shop our favourites</EyebrowChip>);

    expect(html).toContain("Shop our favourites");
    expect(html).toContain("bg-paper-3");
    expect(html).toContain("text-ink-2");
    expect(html).toContain("h-9");
    expect(html).toContain("rounded-pill");
  });

  it("is dark glass over a photograph", () => {
    const html = renderToStaticMarkup(<EyebrowChip tone="photo">Over a photograph</EyebrowChip>);

    expect(html).toContain("glass-photo");
    expect(html).not.toContain("bg-paper-3");
  });
});

describe("FilterPill", () => {
  it("is white with a 1 px line and a quiet label when it is not chosen", () => {
    const html = renderToStaticMarkup(<FilterPill selected={false}>Serums</FilterPill>);

    expect(html).toContain("<button");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("bg-paper");
    expect(html).toContain("border-line-2");
    expect(html).toContain("text-ink-2");
    expect(html).toContain("font-medium");
    expect(html).toContain("hover:border-ink");
  });

  it("is an ink fill with a white label when it is chosen, so the choice never depends on a hairline", () => {
    const html = renderToStaticMarkup(<FilterPill selected>Serums</FilterPill>);

    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("bg-ink");
    expect(html).toContain("text-paper");
    expect(html).toContain("border-ink");
    expect(html).toContain("font-semibold");
  });

  it("is 34 px high and fully round, or 38 px for the shop's categories", () => {
    expect(renderToStaticMarkup(<FilterPill selected={false}>Serums</FilterPill>)).toContain("h-pill");
    expect(renderToStaticMarkup(<FilterPill selected={false} size="category">Serums</FilterPill>)).toContain("h-quiet");
    expect(renderToStaticMarkup(<FilterPill selected={false}>Serums</FilterPill>)).toContain("rounded-pill");
  });

  it("is 44 px high on a touch screen", () => {
    expect(renderToStaticMarkup(<FilterPill selected={false}>Serums</FilterPill>)).toContain("pointer-coarse:min-h-11");
  });

  it("shows a count inside the pill: the label at 60 percent opacity on the ink pill, and the quiet ink-3 on a white one", () => {
    const chosen = renderToStaticMarkup(<FilterPill selected count={12}>All</FilterPill>);
    const other = renderToStaticMarkup(<FilterPill selected={false} count={12}>All</FilterPill>);

    expect(chosen).toMatch(/<span class="font-medium opacity-60">12<\/span>/);
    expect(other).toMatch(/<span class="font-medium text-ink-3">12<\/span>/);
  });

  it("draws no opacity on a white pill's count, which would drop it below 4.5 to 1 on white", () => {
    expect(renderToStaticMarkup(<FilterPill selected={false} count={12}>All</FilterPill>)).not.toContain("opacity-60");
  });

  it("draws no count when it is not given one, even a count of nothing is drawn", () => {
    expect(renderToStaticMarkup(<FilterPill selected={false}>All</FilterPill>)).not.toContain("</span>");
    expect(renderToStaticMarkup(<FilterPill selected={false} count={0}>All</FilterPill>)).toContain(">0</span>");
  });

  it("is a link when it has an address (a filter that lives in the address), and says which one is chosen", () => {
    const chosen = renderToStaticMarkup(<FilterPill selected href="/admin/orders?status=PLACED">Placed</FilterPill>);
    const other = renderToStaticMarkup(<FilterPill selected={false} href="/admin/orders">All</FilterPill>);

    expect(chosen).toMatch(/^<a\b[^>]*href="\/admin\/orders\?status=PLACED"/);
    expect(chosen).toContain('aria-current="true"');
    expect(chosen).not.toContain("aria-pressed");
    expect(other).not.toContain("aria-current");
  });

  it("draws the one focus ring", () => {
    expect(renderToStaticMarkup(<FilterPill selected={false}>Serums</FilterPill>)).toContain("focus-visible:focus-ring");
  });
});
