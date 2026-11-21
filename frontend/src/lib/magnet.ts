import type { MouseEvent } from "react";

// The hero's dark button leans toward the pointer (Hale Landing.dc.html): ((x - left) / width - 0.5) * 7 across and
// ((y - top) / height - 0.5) * 5 down, in pixels, so at most 3.5 and 2.5. The Design System calls it "up to 3px".
export const MAGNET_X = 7;
export const MAGNET_Y = 5;

type Box = { left: number; top: number; width: number; height: number };

export function magnetOffset(box: Box, point: { x: number; y: number }): { x: number; y: number } {
  if (box.width <= 0 || box.height <= 0) return { x: 0, y: 0 };
  return {
    x: ((point.x - box.left) / box.width - 0.5) * MAGNET_X,
    y: ((point.y - box.top) / box.height - 0.5) * MAGNET_Y,
  };
}

// The two handlers for the button. They move the element itself (its `translate`), so no part of the page is drawn again for every
// movement of the pointer. Someone who has asked for reduced motion gets a button that stays where it is.
export function magnetHandlers(reducedMotion: () => boolean) {
  return {
    onMouseMove(event: MouseEvent<HTMLElement>) {
      if (reducedMotion()) return;
      const target = event.currentTarget;
      const { x, y } = magnetOffset(target.getBoundingClientRect(), { x: event.clientX, y: event.clientY });
      target.style.translate = `${x}px ${y}px`;
    },
    onMouseLeave(event: MouseEvent<HTMLElement>) {
      event.currentTarget.style.translate = "";
    },
  };
}
