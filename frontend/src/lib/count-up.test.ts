import { describe, expect, it, vi } from "vitest";

import { COUNT_UP_MS, countUpText, easeOutQuart, startCountUp } from "@/lib/count-up";

// The landing page's prices count up from nothing to the API's price in 900 ms when they scroll into view (Hale Landing.dc.html:
// p = elapsed / 900, value = 1 - (1 - p)^4). It is only the picture: the number the person is left with is the API's own text (rule R7).
describe("easeOutQuart", () => {
  it("is the design's curve: fast at first, slow at the end", () => {
    expect(easeOutQuart(0)).toBe(0);
    expect(easeOutQuart(0.5)).toBeCloseTo(0.9375, 10);
    expect(easeOutQuart(1)).toBe(1);
  });
});

describe("countUpText", () => {
  it("starts from nothing", () => {
    expect(countUpText("2000.00", 0)).toBe("Rs. 0");
    expect(countUpText("2000.00", -50)).toBe("Rs. 0");
  });

  it("is the eased share of the price part way through, written as the shop writes prices", () => {
    expect(countUpText("2000.00", COUNT_UP_MS / 2)).toBe("Rs. 1,875");
  });

  it("is exactly the API's text at the end, cents and all, because the end is never worked out", () => {
    expect(countUpText("2000.00", COUNT_UP_MS)).toBe("Rs. 2,000");
    expect(countUpText("1750.50", COUNT_UP_MS)).toBe("Rs. 1,750.50");
    expect(countUpText("1750.50", COUNT_UP_MS * 5)).toBe("Rs. 1,750.50");
  });

  it("never goes past the price, and never goes back down", () => {
    let last = -1;
    for (let ms = 0; ms <= COUNT_UP_MS; ms += 30) {
      const whole = Number(countUpText("4000.00", ms).replace(/[^\d]/g, ""));
      expect(whole).toBeGreaterThanOrEqual(last);
      expect(whole).toBeLessThanOrEqual(4000);
      last = whole;
    }
  });

  it("counts a small price too", () => {
    expect(countUpText("0.00", 100)).toBe("Rs. 0");
    expect(countUpText("950.00", 0)).toBe("Rs. 0");
  });

  it("refuses text that is not a price, as the formatter does", () => {
    expect(() => countUpText("abc", 100)).toThrow(RangeError);
  });
});

// The loop that runs it, with the clock and the frames stood in for.
function clock() {
  let time = 1000;
  let frames: Array<(now: number) => void> = [];
  return {
    now: () => time,
    requestFrame: (callback: (now: number) => void) => {
      frames.push(callback);
      return frames.length;
    },
    cancelFrame: vi.fn(),
    advance(ms: number) {
      time += ms;
      const due = frames;
      frames = [];
      due.forEach((callback) => callback(time));
    },
    pending: () => frames.length,
  };
}

describe("startCountUp", () => {
  it("writes the first text at once, so the price never shows its full value before it starts counting", () => {
    const written: string[] = [];
    const c = clock();

    startCountUp({ price: "2000.00", write: (text) => written.push(text), ...c });

    expect(written).toEqual(["Rs. 0"]);
  });

  it("writes each frame, and ends on the API's own text", () => {
    const written: string[] = [];
    const c = clock();
    startCountUp({ price: "1750.50", write: (text) => written.push(text), ...c });

    c.advance(450);
    c.advance(450);

    expect(written[0]).toBe("Rs. 0");
    expect(written[1]).toBe("Rs. 1,641");
    expect(written.at(-1)).toBe("Rs. 1,750.50");
  });

  it("asks for no more frames once it is done", () => {
    const c = clock();
    startCountUp({ price: "2000.00", write: () => {}, ...c });

    c.advance(900);

    expect(c.pending()).toBe(0);
  });

  it("can be cancelled, and then writes nothing more", () => {
    const written: string[] = [];
    const c = clock();
    const cancel = startCountUp({ price: "2000.00", write: (text) => written.push(text), ...c });

    cancel();
    c.advance(300);

    expect(written).toEqual(["Rs. 0"]);
    expect(c.cancelFrame).toHaveBeenCalled();
  });
});
