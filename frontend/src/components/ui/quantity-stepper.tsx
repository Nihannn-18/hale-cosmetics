import { MAX_QUANTITY_PER_PRODUCT } from "@/lib/cart";

type QuantityStepperProps = {
  value: number;
  onChange: (next: number) => void;
  // The product's name, so a screen reader hears which product a button changes.
  label?: string;
  min?: number;
  max?: number;
  // 48 px high by default; 56 px on the product page; 44 px on a line of the cart page; 36 px in the drawer.
  size?: "default" | "large" | "cart" | "compact";
};

const SIZES = {
  default: { box: "h-12", button: "size-12", value: "min-w-11 t-button" },
  large: { box: "h-14", button: "h-14 w-[52px]", value: "min-w-11 t-button" },
  cart: { box: "h-11", button: "size-11", value: "min-w-7 text-[16px] font-medium" },
  compact: { box: "h-9", button: "size-9 pointer-coarse:size-11", value: "min-w-6 text-[15px] font-medium" },
} as const;

// The quantity stepper (DS-v2-Components.dc.html): a fully round box with a minus, the number and a plus. It only reports what was
// asked for; the page decides what to do (and the cart keeps it between the least and the most). In the cart it can go to nothing,
// which removes the line.
export function QuantityStepper({ value, onChange, label, min = 1, max = MAX_QUANTITY_PER_PRODUCT, size = "default" }: QuantityStepperProps) {
  const look = SIZES[size];
  const of = label ? ` of ${label}` : "";
  const button = `${look.button} grid place-items-center rounded-pill text-[20px] text-ink focus-visible:focus-ring disabled:cursor-not-allowed disabled:text-ink-faint`;

  return (
    <div className={`inline-flex items-center rounded-pill border border-line-2 ${look.box}`}>
      <button type="button" aria-label={`Decrease quantity${of}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={button}>
        −
      </button>
      <span aria-live="polite" aria-atomic="true" className={`${look.value} text-center tabular-nums`}>
        {value}
      </span>
      <button type="button" aria-label={`Increase quantity${of}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>
        +
      </button>
    </div>
  );
}
