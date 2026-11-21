import { describe, expect, it } from "vitest";

import { DRAWER_MS, nextPhase, onScreen, slidIn, type DrawerPhase } from "@/lib/drawer-phase";

// The drawer slides in from the right and slides out again (450 ms, the design's "cart drawer spring"). To slide, it is on the page
// a little before it is in place, and still on the page a little after it was told to close, so there are four phases.
describe("nextPhase", () => {
  it("goes closed, opening, open when asked to open", () => {
    expect(nextPhase("closed", "open")).toBe("opening");
    expect(nextPhase("opening", "entered")).toBe("open");
  });

  it("goes open, closing, closed when asked to close", () => {
    expect(nextPhase("open", "close")).toBe("closing");
    expect(nextPhase("closing", "left")).toBe("closed");
  });

  it("turns round at once if it is asked to close while it is still opening", () => {
    expect(nextPhase("opening", "close")).toBe("closing");
  });

  it("starts opening again if it is asked to open while it is leaving", () => {
    expect(nextPhase("closing", "open")).toBe("opening");
  });

  it.each<[DrawerPhase, "open" | "close" | "entered" | "left"]>([
    ["open", "open"],
    ["open", "entered"],
    ["open", "left"],
    ["closed", "close"],
    ["closed", "entered"],
    ["closed", "left"],
    ["opening", "open"],
    ["opening", "left"],
    ["closing", "close"],
    ["closing", "entered"],
  ])("stays %s when told %s (a late timer must not move it)", (phase, event) => {
    expect(nextPhase(phase, event)).toBe(phase);
  });
});

describe("what each phase looks like", () => {
  it("is on the page in every phase except closed", () => {
    expect(onScreen("closed")).toBe(false);
    for (const phase of ["opening", "open", "closing"] as const) expect(onScreen(phase)).toBe(true);
  });

  it("is slid into place only while open", () => {
    expect(slidIn("open")).toBe(true);
    for (const phase of ["closed", "opening", "closing"] as const) expect(slidIn(phase)).toBe(false);
  });

  it("takes the design's 450 ms to slide", () => {
    expect(DRAWER_MS).toBe(450);
  });
});
