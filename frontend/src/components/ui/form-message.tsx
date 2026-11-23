import type { ReactNode } from "react";

// A message about the whole form, above its fields (Public-v2-SignIn): "Email or password is incorrect." in clay, "Too many attempts ..." in
// amber, with a small round icon. It is an alert, so a screen reader says it when it appears. `onDark` is the owner's sign in card
// (Admin-v2-SignIn): the same two messages as a wash over the glass, with a line round it and pale text.
export function FormMessage({ tone = "clay", onDark = false, children }: { tone?: "clay" | "amber"; onDark?: boolean; children: ReactNode }) {
  const look = onDark
    ? tone === "amber"
      ? "rounded-card border border-amber-glass-line/32 bg-amber/34 px-4 py-3.5 text-amber-wash-ink"
      : "rounded-card border border-clay-glass-line/34 bg-clay/30 px-4 py-3.5 text-clay-wash-ink"
    : tone === "amber"
      ? "rounded-card bg-amber-tint px-[18px] py-[15px] text-amber"
      : "rounded-card bg-clay-tint px-[18px] py-[15px] text-clay";
  const icon = onDark ? (tone === "amber" ? "text-amber-glass" : "text-clay-glass") : "";

  return (
    <div role="alert" className={`animate-rise flex items-start gap-[11px] ${look}`}>
      <svg className={`mt-0.5 flex-none ${icon}`} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        {tone === "amber" ? (
          <>
            <path d="M12 7.5v5" />
            <path d="M12 16.4h.01" />
          </>
        ) : (
          <>
            <path d="M12 7v6" />
            <path d="M12 16.5h.01" />
          </>
        )}
      </svg>
      <span className="text-[15px] leading-[23px]">{children}</span>
    </div>
  );
}

// Which tone a refusal gets: "Too many attempts" waits, so it is amber; anything else stopped something, so it is clay.
export function toneFor(message: string): "clay" | "amber" {
  return /too many/i.test(message) ? "amber" : "clay";
}
