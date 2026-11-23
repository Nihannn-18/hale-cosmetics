import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AuthShowcase, AuthShowcaseView } from "@/components/auth-showcase";
import { BENEFITS, SLIDE_MS, SLOGAN, benefitFor, slotsFrom } from "@/lib/auth-showcase";
import { findAll, type TreeElement } from "@/lib/test-tree";

// The right-hand side of the customer's Log in and Create an account pages: the shop's photographs in a slow slideshow, the shop's line
// over them, three glass cards (what an account is for) and the controls. The view is a plain function of what it is told, so these tests
// walk it without a browser; the wrapper that keeps the state is checked in its first, server-drawn state.
function view(overrides: Partial<Parameters<typeof AuthShowcaseView>[0]> = {}) {
  return {
    slots: slotsFrom(0),
    active: 0,
    loaded: 1,
    held: false,
    userPaused: false,
    onSelect: () => {},
    onTogglePause: () => {},
    onProgressEnd: () => {},
    ...overrides,
  };
}

const html = (overrides = {}) => renderToStaticMarkup(<AuthShowcaseView {...view(overrides)} />);
const labelled = (tree: TreeElement, label: string) => findAll(tree, (element) => element.props["aria-label"] === label);

describe("the shop's line", () => {
  it("is real text in one paragraph, not a heading (the page's one h1 is the form's title)", () => {
    const out = html();

    expect(out.match(new RegExp(`<p[^>]*>${SLOGAN}</p>`, "g"))).toHaveLength(1);
    expect(out).not.toMatch(/<h[1-6]/);
  });

  it("comes in large and light, over a soft dark fade at the top of the photograph", () => {
    const out = html();

    expect(out).toMatch(/<p[^>]*class="[^"]*font-light[^"]*"[^>]*>Elevating/);
    expect(out).toContain("bg-linear-to-b from-ink/");
  });
});

describe("the photographs", () => {
  it("draws only the first one until the others are asked for, so the page opens on one picture", () => {
    const out = html({ loaded: 1 });

    expect(out.match(/data-slide=/g)).toHaveLength(1);
    expect(out).toContain("hero-leaf-shadow");
    expect(out).not.toContain("intro-mask");
  });

  it("draws all four once they are asked for, with exactly one of them the one on show", () => {
    const out = html({ loaded: 4, active: 2 });

    expect(out.match(/data-slide=/g)).toHaveLength(4);
    expect(out.match(/data-active=""/g)).toHaveLength(1);
    expect(out).toMatch(/data-slide="2"[^>]*data-active=""/);
  });

  it("leave their loading to the browser, the first included: no preload link and no eager or high priority, which added 32 and 99 KB to the two pages", () => {
    const out = renderToStaticMarkup(<AuthShowcaseView {...view({ loaded: 4 })} />);

    expect(out).not.toContain('rel="preload"');
    expect(out).not.toContain("fetchPriority");
    expect(out).not.toContain('loading="eager"');
    expect(out.match(/<img[^>]*loading="lazy"/g)).toHaveLength(4);
  });

  it("starts at the photograph the page chose, so Create an account opens on another picture than Log in", () => {
    const out = html({ slots: slotsFrom(1), loaded: 4 });

    expect(out.indexOf("intro-mask")).toBeLessThan(out.indexOf("treatment-facial"));
    expect(out).toMatch(/data-slide="0"[^>]*data-active=""[\s\S]*?intro-mask/);
  });

  it("are hidden from a screen reader as a whole, with the fades over them", () => {
    const [slides] = findAll(AuthShowcaseView(view()) as unknown as TreeElement, (element) => element.props["aria-hidden"] === "true" && String(element.props.className) === "absolute inset-0");

    expect(slides).toBeDefined();
    expect(renderToStaticMarkup(slides)).toContain("data-slide=");
  });

  it("are decoration behind words: no alternative text, so a screen reader hears the words and not four pictures", () => {
    const out = html({ loaded: 4 });

    expect(out.match(/alt=""/g)).toHaveLength(4);
    expect(out).not.toContain("Daylight falling through leaves");
  });

  it("fade over 1.2 s and drift outwards while shown, and do neither for reduced motion", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const block = css.slice(css.indexOf("@utility showcase-slide"), css.indexOf("@utility showcase-progress"));

    expect(block).toContain("opacity 1200ms");
    expect(block).toContain("scale: 1.05");
    expect(block).toContain("prefers-reduced-motion: reduce");
  });

  it("keep their size until they have faded out, then go back, so nothing jumps while a photograph leaves", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const block = css.slice(css.indexOf("@utility showcase-slide"), css.indexOf("@utility showcase-progress"));

    expect(block).toContain("scale 0s linear 1200ms");
    expect(block).toContain("calc(var(--showcase-ms, 7000ms) + 1200ms)");
  });
});

