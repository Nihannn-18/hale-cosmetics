import type { ReactNode } from "react";

// A message about the whole form, above its fields (Public-v2-SignIn): "Email or password is incorrect." in clay, "Too many attempts ..." in
// amber, with a small round icon. It is an alert, so a screen reader says it when it appears.
export function FormMessage({ tone = "clay", children }: { tone?: "clay" | "amber"; children: ReactNode }) {
  const look = tone === "amber" ? "bg-amber-tint text-amber" : "bg-clay-tint text-clay";

  return (
    <div role="alert" className={`animate-rise flex items-start gap-[11px] rounded-card px-[18px] py-[15px] ${look}`}>
      <svg className="mt-0.5 flex-none" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M12 7v6" />
        <path d="M12 16.5h.01" />
      </svg>
      <span className="text-[15px] leading-[23px]">{children}</span>
    </div>
  );
}

// Which tone a refusal gets: "Too many attempts" waits, so it is amber; anything else stopped something, so it is clay.
export function toneFor(message: string): "clay" | "amber" {
  return /too many/i.test(message) ? "amber" : "clay";
}
