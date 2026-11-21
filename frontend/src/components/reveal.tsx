"use client";

import { useEffect, useRef, useState, type ComponentProps, type Ref } from "react";

import { whenVisible } from "@/lib/visible";

// The design's rootMargin: a section counts as in view when it is 8 percent of the screen above the bottom edge.
const REVEAL_ROOT_MARGIN = "0px 0px -8% 0px";

type Props = Omit<ComponentProps<"section">, "ref"> & { as?: "div" | "section" };

// The part without hooks, so it can be tested. How it looks is in globals.css, keyed on `data-reveal`.
export function RevealView({ shown, as = "div", elementRef, ...rest }: Props & { shown: boolean; elementRef?: Ref<HTMLElement> }) {
  const Element = as;
  return <Element ref={elementRef as Ref<HTMLDivElement>} data-reveal={shown ? "shown" : "pending"} {...rest} />;
}

// A landing page section that fades and rises 16 px into place the first time it scrolls into view (Hale Landing.dc.html, 800 ms).
// The server draws it "pending", which only hides it where scripts run and motion is welcome (see globals.css), so without scripts
// or with reduced motion nothing is ever hidden. The effect marks the page as running (which also cancels a five second safety that
// shows everything if the scripts never start) and watches for the section to come into view.
export function Reveal(props: Props) {
  const [shown, setShown] = useState(false);
  const element = useRef<HTMLElement>(null);

  useEffect(() => {
    document.documentElement.dataset.hydrated = "";
    const node = element.current;
    if (!node) return;
    return whenVisible(node, () => setShown(true), { rootMargin: REVEAL_ROOT_MARGIN });
  }, []);

  return <RevealView {...props} shown={shown} elementRef={element} />;
}
