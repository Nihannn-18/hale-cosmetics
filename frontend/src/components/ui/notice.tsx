// The notice (DS-v2-Components.dc.html, "Overlays"): a glass pill with a check and a few words, in from the top right over the public
// pages (or the top centre in the dashboard) in 450 ms, a hairline shrinking beneath the words over its three seconds, then out on the
// same curve. Two parts: the pill is for the eye (hidden from a screen reader, and it keeps its words while it fades out), and a hidden
// line that is always on the page is the polite announcement, so each new notice is read out once. The page decides when it is shown.
const PLACEMENT = {
  "top-right": "right-[clamp(14px,4vw,32px)] top-28",
  "top-center": "left-1/2 top-[18px] -translate-x-1/2",
} as const;

export function Notice({
  message,
  visible,
  tone = "photo",
  placement = "top-right",
}: {
  message: string;
  visible: boolean;
  // Dark glass over a photograph on the public site, over the near-white surface in the dashboard.
  tone?: "photo" | "app";
  placement?: keyof typeof PLACEMENT;
}) {
  return (
    <div className={`pointer-events-none fixed z-110 ${PLACEMENT[placement]}`}>
      <div
        aria-hidden="true"
        className={`w-max min-w-[220px] max-w-[min(360px,calc(100vw-28px))] rounded-pill px-5 py-3.5 transition-[opacity,translate] duration-450 ease-inout motion-reduce:transition-opacity motion-reduce:duration-200 ${
          tone === "app" ? "glass-app" : "glass-photo"
        } ${visible ? "translate-y-0 opacity-100" : "-translate-y-2.5 opacity-0"}`}
      >
        <div className="flex items-center gap-3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5 10 17.5 19 7" />
          </svg>
          <span className="text-[15px] font-medium">{message}</span>
        </div>
        <div className="mt-2.5 h-px bg-paper/28">
          <div className={`h-px bg-paper ${visible ? "notice-line" : ""}`} />
        </div>
      </div>
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {visible ? message : ""}
      </p>
    </div>
  );
}
