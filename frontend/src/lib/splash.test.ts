import { describe, expect, it, vi } from "vitest";

import {
  browserSplashFlag,
  createSplashFlag,
  entranceWaits,
  END_AT_MS,
  LOGO_AT_MS,
  nextOnSkip,
  OPEN_AT_MS,
  OPEN_MS,
  phaseAt,
  shouldShowSplash,
  SPLASH_COOKIE,
} from "@/lib/splash";

// The design's splash (Hale Landing.dc.html): a full-screen intro with the 3D bottle, shown once a session. At 2.1 seconds the logo
// is drawn in from the left, at 3.1 the screen splits open from the middle (900 ms), and at 4.0 it is gone.
describe("the splash's timeline", () => {
  it("has the design's times", () => {
    expect([LOGO_AT_MS, OPEN_AT_MS, END_AT_MS, OPEN_MS]).toEqual([2100, 3100, 4000, 900]);
  });

  it("is the bottle alone at first, then the logo, then it opens, then it is done", () => {
    expect(phaseAt(0)).toBe("cover");
    expect(phaseAt(LOGO_AT_MS - 1)).toBe("cover");
    expect(phaseAt(LOGO_AT_MS)).toBe("logo");
    expect(phaseAt(OPEN_AT_MS - 1)).toBe("logo");
    expect(phaseAt(OPEN_AT_MS)).toBe("opening");
    expect(phaseAt(END_AT_MS - 1)).toBe("opening");
    expect(phaseAt(END_AT_MS)).toBe("done");
    expect(phaseAt(60_000)).toBe("done");
  });

  it("opens at once when it is skipped, wherever it had got to, and a late skip changes nothing", () => {
    expect(nextOnSkip("cover")).toBe("opening");
    expect(nextOnSkip("logo")).toBe("opening");
    expect(nextOnSkip("opening")).toBe("opening");
    expect(nextOnSkip("done")).toBe("done");
  });
});

describe("shouldShowSplash", () => {
  it("shows it to someone who has not seen it this session and has not asked for reduced motion", () => {
    expect(shouldShowSplash({ seen: false, reducedMotion: false })).toBe(true);
  });

  it("shows it only once a session", () => {
    expect(shouldShowSplash({ seen: true, reducedMotion: false })).toBe(false);
  });

  it("never shows it to someone who has asked for reduced motion: a four second screen that does not move is only a wait", () => {
    expect(shouldShowSplash({ seen: false, reducedMotion: true })).toBe(false);
    expect(shouldShowSplash({ seen: true, reducedMotion: true })).toBe(false);
  });

  it("remembers in a cookie that lasts the session, so the server can leave the cover off the page for a returning visitor", () => {
    expect(SPLASH_COOKIE).toBe("hale-splash-seen");
  });
});

// While the splash is up the hero's own 3D scene waits (two scenes at once is a lot to ask of a phone), and once the splash has been
// the hero does not play the same intro again.
describe("createSplashFlag", () => {
  it("starts with no splash having run", () => {
    expect(createSplashFlag().getSnapshot()).toEqual({ active: false, played: false });
  });

  it("is active while the splash is up, and has played once it is over", () => {
    const flag = createSplashFlag();

    flag.start();
    expect(flag.getSnapshot()).toEqual({ active: true, played: false });
    flag.end();
    expect(flag.getSnapshot()).toEqual({ active: false, played: true });
  });

  it("tells a listener for each change, and not for ending what has not started", () => {
    const flag = createSplashFlag();
    const listener = vi.fn();
    flag.subscribe(listener);

    flag.end();
    flag.start();
    flag.start();
    flag.end();

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("remembers that it played, even if something starts it again", () => {
    const flag = createSplashFlag();

    flag.start();
    flag.end();
    flag.start();

    expect(flag.getSnapshot()).toEqual({ active: true, played: true });
  });

  it("gives back the same state until something changes", () => {
    const flag = createSplashFlag();
    const before = flag.getSnapshot();

    flag.end();
    expect(flag.getSnapshot()).toBe(before);
  });

  it("stops telling a listener that unsubscribed", () => {
    const flag = createSplashFlag();
    const listener = vi.fn();
    flag.subscribe(listener)();

    flag.start();

    expect(listener).not.toHaveBeenCalled();
  });
});

// The splash and the hero's scene are far apart in the page, so they must be talking through one flag.
describe("browserSplashFlag", () => {
  it("is one flag for the whole page", () => {
    expect(browserSplashFlag()).toBe(browserSplashFlag());
  });

  it("tells the one who listens what the one who starts it did", () => {
    const listener = vi.fn();
    const unsubscribe = browserSplashFlag().subscribe(listener);

    browserSplashFlag().start();
    expect(browserSplashFlag().getSnapshot().active).toBe(true);
    browserSplashFlag().end();

    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});

// The hero's text enters after the splash (Hale Landing.dc.html: heroIn is set when the splash ends). With no splash there is no
// entrance to wait for: the text is simply there.
describe("entranceWaits", () => {
  it("holds the hero's entrance back while the splash is up", () => {
    expect(entranceWaits({ active: true, played: false })).toBe(true);
  });

  it("lets it play once the splash is over", () => {
    expect(entranceWaits({ active: false, played: true })).toBe(false);
  });

  it("has nothing to wait for when there is no splash (seen already, or reduced motion, or before the page runs)", () => {
    expect(entranceWaits({ active: false, played: false })).toBe(false);
  });
});
