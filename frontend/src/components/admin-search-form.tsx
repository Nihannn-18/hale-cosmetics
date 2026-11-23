import { MAX_SEARCH } from "@/lib/invoices";

// The search box of the dashboard's lists (Admin-v2-Core, Orders): a round box 38 px high with a magnifying glass, a hairline that turns ink
// when it has focus. A plain form that asks the server again with `?q=`, so it works without a script, with the keyboard, and a result can be
// bookmarked. `keep` carries another choice of the page (the chosen status) through the search; the page's filter pills keep the search the
// same way. The words under the box are for a screen reader, which needs a label the board does not draw.
export function AdminSearchForm({
  action,
  q,
  placeholder,
  label,
  keep,
}: {
  action: string;
  q: string | undefined;
  placeholder: string;
  label: string;
  keep?: { name: string; value: string };
}) {
  return (
    <form
      action={action}
      method="get"
      role="search"
      className="flex h-[38px] min-w-[220px] max-w-[340px] flex-1 items-center gap-[9px] rounded-pill border border-line-2 bg-paper px-3.5 focus-within:border-ink pointer-coarse:h-11"
    >
      <button type="submit" aria-label="Search" className="flex size-6 flex-none items-center justify-center text-ink-3 focus-visible:focus-ring">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z" />
          <path d="M15.4 15.4 20 20" />
        </svg>
      </button>
      <input
        type="search"
        name="q"
        defaultValue={q}
        maxLength={MAX_SEARCH}
        placeholder={placeholder}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3"
      />
      {keep ? <input type="hidden" name={keep.name} value={keep.value} /> : null}
    </form>
  );
}
