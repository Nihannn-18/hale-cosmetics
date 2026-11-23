"use client";

import { useState, type ComponentProps } from "react";

// A password field of the v2 design (Public-v2-SignIn): the same labelled input and line under it as every field, with a round 40 px button
// at its end that shows or hides what is typed. The button says what it will do, and tells a screen reader whether the password is shown.
export function PasswordField({
  label,
  error,
  hint,
  onDark = false,
  id,
  ...input
}: Omit<ComponentProps<"input">, "type"> & { label: string; error?: string; hint?: string; onDark?: boolean }) {
  const [shown, setShown] = useState(false);
  const inputId = id ?? input.name;
  const messageId = `${inputId}-message`;

  return (
    <div>
      <label
        htmlFor={inputId}
        className={
          onDark
            ? `block text-[13px] leading-[18px] font-semibold ${error ? "text-clay-glass" : "text-paper/80"}`
            : `block t-label ${error ? "text-clay" : "text-ink-2"}`
        }
      >
        {label}
      </label>
      <div
        className={`field-line mt-1.5 flex items-center ${
          onDark
            ? `[--field-line-focus:var(--color-paper)] ${error ? "border-b-2 border-clay-soft" : "border-b border-paper/34"}`
            : error
              ? "border-b-2 border-clay"
              : "border-b border-line-2"
        }`}
      >
        <input
          id={inputId}
          type={shown ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={`h-[50px] min-w-0 flex-1 bg-transparent t-body outline-none ${onDark ? "text-paper" : "text-ink"} ${shown ? "" : "[letter-spacing:0.14em]"}`}
          {...input}
        />
        <button
          type="button"
          aria-label={shown ? "Hide the password" : "Show the password"}
          aria-pressed={shown}
          onClick={() => setShown((current) => !current)}
          className={`inline-flex size-10 flex-none items-center justify-center rounded-pill focus-visible:focus-ring pointer-coarse:size-11 ${onDark ? "text-paper/72" : "text-ink-3"}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.8 12S6.5 6.2 12 6.2 21.2 12 21.2 12 17.5 17.8 12 17.8 2.8 12 2.8 12Z" />
            <path d="M12 9.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2Z" />
            {shown ? <path d="M4 4 20 20" /> : null}
          </svg>
        </button>
      </div>
      {error ? (
        <p id={messageId} role="alert" className={`animate-rise mt-2 t-small ${onDark ? "text-clay-glass" : "text-clay"}`}>
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className={`mt-2 t-small ${onDark ? "text-paper/74" : "text-ink-3"}`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
