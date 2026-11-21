// "Tell me the first time this comes into view." The section reveals and the price count-up both wait for it. The browser's
// IntersectionObserver does the watching; it is passed in, so the rule can be tested without a browser.
export type ObserverLike = {
  observe(target: Element): void;
  unobserve(target: Element): void;
  disconnect(): void;
};

export type ObserverFactory = (callback: IntersectionObserverCallback, options?: IntersectionObserverInit) => ObserverLike;

const browserObserver: ObserverFactory = (callback, options) => new IntersectionObserver(callback, options);

// Calls `onVisible` once, when `element` first comes into view, and then stops watching it. Returns the function that stops
// watching early (for a component that goes away first).
export function whenVisible(
  element: Element,
  onVisible: () => void,
  options: IntersectionObserverInit = {},
  makeObserver: ObserverFactory = browserObserver,
): () => void {
  let finished = false;
  const observer = makeObserver((entries) => {
    for (const entry of entries) {
      if (finished || !entry.isIntersecting) continue;
      finished = true;
      observer.unobserve(entry.target);
      onVisible();
    }
  }, options);

  observer.observe(element);

  return () => {
    finished = true;
    observer.disconnect();
  };
}
