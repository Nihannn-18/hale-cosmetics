import Link from "next/link";

// The dashboard's 404 (Admin-v2-Core): a page, product, service or record that is not there (an old link, a mistyped number, a record that
// was deleted). It sits inside the dashboard's frame, so the menu is still there to leave by.
export default function DashboardNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-line-1 bg-paper px-8 py-18 text-center">
      <div className="font-ref text-[14px] font-medium tracking-[0.08em] text-ink-3">404</div>
      <h2 className="text-[22px] font-semibold">That page is not in the dashboard</h2>
      <p className="max-w-[420px] text-[15px] leading-6 text-ink-3">
        The link may be from an older version of the dashboard, or the record may have been deleted.
      </p>
      <Link
        href="/admin"
        className="press mt-2 inline-flex h-action items-center rounded-pill border border-ink bg-paper px-5 text-[15px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:bg-paper-glint focus-visible:focus-ring"
      >
        Back to Overview
      </Link>
    </div>
  );
}
