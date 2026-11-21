import { MAX_QUANTITY_PER_PRODUCT } from "@/lib/cart";

type QuantityStepperProps = {
  value: number;
  onChange: (next: number) => void;
  // The product's name, so a screen reader hears which product a button changes.
  label?: string;
  min?: number;
  max?: number;
  // Large on the product page, small on each cart line.
  size?: "large" | "small";
};

const SIZES = {
  large: { box: "h-12 border-espresso-900/22", button: "h-[46px] w-11 text-[17px]", value: "w-10 text-[15px]" },
  small: { box: "h-[38px] pointer-coarse:h-11 border-espresso-900/20", button: "h-9 w-[38px] text-[15px] pointer-coarse:size-11", value: "w-8 text-[14px]" },
} as const;

// The minus, the number and the plus from the design. It only reports what was asked for; the page decides what to do
// (and the cart keeps it between the least and the most).
export function QuantityStepper({
  value,
  onChange,
  label,
  min = 1,
  max = MAX_QUANTITY_PER_PRODUCT,
  size = "large",
}: QuantityStepperProps) {
  const look = SIZES[size];
  const of = label ? ` of ${label}` : "";
  const button = `${look.button} grid place-items-center text-espresso-900 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:text-espresso-900`;

  return (
    <div className={`inline-flex items-center rounded-md border ${look.box}`}>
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
