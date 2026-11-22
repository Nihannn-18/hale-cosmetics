// The navigation pill follows the page's scroll (DS-v2-Motion.dc.html, "Scroll"): it condenses once the page has scrolled past 80 px, hides
// when the person scrolls down past 220 px and comes back as soon as they scroll up. A few pixels of movement either way is jitter and is
// ignored. Someone who has asked for reduced motion never has it hide. These are the landing board's thresholds.
export type NavState = { scrolled: boolean; hidden: boolean };

const CONDENSE_AFTER = 80;
const HIDE_AFTER = 220;
const JITTER = 4;

export function nextNavState(state: NavState, y: number, lastY: number, allowHide = true): NavState {
  const down = y > lastY + JITTER;
  const up = y < lastY - JITTER;

  let hidden = state.hidden;
  if (down && y > HIDE_AFTER) hidden = true;
  if (up) hidden = false;
  if (!allowHide) hidden = false;

  return { scrolled: y > CONDENSE_AFTER, hidden };
}
