import type { ComponentProps, ReactNode } from "react";

const LABEL = "mb-[7px] block text-[11px] uppercase tracking-[0.14em]";

function Message({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={id} role="alert" className="mt-[6px] text-[12px] text-clay-500">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={id} className="mt-[6px] text-[12px] text-espresso-900/55">
      {hint}
    </p>
  ) : null;
}

// A select in the same underline style as TextField.
export function SelectField({
  label,
  error,
  hint,
  id,
  children,
  ...select
}: ComponentProps<"select"> & { label: string; error?: string; hint?: string; children: ReactNode }) {
  const selectId = id ?? select.name;
  const messageId = `${selectId}-message`;
  return (
    <div>
      <label htmlFor={selectId} className={`${LABEL} ${error ? "text-clay-500" : "text-espresso-900/50"}`}>
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`min-h-11 w-full border-b bg-transparent text-[15px] ${error ? "border-clay-500" : "border-espresso-900/25"}`}
        {...select}
      >
        {children}
      </select>
      <Message id={messageId} error={error} hint={hint} />
    </div>
  );
}

// A boxed text area, as the design's Description field.
export function TextAreaField({
  label,
  error,
  hint,
  id,
  ...area
}: ComponentProps<"textarea"> & { label: string; error?: string; hint?: string }) {
  const areaId = id ?? area.name;
  const messageId = `${areaId}-message`;
  return (
    <div>
      <label htmlFor={areaId} className={`${LABEL} ${error ? "text-clay-500" : "text-espresso-900/50"}`}>
        {label}
      </label>
      <textarea
        id={areaId}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`w-full resize-y rounded-md border bg-transparent px-[14px] py-3 text-[14px] leading-[1.7] text-espresso-900 ${error ? "border-clay-500" : "border-espresso-900/20"}`}
        {...area}
      />
      <Message id={messageId} error={error} hint={hint} />
    </div>
  );
}

// The design's switch with its label: a pill that is forest green when on and grey when off.
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-[11px] text-[14px]"
    >
      <span
        aria-hidden="true"
        className={`relative h-[22px] w-10 rounded-[11px] transition-colors duration-(--motion-micro) ease-hale ${checked ? "bg-forest-500" : "bg-espresso-900/25"}`}
      >
        <span
          className={`absolute left-[3px] top-[3px] size-4 rounded-full bg-ivory transition-transform duration-(--motion-micro) ease-hale ${checked ? "translate-x-[18px]" : ""}`}
        />
      </span>
      {label}
    </button>
  );
}

// "Product saved": the design's dark toast, shown at the top of a list after a save.
export function SavedNotice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mb-5 inline-block rounded-md bg-espresso-900 px-[18px] py-[13px] text-[13px] text-ivory">
      {children}
    </p>
  );
}
