import type { ComponentProps, ReactNode } from "react";

// The form controls of the v2 design (DS-v2-Components.dc.html, "Form controls"). Every field has a visible label, a field is never
// glass, a 2 px line grows from the centre of the field's edge when it has focus (that line is its focus indicator), and an error
// fades in beneath the field and rises 4 px; nothing ever shakes. Each field takes the props of its HTML element, plus a label, an
// optional hint and an error. A problem turns the label and the line clay, and a screen reader hears the message with the field.
type Common = { label: ReactNode; error?: string; hint?: string };
// `onDark` is for a field on dark glass (the owner's sign in card, Admin-v2-SignIn): white label, line and text, and the error in the pale
// clay that holds 4.5 to 1 on the glass.
type Dark = { onDark?: boolean };
// `boxed` is the dashboard's form field (Admin-v2-Catalogue, Admin-v2-Materials, and the Record a payment dialog of Admin-v2-Billing): a 42 px box
// with an 8 px corner, 72 percent white (so it lies on a glass dialog as the board draws it) and a hairline that turns ink on focus, a 12 px label
// and a 12 px hint. The shop and the other dialogs keep the design system's underlined field.
type Boxed = { boxed?: boolean };

function labelClass(error: unknown, disabled: boolean | undefined, onDark = false, boxed = false): string {
  if (boxed) return `block text-[12px] font-semibold leading-[18px] ${error ? "text-clay" : disabled ? "text-ink-disabled" : "text-ink-2"}`;
  if (onDark) return `block text-[13px] leading-[18px] font-semibold ${error ? "text-clay-glass" : "text-paper/80"}`;
  const colour = error ? "text-clay" : disabled ? "text-ink-disabled" : "text-ink-2";
  return `block t-label ${colour}`;
}

function Message({
  id,
  error,
  hint,
  aside,
  onDark = false,
  boxed = false,
}: {
  id: string;
  error?: string;
  hint?: string;
  aside?: ReactNode;
  onDark?: boolean;
  boxed?: boolean;
}) {
  if (error) {
    return (
      <p id={id} role="alert" className={`animate-rise ${boxed ? "mt-1.5 text-[13px] leading-5" : "mt-2 t-small"} ${onDark ? "text-clay-glass" : "text-clay"}`}>
        {error}
      </p>
    );
  }
  if (!aside) {
    return hint ? (
      <p id={id} className={`${boxed ? "mt-[5px] text-[12px] leading-[18px]" : "mt-2 t-small"} ${onDark ? "text-paper/74" : "text-ink-3"}`}>
        {hint}
      </p>
    ) : null;
  }

  return (
    <div className="mt-2 flex justify-between gap-4 t-small text-ink-3">
      {hint ? <p id={id}>{hint}</p> : <span />}
      {aside}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  return error || hint ? `${id}-message` : undefined;
}

// A labelled input with a single line under it. "flagged" marks it invalid (clay line, aria-invalid) without a message of its own,
// for when the explanation is elsewhere. "mono" sets what is typed in the reference face (an order or booking reference).
export function TextField({
  label,
  error,
  hint,
  flagged,
  mono = false,
  onDark = false,
  boxed = false,
  id,
  ...input
}: ComponentProps<"input"> & Common & Dark & Boxed & { flagged?: boolean; mono?: boolean }) {
  const inputId = id ?? input.name;
  const invalid = Boolean(error) || Boolean(flagged);
  const line = onDark
    ? `[--field-line-focus:var(--color-paper)] ${invalid ? "border-b-2 border-clay-soft" : "border-b border-paper/34"}`
    : invalid
      ? "border-b-2 border-clay"
      : "border-b border-line-2";

  return (
    <div>
      <label htmlFor={inputId} className={labelClass(invalid, input.disabled, onDark, boxed)}>
        {label}
      </label>
      <div
        className={
          boxed
            ? `mt-[5px] rounded-card border bg-paper/72 transition-colors duration-(--t-state) ease-linear ${invalid ? "border-clay" : "border-line-2 focus-within:border-ink"}`
            : `field-line mt-1.5 ${line}`
        }
      >
        <input
          id={inputId}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy(inputId ?? "", error, hint)}
          className={`w-full bg-transparent outline-none disabled:text-ink-disabled ${boxed ? "h-[42px] px-3 text-[15px]" : "h-12 t-body"} ${
            onDark ? "text-paper placeholder:text-paper/60" : "text-ink placeholder:text-ink-3"
          } ${mono ? "font-ref [letter-spacing:0.02em]" : ""}`}
          {...input}
        />
      </div>
      <Message id={`${inputId}-message`} error={error} hint={hint} onDark={onDark} boxed={boxed} />
    </div>
  );
}

