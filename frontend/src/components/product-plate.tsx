"use client";

import { useRef, type PointerEvent } from "react";

import type { PackagingType, Product } from "@/lib/catalogue";
import { plateTone, soapBar } from "@/lib/plate";

import "./product-plate.css";

type PlateProduct = Pick<Product, "name" | "sizeLabel" | "packagingType" | "categoryName" | "imageUrl" | "imageAlt">;

type ProductPlateProps = {
  product: PlateProduct;
  // True when the product name is written next to the plate (a card, a cart line). The plate then
  // hides from screen readers instead of repeating the name.
  decorative?: boolean;
  // The plate leans toward the cursor. Switched off where the plate is a still viewer.
  tilt?: boolean;
};

// The drawings are in product-plate.css. Each one carries the product's name (and size, where there is
// room) as real text on its label.
function Label({ name, size }: { name: string; size?: string | null }) {
  return (
    <>
      <div className="plate__brand">Hale</div>
      <div className="plate__name" data-plate-name>
        {name}
      </div>
      {size ? (
        <div className="plate__size" data-plate-size>
          {size}
        </div>
      ) : null}
    </>
  );
}

function Dropper({ name, size }: { name: string; size: string | null }) {
  return (
    <div className="plate__pack plate-dropper" data-packaging="dropper">
      <div className="plate-dropper__bulb" />
      <div className="plate-dropper__collar" />
      <div className="plate-dropper__ring" />
      <div className="plate-dropper__bottle">
        <div className="plate-dropper__shine" />
        <div className="plate-dropper__label">
          <Label name={name} size={size} />
        </div>
      </div>
    </div>
  );
}

function Slim({ name }: { name: string }) {
  return (
    <div className="plate__pack plate-slim" data-packaging="slim">
      <div className="plate-slim__cap" />
      <div className="plate-slim__neck" />
      <div className="plate-slim__body">
        <div className="plate-slim__shine" />
        <div className="plate-slim__label">
          <Label name={name} />
        </div>
      </div>
    </div>
  );
}

function Jar({ name, size }: { name: string; size: string | null }) {
  return (
    <div className="plate__pack plate-jar" data-packaging="jar">
      <div className="plate-jar__lid" />
      <div className="plate-jar__body">
        <div className="plate-jar__label">
          <Label name={name} size={size} />
        </div>
      </div>
    </div>
  );
}

function Tube({ name, size }: { name: string; size: string | null }) {
  return (
    <div className="plate__pack plate-tube" data-packaging="tube">
      <div className="plate-tube__cap" />
      <div className="plate-tube__body">
        <div className="plate-tube__crimp" />
        <div className="plate-tube__label">
          <Label name={name} size={size} />
        </div>
      </div>
    </div>
  );
}

function Soap({ name }: { name: string }) {
  return (
    <div className="plate-soap" data-packaging="soap" data-bar={soapBar(name)}>
      <div className="plate-soap__box">
        <Label name={name} />
        <div className="plate-soap__rule" />
      </div>
      <div className="plate-soap__bar" />
    </div>
  );
}

const WIDE: ReadonlySet<PackagingType> = new Set(["JAR", "SOAP"]);

function Drawing({ product }: { product: PlateProduct }) {
  switch (product.packagingType) {
    case "DROPPER":
      return <Dropper name={product.name} size={product.sizeLabel} />;
    case "OIL_BOTTLE":
      return <Slim name={product.name} />;
    case "JAR":
      return <Jar name={product.name} size={product.sizeLabel} />;
    case "TUBE":
      return <Tube name={product.name} size={product.sizeLabel} />;
    case "SOAP":
      return <Soap name={product.name} />;
  }
}

export function ProductPlate({ product, decorative = false, tilt = true }: ProductPlateProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tone = plateTone(product.categoryName);
  const hasPhoto = Boolean(product.imageUrl);
  const description = product.sizeLabel ? `${product.name}, ${product.sizeLabel}` : product.name;

  // Lean the packaging a few degrees toward the pointer. Skipped for touch and for reduced motion.
  function lean(event: PointerEvent<HTMLDivElement>) {
    const root = rootRef.current;
    if (!tilt || !root || event.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const box = root.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    root.style.setProperty("--plate-rx", `${-y * 8}deg`);
    root.style.setProperty("--plate-ry", `${x * 12}deg`);
    root.dataset.active = "";
  }

  function settle() {
    const root = rootRef.current;
    if (!root) return;
    root.style.removeProperty("--plate-rx");
    root.style.removeProperty("--plate-ry");
    delete root.dataset.active;
  }

  // A drawing is one image to a screen reader, named after the product. A photo is an <img> with alt text.
  const accessibility = hasPhoto
    ? {}
    : decorative
      ? { "aria-hidden": true as const }
      : { role: "img" as const, "aria-label": description };

  return (
    <div
      ref={rootRef}
      className="plate"
      data-tone={tone}
      data-tilt={tilt ? "on" : "off"}
      onPointerMove={lean}
      onPointerLeave={settle}
      {...accessibility}
    >
      <div className="plate__plinth" />
      <div className="plate__plinth-line" />
      <div className="plate__light" />

      {hasPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- next/image needs the image host configured; PR 6 decides where photos are served.
        <img
          className="plate__photo"
          src={product.imageUrl ?? undefined}
          alt={decorative ? "" : (product.imageAlt ?? product.name)}
        />
      ) : (
        <div className="plate__stage" data-wide={WIDE.has(product.packagingType) ? "" : undefined}>
          <div className="plate__shadow" />
          <Drawing product={product} />
        </div>
      )}
    </div>
  );
}
