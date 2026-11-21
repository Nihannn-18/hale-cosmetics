import type { ComponentProps } from "react";

type TextFieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
  hint?: string;
  // Marks the field invalid (clay line, aria-invalid) without a message of its own, when the explanation is elsewhere.
  flagged?: boolean;
};

// A labelled input in the design's style: a small label above and a single line below. A problem turns the label
// and line clay-coloured and shows its message underneath; a screen reader hears the message with the field.
export function TextField({ label, error, hint, flagged, id, ...input }: TextFieldProps) {
  const inputId = id ?? input.name;
  const invalid = Boolean(error) || Boolean(flagged);
  const messageId = `${inputId}-message`;

  return (
    <div>
      <label
        htmlFor={inputId}
        className={`mb-[7px] block text-[11px] uppercase tracking-[0.14em] ${error ? "text-clay-500" : "text-espresso-900/68"}`}
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`min-h-[46px] w-full border-b bg-transparent text-[16px] ${invalid ? "border-clay-500" : "border-espresso-900/25"}`}
        {...input}
      />
      {error ? (
        <p id={messageId} role="alert" className="mt-[6px] text-[12px] text-clay-500">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-[6px] text-[12px] text-espresso-900/68">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
