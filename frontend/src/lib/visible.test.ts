import { describe, expect, it, vi } from "vitest";

import { whenVisible, type ObserverFactory } from "@/lib/visible";

// A stand-in for the browser's IntersectionObserver, so the rule can be tested without a browser: it records what it was asked and lets the
// test say when something scrolls into view.
function fakeObserver() {
  const calls = { observed: [] as unknown[], unobserved: [] as unknown[], disconnected: 0, options: undefined as IntersectionObserverInit | undefined };
  let callback: IntersectionObserverCallback = () => {};
  const factory: ObserverFactory = (onChange, options) => {
    callback = onChange;
    calls.options = options;
    return {
      observe: (target: Element) => calls.observed.push(target),
      unobserve: (target: Element) => calls.unobserved.push(target),
      disconnect: () => {
        calls.disconnected += 1;
      },
    };
  };
  const report = (target: unknown, isIntersecting: boolean) =>
    callback([{ target, isIntersecting } as unknown as IntersectionObserverEntry], {} as IntersectionObserver);
  return { calls, factory, report };
}

const element = {} as Element;

// Both the section reveals and the price count-up wait for the same thing: the moment something first comes into view.
describe("whenVisible", () => {
  it("watches the element it is given, with the options it is given", () => {
    const { calls, factory } = fakeObserver();

    whenVisible(element, () => {}, { rootMargin: "0px 0px -8% 0px" }, factory);

    expect(calls.observed).toEqual([element]);
    expect(calls.options).toEqual({ rootMargin: "0px 0px -8% 0px" });
  });

  it("does nothing while the element is out of view", () => {
    const { factory, report } = fakeObserver();
    const onVisible = vi.fn();
    whenVisible(element, onVisible, {}, factory);

    report(element, false);

    expect(onVisible).not.toHaveBeenCalled();
  });

  it("says so once, when it comes into view, and then stops watching it", () => {
    const { calls, factory, report } = fakeObserver();
    const onVisible = vi.fn();
    whenVisible(element, onVisible, {}, factory);

    report(element, true);
    report(element, true);

    expect(onVisible).toHaveBeenCalledTimes(1);
    expect(calls.unobserved).toEqual([element]);
  });

  it("stops watching when it is cleaned up", () => {
    const { calls, factory } = fakeObserver();

    const stop = whenVisible(element, () => {}, {}, factory);
    stop();

    expect(calls.disconnected).toBe(1);
  });

  it("does not say anything after it was cleaned up", () => {
    const { factory, report } = fakeObserver();
    const onVisible = vi.fn();
    const stop = whenVisible(element, onVisible, {}, factory);

    stop();
    report(element, true);

    expect(onVisible).not.toHaveBeenCalled();
  });
});
