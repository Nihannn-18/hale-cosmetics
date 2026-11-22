import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Notice } from "@/components/ui/notice";
import { RetryButtonView } from "@/components/ui/retry-button";
import { EmptyState, ErrorState, Skeleton, Tick } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";

// The notice, and the empty, error, loading and confirmed states of the v2 design (DS-v2-Components.dc.html, "Overlays" and "Empty,
// error, loading, confirmed").
describe("Notice", () => {
  it("is a glass pill with a check and its words, over a photograph", () => {
    const html = renderToStaticMarkup(<Notice message="Added to cart" visible />);

    expect(html).toContain("glass-photo");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("M5 12.5 10 17.5 19 7");
    expect(html).toContain("Added to cart");
  });

  it("is dark glass over the app surface in the dashboard", () => {
    const html = renderToStaticMarkup(<Notice message="Product saved" visible tone="app" />);

    expect(html).toContain("glass-app");
    expect(html).not.toContain("glass-photo");
  });

  it("is for the eye only, and a hidden polite line says it once for a screen reader", () => {
    const html = renderToStaticMarkup(<Notice message="Added to cart" visible />);

    // The pill itself is hidden from a screen reader (an icon inside it being hidden is not enough).
    expect(html).toMatch(/<div aria-hidden="true" class="[^"]*glass-photo[^"]*">[\s\S]*Added to cart/);
    expect(html).toMatch(/<p role="status" aria-live="polite" aria-atomic="true" class="sr-only">Added to cart<\/p>/);
  });

  it("comes in from the top right, or from the top centre in the dashboard, and leaves on the same curve", () => {
    const right = renderToStaticMarkup(<Notice message="Added to cart" visible />);
    const centre = renderToStaticMarkup(<Notice message="Saved" visible placement="top-center" />);
    const hidden = renderToStaticMarkup(<Notice message="Added to cart" visible={false} />);

    expect(right).toContain("right-[clamp(14px,4vw,32px)]");
    expect(centre).toContain("left-1/2");
    expect(right).toContain("ease-inout");
    expect(right).toContain("translate-y-0 opacity-100");
    expect(hidden).toContain("-translate-y-2.5 opacity-0");
  });

  it("shrinks a hairline over its three seconds while it is shown", () => {
    expect(renderToStaticMarkup(<Notice message="Added to cart" visible />)).toContain("notice-line");
    expect(renderToStaticMarkup(<Notice message="Added to cart" visible={false} />)).not.toContain("notice-line");
  });

  it("never catches a click meant for the page behind it", () => {
    expect(renderToStaticMarkup(<Notice message="Added to cart" visible />)).toContain("pointer-events-none");
  });
});

describe("EmptyState", () => {
  it("is a calm box: a round grey icon, a title and an invitation to act", () => {
    const html = renderToStaticMarkup(
      <EmptyState title="No orders yet" action={{ href: "/shop", label: "Shop skincare" }} />,
    );

    expect(html).toContain("No orders yet");
    expect(html).toContain("rounded-card");
    expect(html).toContain("border-line-1");
    expect(html).toContain("bg-paper-3");
    expect(html).toContain("text-ink-3");
    expect(html).toContain("M5 8h14l-1.1 12.1a2 2 0 0 1-2 1.9H8.1a2 2 0 0 1-2-1.9Z");
    expect(html).toMatch(/<a[^>]*href="\/shop"[^>]*>Shop skincare<\/a>/);
  });

  it("can have no action", () => {
    expect(renderToStaticMarkup(<EmptyState title="Nothing in this view" />)).not.toContain("<a");
  });
});

describe("ErrorState", () => {
  it("says what happened and that nothing was lost, with a clay alert icon and a way to try again", () => {
    const html = renderToStaticMarkup(<ErrorState title="We could not load this" retry={<button>Try again</button>} />);

    expect(html).toContain('role="alert"');
    expect(html).toContain("We could not load this");
    expect(html).toContain("Nothing was lost.");
    expect(html).toContain("bg-clay-tint");
    expect(html).toContain("text-clay");
    expect(html).toContain("M12 7v6");
    expect(html).toContain("Try again");
  });

  it("can say something more specific than nothing was lost", () => {
    expect(renderToStaticMarkup(<ErrorState title="We could not load the shop">Check your connection.</ErrorState>)).toContain(
      "Check your connection.",
    );
  });
});

describe("Skeleton", () => {
  it("is a grey bar that shimmers, in the corner the design gives it", () => {
    const html = renderToStaticMarkup(<Skeleton className="h-4 w-[70%]" />);

    expect(html).toContain("skeleton");
    expect(html).toContain("rounded-thumb");
    expect(html).toContain("h-4 w-[70%]");
    expect(html).toContain('aria-hidden="true"');
  });

  it("can have the 8 px corner of a block", () => {
    expect(renderToStaticMarkup(<Skeleton block className="h-[70px]" />)).toContain("rounded-card");
  });
});

