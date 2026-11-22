import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { RailView, railPosition } from "@/components/product-rail";
import { findAll } from "@/lib/test-tree";

// The landing page's carousel: cards that snap along a rail, a glass arrow at each end (from 900 px up) that fade and stop answering at
// the ends, and a thin line under it that shows how far along it is.
describe("railPosition", () => {
  it("is at the start before anything has scrolled", () => {
    expect(railPosition(0, 800, 2000)).toMatchObject({ atStart: true, atEnd: false });
  });

  it("is at the end when the last pixel is in view", () => {
    expect(railPosition(1200, 800, 2000)).toMatchObject({ atStart: false, atEnd: true });
  });

  it("is at both ends when there is nothing to scroll", () => {
    expect(railPosition(0, 800, 700)).toMatchObject({ atStart: true, atEnd: true });
  });

  it("allows a pixel or two of rounding at either end", () => {
    expect(railPosition(1, 800, 2000).atStart).toBe(true);
    expect(railPosition(1199, 800, 2000).atEnd).toBe(true);
    expect(railPosition(600, 800, 2000)).toMatchObject({ atStart: false, atEnd: false });
  });

  it("shows how far along the rail the person is, as the share of it that has been in view", () => {
    expect(railPosition(0, 800, 2000).progress).toBeCloseTo(0.4);
    expect(railPosition(1200, 800, 2000).progress).toBe(1);
  });
});

describe("RailView", () => {
  const props = (overrides: Partial<Parameters<typeof RailView>[0]> = {}) => ({
    position: { atStart: false, atEnd: false, progress: 0.46 },
    railRef: createRef<HTMLUListElement>(),
    onScroll: () => {},
    onPrevious: () => {},
    onNext: () => {},
    children: <li>card</li>,
    ...overrides,
  });
  const html = (overrides: Partial<Parameters<typeof RailView>[0]> = {}) => renderToStaticMarkup(<RailView {...props(overrides)} />);

  it("is a list of cards that snap along a rail with no visible scrollbar", () => {
    const markup = html();

    expect(markup).toMatch(/<ul[^>]*snap-x[^>]*snap-mandatory/);
    expect(markup).toContain("overflow-x-auto");
    expect(markup).toContain("[scrollbar-width:none]");
    expect(markup).toContain("<li>card</li>");
  });

  it("has a named glass arrow at each end, only from 900 px up, 96 px in from the rail", () => {
    const markup = html();

    expect(markup).toMatch(/<button[^>]*aria-label="Previous products"/);
    expect(markup).toMatch(/<button[^>]*aria-label="More products"/);
    expect(markup).toContain("glass-badge");
    expect(markup.match(/@max-\[900px\]\/page:hidden/g)).toHaveLength(2);
    expect(markup).toContain("mx-24");
  });

  it("stops the arrow that has nowhere to go", () => {
    const atStart = html({ position: { atStart: true, atEnd: false, progress: 0.4 } });
    const atEnd = html({ position: { atStart: false, atEnd: true, progress: 1 } });

    expect(atStart).toMatch(/<button[^>]*aria-label="Previous products"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="Previous products"/);
    expect(atStart).not.toMatch(/<button[^>]*aria-label="More products"[^>]*disabled=""/);
    expect(atEnd).toMatch(/<button[^>]*aria-label="More products"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="More products"/);
  });

  it("draws a hairline under the rail with a dark part as long as the share that has been in view, and hides it from a screen reader", () => {
    const markup = html({ position: { atStart: false, atEnd: false, progress: 0.46 } });

    expect(markup).toMatch(/<div aria-hidden="true" class="[^"]*h-0\.5[^"]*bg-line-1/);
    expect(markup).toContain("width:46%");
  });

  it("moves the rail from the arrows and tells the page when it scrolls", () => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const onScroll = vi.fn();
    const tree = RailView(props({ onPrevious, onNext, onScroll }));
    const buttons = findAll(tree, (element) => String(element.props.label ?? "").length > 0 && typeof element.props.onClick === "function");
    const list = findAll(tree, (element) => element.type === "ul")[0];

    (buttons.find((b) => b.props.label === "Previous products")!.props.onClick as () => void)();
    (buttons.find((b) => b.props.label === "More products")!.props.onClick as () => void)();
    (list.props.onScroll as () => void)();
    expect([onPrevious.mock.calls.length, onNext.mock.calls.length, onScroll.mock.calls.length]).toEqual([1, 1, 1]);
  });
});