describe("the panel", () => {
  it("is the banner above the form on a phone and the right-hand column on a wide page", () => {
    const out = html();
    const root = out.slice(out.indexOf('<div style="--showcase-ms'));

    expect(root).toMatch(/^<div[^>]*class="[^"]*@max-\[900px\]\/page:order-first[^"]*"/);
    expect(root).toMatch(/^<div[^>]*class="[^"]*@max-\[900px\]\/page:h-\[340px\][^"]*"/);
    expect(root).toMatch(/^<div[^>]*class="[^"]*overflow-hidden[^"]*"/);
  });
});

describe("the three cards", () => {
  it("are a list of what an account gives, with the developer's three titles and lines in order", () => {
    const out = html();
    const list = out.slice(out.indexOf('aria-label="What an account gives you"'));

    expect(list.match(/<li/g)).toHaveLength(3);
    for (const benefit of BENEFITS) {
      expect(list).toContain(benefit.title);
      expect(list).toContain(benefit.line);
    }
    expect(list.indexOf(BENEFITS[0].title)).toBeLessThan(list.indexOf(BENEFITS[1].title));
    expect(list.indexOf(BENEFITS[1].title)).toBeLessThan(list.indexOf(BENEFITS[2].title));
  });

  it("are dark glass, one each, and come in one after another 250 ms apart from 700 ms", () => {
    const out = html();
    const list = out.slice(out.indexOf('aria-label="What an account gives you"'), out.indexOf('aria-label="Slideshow controls"'));

    expect(list.match(/glass-photo/g)).toHaveLength(3);
    expect(list).toContain("--delay:700ms");
    expect(list).toContain("--delay:950ms");
    expect(list).toContain("--delay:1200ms");
  });

  it("bring the phone's card in afresh with each photograph, by giving it a new key", () => {
    const keyOf = (active: number) => findAll(AuthShowcaseView(view({ active })) as unknown as TreeElement, (element) => element.props["data-phone-card"] !== undefined)[0].key;

    expect(keyOf(0)).toBe("0");
    expect(keyOf(2)).toBe("2");
  });

  it("sit in a cascade, each as wide as the panel leaves it after its own indent, so the last never runs past the edge", () => {
    const out = html();

    expect(out).toContain("ml-8 max-w-[calc(100%-2rem)]");
    expect(out).toContain("ml-16 max-w-[calc(100%-4rem)]");
    expect(out.match(/w-\[400px\]/g)).toHaveLength(3);
  });

  it("show only on a wide page; on a phone one card takes their place and changes with the photograph", () => {
    const out = html({ active: 1 });
    const [phone] = findAll(AuthShowcaseView(view({ active: 1 })) as unknown as TreeElement, (element) => element.props["data-phone-card"] !== undefined);
    const phoneOut = renderToStaticMarkup(phone);

    expect(out).toMatch(/<ul[^>]*class="[^"]*@max-\[900px\]\/page:hidden/);
    expect(phoneOut).toContain("@min-[900px]/page:hidden");
    expect(phoneOut).toContain(benefitFor(1).title);
    expect(phoneOut).not.toContain(benefitFor(0).title);
    expect(renderToStaticMarkup(findAll(AuthShowcaseView(view({ active: 3 })) as unknown as TreeElement, (element) => element.props["data-phone-card"] !== undefined)[0])).toContain(benefitFor(0).title);
  });

  it("never put more than three layers of glass on a screen: the phone's card and the wide cards are never both shown", () => {
    const out = html();

    // Three wide cards and one phone card are in the page, and the page hides one set at each width.
    expect(out.match(/glass-photo/g)).toHaveLength(4);
    expect(out.match(/@max-\[900px\]\/page:hidden/g)!.length).toBeGreaterThanOrEqual(1);
    expect(out.match(/@min-\[900px\]\/page:hidden/g)!.length).toBeGreaterThanOrEqual(1);
  });

  it("are not glass over the controls: the dots and the pause button are plain, so the cards keep the three layers", () => {
    const controls = labelled(AuthShowcaseView(view()) as unknown as TreeElement, "Slideshow controls");

    expect(controls).toHaveLength(1);
    const out = renderToStaticMarkup(controls[0]);
    expect(out).not.toContain("glass-");
    expect(out).not.toContain("backdrop");
  });
});

