import Image from "next/image";
import type { CSSProperties } from "react";

import { PHOTOS, type PhotoSlot } from "@/lib/photos";

// A stock photograph in its slot (DS-v2-Components.dc.html, "The slot, and swapping a photograph"): it fills the slot edge to edge (cover),
// its focal point is the slot's own, and the shared photograph tone grades it, so pictures from different photographers belong together.
// Put it in a positioned box that gives it its shape; the photograph never decides the layout. `decorative` is for a backdrop under text,
// which a screen reader skips. `preload` is for the one picture that is the page's largest paint (the hero): it is fetched first, at high priority, and not lazily.
export function Photo({
  slot,
  sizes = "100vw",
  preload = false,
  decorative = false,
  className = "",
}: {
  slot: PhotoSlot;
  sizes?: string;
  preload?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  const photo = PHOTOS[slot];
  // A photograph with its own point on a phone takes both from custom properties; any other has its point inline.
  const focus = photo.focalPhone
    ? { style: { "--focal": photo.focal, "--focal-phone": photo.focalPhone } as CSSProperties, cls: "object-(--focal) max-[599px]:object-(--focal-phone)" }
    : { style: { objectPosition: photo.focal } as CSSProperties, cls: "" };

  return (
    <Image
      src={photo.src}
      alt={decorative ? "" : photo.alt}
      fill
      sizes={sizes}
      preload={preload}
      fetchPriority={preload ? "high" : undefined}
      className={`photo-tone object-cover ${focus.cls} ${className}`}
      style={focus.style}
    />
  );
}
