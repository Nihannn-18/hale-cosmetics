import type { PackagingType } from "@/lib/catalogue";
import { soapBar } from "@/lib/plate";
import { plateAccent } from "@/lib/plate-accent";

import "./product-plate.css";

// The product plate of the v2 design: shown where a product has no photograph yet. It is drawn on the same cream set the owner's
// photographs are shot on, with the container on the left and its printed box on the right, at the same place and scale as in the
// photograph, so a plate and a photograph sit side by side as one family (the only difference is that a plate has no ingredient props).
// The drawings are in product-plate.css. The product's name is real text on the label and on the box.
type PlateProps = {
  name: string;
  size?: string | null;
  packaging: PackagingType;
  // True when the name is written beside the plate (a card, a cart line): the plate then hides from screen readers instead of repeating it.
  decorative?: boolean;
};

function Label({ name, rule = true }: { name: string; rule?: boolean }) {
  return (
    <>
      <div className="plate2__brand">HALE</div>
      <div className="plate2__title">{name}</div>
      {rule ? <div className="plate2__rule" /> : null}
    </>
  );
}

function Container({ packaging, name }: { packaging: PackagingType; name: string }) {
  switch (packaging) {
    case "DROPPER":
      return (
        <div className="plate2-dropper" data-packaging="dropper">
          <div className="plate2-dropper__bulb" />
          <div className="plate2-dropper__collar" />
          <div className="plate2-dropper__ring" />
          <div className="plate2-dropper__bottle">
            <div className="plate2-dropper__shine" />
            <div className="plate2-dropper__label">
              <Label name={name} />
            </div>
          </div>
        </div>
      );
    case "JAR":
      return (
        <div className="plate2-jar" data-packaging="jar">
          <div className="plate2-jar__lid" />
          <div className="plate2-jar__body">
            <div className="plate2-jar__label">
              <Label name={name} rule={false} />
            </div>
          </div>
        </div>
      );
    case "TUBE":
      return (
        <div className="plate2-tube" data-packaging="tube">
          <div className="plate2-tube__cap" />
          <div className="plate2-tube__body">
            <div className="plate2-tube__crimp" />
            <div className="plate2-tube__label">
              <Label name={name} />
            </div>
          </div>
        </div>
      );
    case "SOAP":
      return (
        <div className="plate2-soap" data-packaging="soap">
          <div className="plate2-soap__box">
            <Label name={name} rule={false} />
            <div className="plate2-soap__rule" />
          </div>
          <div className="plate2-soap__bar" />
        </div>
      );
    case "OIL_BOTTLE":
      return (
        <div className="plate2-oil" data-packaging="oil">
          <div className="plate2-oil__cap" />
          <div className="plate2-oil__neck" />
          <div className="plate2-oil__body">
            <div className="plate2-oil__shine" />
            <div className="plate2-oil__label">
              <Label name={name} rule={false} />
            </div>
          </div>
        </div>
      );
  }
}

export function ProductPlate({ name, size, packaging, decorative = false }: PlateProps) {
  const description = size ? `${name}, ${size}` : name;
  const accessibility = decorative ? { "aria-hidden": true as const } : { role: "img" as const, "aria-label": description };

  return (
    <div
      className="plate2"
      data-accent={plateAccent(name, packaging)}
      data-bar={packaging === "SOAP" ? soapBar(name) : undefined}
      {...accessibility}
    >
      <div className="plate2__wall" />
      <div className="plate2__light" />
      <div className="plate2__dapple">
        <i />
        <i />
        <i />
      </div>
      <div className="plate2__flowers">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="plate2__floor" />
      <div className="plate2__horizon" />
      <div className="plate2__plinth" />
      <div className="plate2__plinth-base" />
      <div className="plate2__contact" />
      <div className="plate2__group">
        <Container packaging={packaging} name={name} />
        <div className="plate2__box">
          <div className="plate2__box-spine" />
          <div className="plate2__box-top" />
          <div className="plate2__box-foot">{size ? <span className="plate2__box-size" data-size={size} /> : null}</div>
          <div className="plate2__box-front">
            <span className="plate2__box-leaf" />
            <span className="plate2__box-brand">HALE</span>
            <span className="plate2__box-sub">COSMETICS</span>
            <span className="plate2__box-name">{name}</span>
            <span className="plate2__box-swatch" />
          </div>
        </div>
      </div>
    </div>
  );
}
