import type { CSSProperties } from "react";

import { ProductPlate } from "@/components/product-plate";
import type { Product } from "@/lib/catalogue";
import { pickPlates } from "@/lib/owner-panel";

// Where up to three plates sit in the panel (percent of its width and height), and when in the 16 second drift each
// one starts, so they never move together.
const PLACES = [
  { left: "8%", top: "12%", width: "40%", delay: "0s" },
  { left: "42%", top: "38%", width: "46%", delay: "-5s" },
  { left: "12%", top: "62%", width: "30%", delay: "-10s" },
] as const;

// Five petals fanned from one point: a lotus, one of the botanical shapes the design brief names. It sits behind the
// plates in blush and champagne at low strength, with a thin ring around it.
function Lotus() {
  const petal = "M200 330 C 160 270, 160 190, 200 120 C 240 190, 240 270, 200 330 Z";

  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      className="drift absolute -right-[10%] -top-[8%] w-[84%]"
      style={{ "--drift-delay": "-3s" } as CSSProperties}
    >
      <circle cx="200" cy="205" r="170" className="stroke-champagne-500/30" strokeWidth="1" />
      {[-64, -32, 0, 32, 64].map((angle) => (
        <path
          key={angle}
          d={petal}
          transform={`rotate(${angle} 200 330)`}
          className="fill-blush-100/70 stroke-champagne-500/35"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

// The right half of the owner's sign in. The design leaves it as a sand gradient for the owner's own imagery. The
// dashboard has no 3D, so until that imagery exists this is a still composition: a lotus and the plates of some of
// the real products, drifting very slowly. It is decoration only, so screen readers skip all of it.
export function OwnerPanel({ products }: { products: Product[] }) {
  return (
    <div aria-hidden="true" className="sand-panel relative min-h-[280px] overflow-hidden">
      <Lotus />
      {pickPlates(products, PLACES.length).map((product, index) => {
        const place = PLACES[index];
        return (
          <div
            key={product.id}
            className="drift absolute transition-opacity duration-(--motion-reveal) ease-hale starting:opacity-0"
            style={{ left: place.left, top: place.top, width: place.width, "--drift-delay": place.delay } as CSSProperties}
          >
            <ProductPlate product={product} decorative tilt={false} />
          </div>
        );
      })}
    </div>
  );
}