describe("Tick", () => {
  it("draws itself in green inside a pale green circle, with one ring that spreads once", () => {
    const html = renderToStaticMarkup(<Tick />);

    expect(html).toContain("M5 12.5 10 17.5 19 7");
    expect(html).toContain("bg-green-tint");
    expect(html).toContain("text-green");
    expect(html).toContain("tick-draw");
    expect(html).toContain("ring-once");
    expect(html).toContain('aria-hidden="true"');
  });
});

// A chip on a tinted table row is white so that it stands out from the row (the design's waiting row).
describe("StatusChip on a tinted row", () => {
  it("is white with its ink", () => {
    const html = renderToStaticMarkup(<StatusChip kind="order" status="PLACED" onTint />);

    expect(html).toContain("bg-paper");
    expect(html).toContain("text-amber");
    expect(html).not.toContain("bg-amber-tint");
  });
});

describe("RetryButtonView", () => {
  it("is a quiet ink-outlined pill, 44 px high, that says Try again", () => {
    const html = renderToStaticMarkup(<RetryButtonView pending={false} onClick={() => {}} />);

    expect(html).toMatch(/<button type="button"[^>]*>Try again<\/button>/);
    expect(html).toContain("border-ink");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("h-action");
    expect(html).toContain("focus-visible:focus-ring");
  });

  it("holds while the page asks again", () => {
    const html = renderToStaticMarkup(<RetryButtonView pending onClick={() => {}} />);

    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("disabled");
  });
});

// A state that is the whole page's content (the shop's "Nothing matches that"): roomier, with the title at 20 px and the words at 16.
describe("a state that fills the page", () => {
  it("is roomier than the box, with a 20 px title and 16 px words, and the magnifying glass when it is told so", () => {
    const html = renderToStaticMarkup(
      <EmptyState page icon="search" title="Nothing matches that">
        No products match “retinol”.
      </EmptyState>,
    );

    expect(html).toContain("px-8 py-18");
    expect(html).not.toContain("min-h-[260px]");
    expect(html).toContain("text-[20px] font-semibold");
    expect(html).toContain("t-body text-ink-3");
    expect(html).toContain("M15.4 15.4 20 20");
    expect(html).toContain("No products match “retinol”.");
  });

  it("keeps the box, the bag and the 18 px title by default", () => {
    const html = renderToStaticMarkup(<EmptyState title="Your cart is empty" />);

    expect(html).toContain("min-h-[260px]");
    expect(html).toContain("text-[18px] font-semibold");
    expect(html).toContain("M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8");
  });

  it("offers its action as a quiet link, or as the ink-outlined round button", () => {
    const link = renderToStaticMarkup(<EmptyState title="Empty" action={{ href: "/shop", label: "Go to the shop" }} />);
    const button = renderToStaticMarkup(<EmptyState title="Empty" action={{ href: "/shop", label: "Clear the filter", button: true }} />);

    expect(link).toContain("link-draw");
    expect(button).toMatch(/<a class="[^"]*border-ink[^"]*" href="\/shop">Clear the filter</);
    expect(button).toContain("h-12");
    expect(button).not.toContain("link-draw");
  });

  it("is the same for an error, which also says so to a screen reader", () => {
    const html = renderToStaticMarkup(
      <ErrorState page title="We could not load the shop">
        Nothing was lost. Your cart is still here.
      </ErrorState>,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("px-8 py-18");
    expect(html).toContain("text-[20px] font-semibold");
    expect(html).toContain("Nothing was lost. Your cart is still here.");
  });
});

describe("the confirmation tick", () => {
  it("is 72 px, and 84 px with a 40 px tick when it is the order confirmation's", () => {
    const small = renderToStaticMarkup(<Tick />);
    const large = renderToStaticMarkup(<Tick large />);

    expect(small).toContain("size-[72px]");
    expect(small).toContain('width="34"');
    expect(large).toContain("size-[84px]");
    expect(large).toContain('width="40"');
    expect(large).toContain("ring-once");
    expect(large).toContain('aria-hidden="true"');
  });
});

describe("an empty state that fills the page, tall", () => {
  it("is 96 px above and below, for an empty cart", () => {
    const html = renderToStaticMarkup(<EmptyState tall title="Add a serum to get started." />);

    expect(html).toContain("px-8 py-24");
    expect(html).toContain("text-[20px] font-semibold");
    expect(html).not.toContain("py-18");
  });
});

