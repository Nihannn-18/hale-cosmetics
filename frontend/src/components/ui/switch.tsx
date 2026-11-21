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