describe("the controls", () => {
  const tree = () => AuthShowcaseView(view({ active: 2 })) as unknown as TreeElement;
  const buttons = () => findAll(tree(), (element) => element.type === "button");

  it("are one group, named, so a screen reader says where they begin and end", () => {
    const groups = findAll(AuthShowcaseView(view()) as unknown as TreeElement, (element) => element.props.role === "group");

    expect(groups).toHaveLength(1);
    expect(groups[0].props["aria-label"]).toBe("Slideshow controls");
  });

  it("are a pause button and one dot for each photograph, with names that say what they do", () => {
    const names = buttons().map((button) => button.props["aria-label"]);

    expect(names).toEqual(["Pause the slideshow", "Show photograph 1 of 4", "Show photograph 2 of 4", "Show photograph 3 of 4", "Show photograph 4 of 4"]);
  });

  it("mark the dot of the photograph on show as current, and only that one", () => {
    const current = buttons().filter((button) => button.props["aria-current"]);

    expect(current).toHaveLength(1);
    expect(current[0].props["aria-label"]).toBe("Show photograph 3 of 4");
  });

  it("jump to a photograph when its dot is pressed", () => {
    const onSelect = vi.fn();
    const dots = findAll(AuthShowcaseView(view({ onSelect })) as unknown as TreeElement, (element) => element.type === "button" && String(element.props["aria-label"]).startsWith("Show photograph"));

    (dots[3].props.onClick as () => void)();

    expect(onSelect).toHaveBeenCalledWith(3);
  });

  it("pause and play the slideshow with one button whose name says which it will do", () => {
    const onTogglePause = vi.fn();
    const running = findAll(AuthShowcaseView(view({ onTogglePause })) as unknown as TreeElement, (element) => element.props["aria-label"] === "Pause the slideshow");
    const paused = findAll(AuthShowcaseView(view({ userPaused: true })) as unknown as TreeElement, (element) => element.props["aria-label"] === "Play the slideshow");

    (running[0].props.onClick as () => void)();

    expect(onTogglePause).toHaveBeenCalledTimes(1);
    expect(paused).toHaveLength(1);
  });

  it("draw a progress line in the dot on show only, which is what moves the slideshow on when it ends", () => {
    const lines = findAll(tree(), (element) => String(element.props.className ?? "").includes("showcase-progress"));

    expect(lines).toHaveLength(1);
    const css = readFileSync("src/app/globals.css", "utf8");
    const block = css.slice(css.indexOf("@utility showcase-progress"), css.indexOf("@utility showcase-progress") + 400);
    expect(block).toContain("animation: hale-progress var(--showcase-ms");
    expect(block).toContain("transform-origin: left");
  });

  it("move on when the progress line's own animation ends, and not for any other animation", () => {
    const onProgressEnd = vi.fn();
    const [line] = findAll(AuthShowcaseView(view({ onProgressEnd })) as unknown as TreeElement, (element) => String(element.props.className ?? "").includes("showcase-progress"));
    const end = line.props.onAnimationEnd as (event: { animationName: string }) => void;

    end({ animationName: "something-else" });
    expect(onProgressEnd).not.toHaveBeenCalled();
    end({ animationName: "hale-progress" });
    expect(onProgressEnd).toHaveBeenCalledTimes(1);
  });

  it("hold the line (and so the slideshow) while the visitor is reading, through a data attribute the line's CSS reads", () => {
    expect(html({ held: true })).toContain('data-paused=""');
    expect(html({ held: false })).not.toContain("data-paused");
    const css = readFileSync("src/app/globals.css", "utf8");
    const block = css.slice(css.indexOf("@utility showcase-progress"), css.indexOf("@utility showcase-progress") + 700);
    expect(block).toContain("data-paused");
    expect(block).toContain("animation-play-state: paused");
  });

  it("are 44 px across on a touch screen, which the 2 px line and the small pause button alone would not be", () => {
    const out = renderToStaticMarkup(labelled(AuthShowcaseView(view()) as unknown as TreeElement, "Slideshow controls")[0]);

    expect(out.match(/pointer-coarse:min-h-11/g)!.length).toBeGreaterThanOrEqual(5);
    expect(out.match(/pointer-coarse:min-w-11/g)!.length).toBeGreaterThanOrEqual(5);
  });

  it("keep the pace the developer chose: 7 seconds a photograph", () => {
    expect(html()).toContain(`--showcase-ms:${SLIDE_MS}ms`);
  });
});

