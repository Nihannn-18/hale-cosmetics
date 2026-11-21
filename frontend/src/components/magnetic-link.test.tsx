import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MagneticLink } from "@/components/magnetic-link";
import { findAll } from "@/lib/test-tree";

afterEach(() => vi.unstubAllGlobals());

const BOX = { left: 100, top: 50, width: 200, height: 48 };

function pointerAt(x: number, y: number) {
  const style = { translate: "" };
  return { clientX: x, clientY: y, currentTarget: { style, getBoundingClientRect: () => BOX } };
}

function handlersOf() {
  const tree = MagneticLink({ href: "/shop", className: "btn", children: "Shop" });
  const [link] = findAll(tree, (element) => element.props.href === "/shop");
  return link.props as unknown as {
    onMouseMove: (event: unknown) => void;
    onMouseLeave: (event: unknown) => void;
    style: Record<string, string>;
  };
}

// The hero's dark button: an ordinary link that leans a few pixels toward the pointer (docs/04, magnetic hover; lib/magnet.ts).
describe("MagneticLink", () => {
  it("is an ordinary link with the page's classes and words", () => {
    const markup = renderToStaticMarkup(<MagneticLink href="/shop" className="btn">Shop</MagneticLink>);

    expect(markup).toMatch(/^<a /);
    expect(markup).toContain('href="/shop"');
    expect(markup).toContain('class="btn"');
    expect(markup).toContain(">Shop</a>");
  });

  it("moves smoothly: its own movement is among the things that take time (the colour change keeps its place)", () => {
    expect(handlersOf().style.transitionProperty).toBe("color, background-color, translate");
  });

  it("leans toward the pointer", () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    const event = pointerAt(300, 98);

    handlersOf().onMouseMove(event);

    expect(event.currentTarget.style.translate).toBe("3.5px 2.5px");
  });

  it("goes back when the pointer leaves", () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    const event = pointerAt(300, 98);
    handlersOf().onMouseMove(event);

    handlersOf().onMouseLeave(event);

    expect(event.currentTarget.style.translate).toBe("");
  });

  it("stays still for someone who has asked for reduced motion", () => {
    const matchMedia = vi.fn(() => ({ matches: true }));
    vi.stubGlobal("window", { matchMedia });
    const event = pointerAt(300, 98);

    handlersOf().onMouseMove(event);

    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
    expect(event.currentTarget.style.translate).toBe("");
  });
});
