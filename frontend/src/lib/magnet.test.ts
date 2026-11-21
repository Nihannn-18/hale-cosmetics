import { describe, expect, it, vi } from "vitest";

import { magnetHandlers, magnetOffset } from "@/lib/magnet";

const BOX = { left: 100, top: 50, width: 200, height: 48 };

// The hero's dark button leans toward the pointer (Hale Landing.dc.html: ((x - left) / width - 0.5) * 7 and ((y - top) / height - 0.5) * 5,
// in pixels), so at most 3.5 px across and 2.5 px down, back to nothing when the pointer leaves.
describe("magnetOffset", () => {
  it("is nothing in the middle of the button", () => {
    expect(magnetOffset(BOX, { x: 200, y: 74 })).toEqual({ x: 0, y: 0 });
  });

  it("leans toward the pointer, by the design's amounts at the edges", () => {
    expect(magnetOffset(BOX, { x: 300, y: 74 })).toEqual({ x: 3.5, y: 0 });
    expect(magnetOffset(BOX, { x: 100, y: 74 })).toEqual({ x: -3.5, y: 0 });
    expect(magnetOffset(BOX, { x: 200, y: 98 })).toEqual({ x: 0, y: 2.5 });
    expect(magnetOffset(BOX, { x: 200, y: 50 })).toEqual({ x: 0, y: -2.5 });
  });

  it("is a share of that part way across", () => {
    expect(magnetOffset(BOX, { x: 250, y: 74 }).x).toBeCloseTo(1.75, 10);
  });

  it("does not turn into nothing-a-number for a button with no size", () => {
    expect(magnetOffset({ left: 0, top: 0, width: 0, height: 0 }, { x: 5, y: 5 })).toEqual({ x: 0, y: 0 });
  });
});

function fakeEvent(x: number, y: number) {
  const style = { translate: "" };
  return { clientX: x, clientY: y, currentTarget: { style, getBoundingClientRect: () => BOX } } as unknown as Parameters<
    ReturnType<typeof magnetHandlers>["onMouseMove"]
  >[0];
}

describe("magnetHandlers", () => {
  it("moves the button with the pointer", () => {
    const { onMouseMove } = magnetHandlers(() => false);
    const event = fakeEvent(300, 98);

    onMouseMove(event);

    expect(event.currentTarget.style.translate).toBe("3.5px 2.5px");
  });

  it("puts it back when the pointer leaves", () => {
    const { onMouseMove, onMouseLeave } = magnetHandlers(() => false);
    const event = fakeEvent(300, 98);
    onMouseMove(event);

    onMouseLeave(event as unknown as Parameters<typeof onMouseLeave>[0]);

    expect(event.currentTarget.style.translate).toBe("");
  });

  it("does not move for someone who has asked for reduced motion", () => {
    const reduced = vi.fn(() => true);
    const { onMouseMove } = magnetHandlers(reduced);
    const event = fakeEvent(300, 98);

    onMouseMove(event);

    expect(reduced).toHaveBeenCalled();
    expect(event.currentTarget.style.translate).toBe("");
  });
});