// Measured in a browser on 2026-11-23 (the journey e2e/auth-showcase.journey.ts measures it again): over the brightest pixel of each of the four
// photographs, at 1440, 1024 and 390 px, the line is 5.6 to 1 or better, the cards' words 5.5 to 1 or better and the dots' lines 3 to 1 or better.
// These are the classes that make it so; take any of them away and a bright photograph, the leaf-shadow wall above all, shows through.
describe("the words stay readable over every photograph", () => {
  it("fades the top to dark, 75 percent to 55 percent, behind the line, and further down on a phone, where the line sits lower in a short banner", () => {
    expect(html()).toContain("bg-linear-to-b from-ink/75 via-ink/55 to-transparent @max-[900px]/page:h-[78%]");
  });

  it("fades the foot to dark behind the cards and the controls", () => {
    expect(html()).toContain("bg-linear-to-t from-ink/60 via-ink/25 to-transparent");
  });

  it("draws the dots' lines at 70 percent white, which stays 3 to 1 against the darkened photograph", () => {
    const controls = renderToStaticMarkup(labelled(AuthShowcaseView(view()) as unknown as TreeElement, "Slideshow controls")[0]);

    expect(controls.match(/bg-paper\/70/g)).toHaveLength(4);
    expect(controls).not.toContain("bg-paper/50");
  });

  it("writes the cards' words in white and 86 percent white, never lighter", () => {
    const out = html();

    expect(out.match(/text-paper\/86/g)).toHaveLength(4);
    expect(out).not.toMatch(/text-paper\/(?:[1-7]\d|8[0-5])[ "]/);
  });
});

describe("the motion", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  it("has a reduced-motion answer for everything that moves: the slides, the progress line and the way the words come in", () => {
    for (const name of ["showcase-slide", "showcase-progress", "enter-in"]) {
      const start = css.indexOf(`@utility ${name}`);
      expect(start, name).toBeGreaterThan(-1);
      const end = css.indexOf("\n}\n", start);
      expect(css.slice(start, end), name).toContain("prefers-reduced-motion: reduce");
    }
  });

  it("uses the site's own easing and no animation library", () => {
    const start = css.indexOf("@utility enter-in");

    expect(css.slice(start, start + 400)).toContain("var(--ease-hale)");
  });
});

describe("AuthShowcase, as the server draws it", () => {
  it("opens on the first photograph, with the slogan, the cards and the controls, and nothing paused", () => {
    const out = renderToStaticMarkup(<AuthShowcase />);

    expect(out).toContain(SLOGAN);
    expect(out).toContain("Track your orders");
    expect(out).toContain('aria-label="Pause the slideshow"');
    expect(out).not.toContain("data-paused");
    expect(out.match(/data-slide=/g)).toHaveLength(1);
  });

  it("opens on the photograph it is told to start at", () => {
    const out = renderToStaticMarkup(<AuthShowcase first={2} />);

    expect(out).toContain("treatment-facial");
    expect(out).not.toContain("hero-leaf-shadow");
  });
});

describe("the look", () => {
  it("uses only the v2 look: no first-round token, font or capitals", () => {
    const out = html({ loaded: 4 });

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "font-script"]) expect(out).not.toContain(old);
  });
});