// A boxed text area. "counter" shows how much has been written beside the hint ("12 / 1000").
export function TextAreaField({
  label,
  error,
  hint,
  counter,
  boxed = false,
  id,
  ...area
}: ComponentProps<"textarea"> & Common & Boxed & { counter?: { length: number; max: number } }) {
  const areaId = id ?? area.name;

  return (
    <div>
      <label htmlFor={areaId} className={labelClass(error, area.disabled, false, boxed)}>
        {label}
      </label>
      <div
        className={
          boxed
            ? `mt-[5px] rounded-card border bg-paper/72 px-3 py-2.5 transition-colors duration-(--t-state) ease-linear ${error ? "border-clay" : "border-line-2 focus-within:border-ink"}`
            : `field-line mt-1.5 rounded-card border ${error ? "border-clay" : "border-line-2"} px-3.5 py-3`
        }
      >
        <textarea
          id={areaId}
          rows={5}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(areaId ?? "", error, hint)}
          className={`w-full resize-y bg-transparent text-ink outline-none placeholder:text-ink-3 disabled:text-ink-disabled ${boxed ? "text-[15px] leading-[23px]" : "t-body"}`}
          {...area}
        />
      </div>
      <Message
        id={`${areaId}-message`}
        error={error}
        hint={hint}
        boxed={boxed}
        aside={counter ? <span className="tabular-nums">{`${counter.length} / ${counter.max}`}</span> : undefined}
      />
    </div>
  );
}

// A select: a boxed 48 px field with a chevron over a real select, so the keyboard and a screen reader work as they always do.
export function SelectField({
  label,
  error,
  hint,
  boxed = false,
  id,
  children,
  ...select
}: ComponentProps<"select"> & Common & Boxed & { children: ReactNode }) {
  const selectId = id ?? select.name;

  return (
    <div>
      <label htmlFor={selectId} className={labelClass(error, select.disabled, false, boxed)}>
        {label}
      </label>
      <div
        className={
          boxed
            ? `relative mt-[5px] h-[42px] rounded-card border bg-paper/72 transition-colors duration-(--t-state) ease-linear ${error ? "border-clay" : "border-line-2 focus-within:border-ink"}`
            : `field-line relative mt-1.5 h-12 rounded-card border ${error ? "border-clay" : "border-line-2"}`
        }
      >
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(selectId ?? "", error, hint)}
          className={`absolute inset-0 size-full appearance-none bg-transparent text-ink outline-none disabled:text-ink-disabled ${boxed ? "pl-3 pr-10 text-[15px]" : "pl-3.5 pr-11 t-body"}`}
          {...select}
        >
          {children}
        </select>
        <svg
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-3"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9.5 12 15.5 18 9.5" />
        </svg>
      </div>
      <Message id={`${selectId}-message`} error={error} hint={hint} boxed={boxed} />
    </div>
  );
}

// A search field: fully round, with the search icon inside. `hideLabel` keeps the label for a screen reader only.
export function SearchField({
  label,
  error,
  hint,
  hideLabel = false,
  id,
  ...input
}: Omit<ComponentProps<"input">, "type"> & Common & { hideLabel?: boolean }) {
  const inputId = id ?? input.name;

  return (
    <div>
      {/* hideLabel keeps the label for a screen reader when the page's own words say what the field is (the shop's search). */}
      <label htmlFor={inputId} className={hideLabel ? "sr-only" : labelClass(error, input.disabled)}>
        {label}
      </label>
      <div className={`field-line ${hideLabel ? "" : "mt-1.5"} flex h-12 items-center gap-2.5 rounded-pill border border-line-2 px-[18px]`}>
        <svg
          className="shrink-0 text-ink-3"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z" />
          <path d="M15.4 15.4 20 20" />
        </svg>
        <input
          id={inputId}
          type="search"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId ?? "", error, hint)}
          className="h-full min-w-0 flex-1 bg-transparent t-body text-ink outline-none placeholder:text-ink-3"
          {...input}
        />
      </div>
      <Message id={`${inputId}-message`} error={error} hint={hint} />
    </div>
  );
}
