import type { UseFormRegisterReturn } from "react-hook-form";

// The two choices of the checkout (Public-v2-Shopping, "Checkout"): Delivery or Collection, Cash or Bank transfer. They are real radio
// buttons, so the keyboard and a screen reader work as they should, drawn as the design's round 48 px pills: ink with a white word when
// chosen, a line and a quiet word when not.
export function ChoicePills({
  label,
  options,
  defaultValue,
  registration,
}: {
  // What the group is, for a screen reader ("Delivery or collection").
  label: string;
  options: { value: string; label: string }[];
  // The choice that is selected to begin with. It is written on the radio itself (defaultChecked), so it is right from the first paint
  // and does not wait for the form library to set it after the page loads.
  defaultValue: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="mt-3.5 flex flex-wrap gap-2.5">
      {options.map((option) => (
        <label
          key={option.value}
          className="press inline-flex h-12 cursor-pointer items-center rounded-pill border border-line-2 bg-paper px-[22px] text-[16px] font-medium text-ink-2 transition-colors duration-(--t-state) ease-linear has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:focus-ring pointer-coarse:min-h-11"
        >
          <input type="radio" value={option.value} defaultChecked={option.value === defaultValue} className="sr-only" {...registration} />
          {option.label}
        </label>
      ))}
    </div>
  );
}
