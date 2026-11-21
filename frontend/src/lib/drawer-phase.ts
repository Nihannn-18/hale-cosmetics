// The cart drawer's four phases. It slides in from the right and slides out again, so it is on the page a moment before it is in
// place (opening) and a moment after it was told to close (closing); closed is not on the page at all.
export type DrawerPhase = "closed" | "opening" | "open" | "closing";
export type DrawerEvent = "open" | "entered" | "close" | "left";

// The design's "cart drawer spring": motion.slow, 450 ms.
export const DRAWER_MS = 450;

// A timer that fires late (the drawer was closed again while it was sliding in) must not move the drawer, so every event only
// counts in the phase it belongs to.
export function nextPhase(phase: DrawerPhase, event: DrawerEvent): DrawerPhase {
  switch (event) {
    case "open":
      return phase === "closed" || phase === "closing" ? "opening" : phase;
    case "entered":
      return phase === "opening" ? "open" : phase;
    case "close":
      return phase === "opening" || phase === "open" ? "closing" : phase;
    case "left":
      return phase === "closing" ? "closed" : phase;
  }
}

export const onScreen = (phase: DrawerPhase): boolean => phase !== "closed";
export const slidIn = (phase: DrawerPhase): boolean => phase === "open";
