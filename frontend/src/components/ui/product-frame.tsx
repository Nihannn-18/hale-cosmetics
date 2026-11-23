"use client";

import { useState } from "react";

import { ProductPlate } from "@/components/ui/product-plate";
import type { PackagingType } from "@/lib/catalogue";

// The product picture of the v2 design (DS-v2-Pictures.dc.html). Every product is photographed on the same set, portrait 3:4, so the
// frame is the photograph: edge to edge, clipped by the 8 px corner, with no white mat and no padding. It sits on cream while it loads,
// with a cream shimmer behind it, and the owner's photographs are never graded. With no photograph yet it shows the plate on the same set.
//
// Crops, all inside the safe box: 3:4 shows everything; 4:5 trims only the top; 1:1 trims the top and the bottom, centred 62 percent down;
// a 64, 48 or 40 px thumbnail crops to the product group (about 1.75 times zoomed, centred 50 percent across and 60 percent down). A wide
// frame never holds a product photograph, so there is no such ratio.
export type Ratio = "3:4" | "4:5" | "1:1";
export type Thumb = 64 | 48 | 40;

type ViewProps = {
  name: string;
  size?: string | null;
  packaging: PackagingType;
  imageUrl?: string | null;
  imageAlt?: string | null;
  ratio?: Ratio;
  // A table, cart or summary thumbnail instead of a frame.
  thumb?: Thumb;
  outOfStock?: boolean;
  // The name is written beside the picture, so a screen reader does not need it said again.
  decorative?: boolean;
  // The chips in its corners (Out of stock, Picture could not load). A crop that is only a preview, such as the round and square ones beside
  // the dashboard's photograph field, is too small to hold them and leaves them to the main frame.
  chips?: boolean;
  // Carries the name that morphs into the product page's picture. Only a real photograph has anything to morph.
  morph?: boolean;
  // The picture could not load, so the plate stands in.
  failed: boolean;
  onFail: () => void;
};

// Where the picture sits in its frame, and the plate with it: a thumbnail looks at the product group, 4:5 keeps the bottom, 1:1 sits low.
const POSITION: Record<Ratio, string> = { "3:4": "50% 50%", "4:5": "50% 100%", "1:1": "50% 62%" };
const FRAME: Record<Ratio, string> = { "3:4": "aspect-photo", "4:5": "aspect-[4/5]", "1:1": "aspect-square" };
const THUMB: Record<Thumb, string> = { 64: "size-16 rounded-panel", 48: "size-12 rounded-pill", 40: "size-10 rounded-thumb" };
const GROUP = "50% 60%";
const ZOOM = 1.75;

const CHIP = "glass-photo absolute inline-flex items-center rounded-pill font-semibold";

export function ProductFrameView({
  name,
  size,
  packaging,
  imageUrl,
  imageAlt,
  ratio = "3:4",
  thumb,
  outOfStock = false,
  decorative = false,
  chips = true,
  morph = false,
  failed,
  onFail,
}: ViewProps) {
  const hasPhoto = Boolean(imageUrl) && !failed;
  const position = thumb ? GROUP : (POSITION[ratio] ?? POSITION["3:4"]);
  const [, y] = position.split(" ");
  const shape = thumb ? THUMB[thumb] : `w-full rounded-card ${FRAME[ratio] ?? FRAME["3:4"]}`;
  const zoomed = thumb ? { scale: ZOOM, transformOrigin: GROUP } : {};

  return (
    <div className={`relative overflow-hidden bg-cream ${shape} ${morph ? "product-morph" : ""}`}>
      {hasPhoto ? (
        <>
          <span aria-hidden="true" className="skeleton-cream absolute inset-0" />
          {/* eslint-disable-next-line @next/next/no-img-element -- the photographs are uploaded and served by the API, so their host is not known to next/image */}
          <img
            src={imageUrl ?? undefined}
            alt={decorative ? "" : (imageAlt ?? name)}
            loading="lazy"
            decoding="async"
            onError={onFail}
            // A picture that failed before the page woke up reports nothing, so ask it once it is on the page.
            ref={(img) => {
              if (img && img.complete && img.naturalWidth === 0) onFail();
            }}
            className={`photo-owner absolute inset-0 size-full object-cover ${
              thumb ? "" : "transition-transform duration-600 ease-hale group-hover/card:scale-[1.03] motion-reduce:group-hover/card:scale-100"
            }`}
            style={{ objectPosition: position, ...zoomed }}
          />
        </>
      ) : (
        // The plate is drawn 3:4; it is placed in the frame the way a photograph would be, by pinning its own point to the frame's.
        <div className="absolute left-0 w-full" style={{ top: y, translate: `0 -${y}`, ...zoomed }}>
          <ProductPlate name={name} size={size} packaging={packaging} decorative={decorative} />
        </div>
      )}

      {thumb || !chips ? null : (
        <>
          {outOfStock ? <span className={`${CHIP} left-3 top-3 h-[30px] px-3.5 text-[12px]`}>Out of stock</span> : null}
          {imageUrl && failed ? <span className={`${CHIP} bottom-3 left-3 h-7 px-3 text-[12px]`}>Picture could not load</span> : null}
        </>
      )}
    </div>
  );
}

export function ProductFrame(props: Omit<ViewProps, "failed" | "onFail">) {
  const [failed, setFailed] = useState(false);

  return <ProductFrameView {...props} failed={failed} onFail={() => setFailed(true)} />;
}
