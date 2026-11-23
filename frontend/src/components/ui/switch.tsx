import { useId } from "react";

// The switch (DS-v2-Components.dc.html): a 56 by 32 px track, green when it is on and grey when it is off, with a 26 px knob that slides
// 24 px (320 ms). It is a real switch for a screen reader, named by its label, and at least 44 px to hit.
export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-3.5 rounded-pill focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-8 w-14 shrink-0 items-center rounded-pill p-[3px] transition-colors duration-(--t-move) ease-hale ${checked ? "bg-green" : "bg-line-2"}`}
      >
        <span
          className={`size-[26px] rounded-pill bg-paper shadow-[0_1px_3px_rgba(17,17,17,0.25)] transition-transform duration-(--t-move) ease-hale ${checked ? "translate-x-6" : ""}`}
        />
      </span>
      <span className="t-body text-ink">{label}</span>
    </button>
  );
}

// A switch in a row of a dashboard form (Admin-v2-Catalogue, "Show on the shop"): the words and a line of help at the left, a 42 by 24 px
// track at the right that is green when on and grey when off, with an 18 px knob that slides 18 px (200 ms). It is a real switch for a
// screen reader, named by its label and described by its help, and the button around the track is 44 px so a thumb can hit it.
export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const hintId = useId();

  return (
    <div className="flex items-center justify-between gap-3.5">
      <div>
        <div className="text-[14px] font-medium">{label}</div>
        {hint ? (
          <div id={hintId} className="text-[12px] leading-[18px] text-ink-3">
            {hint}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={hint ? hintId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-pill focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`relative inline-block h-6 w-[42px] rounded-pill transition-colors duration-200 ease-hale ${checked ? "bg-green" : "bg-line-2"}`}
        >
          <span
            className={`absolute top-[3px] size-[18px] rounded-pill bg-paper shadow-[0_1px_3px_rgba(17,17,17,0.26)] transition-[left] duration-200 ease-hale ${
              checked ? "left-[21px]" : "left-[3px]"
            }`}
          />
        </span>
      </button>
    </div>
  );
}
