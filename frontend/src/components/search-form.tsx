import { MAX_SEARCH } from "@/lib/invoices";

// The search box of the dashboard lists (Invoices, Customers): the design's bordered box with a magnifying glass. A plain form that
// asks the server again with `?q=`, so it works without a script, with the keyboard, and a result can be bookmarked. `keep` carries
// another choice of the page (the chosen status) through the search; the page's filter pills keep the search the same way.
export function SearchForm({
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
      className="flex min-h-[38px] min-w-60 max-w-[340px] flex-1 items-center gap-[9px] rounded-[4px] border border-espresso-900/20 px-3 text-[13px] focus-within:border-espresso-900/50"
    >
      <button type="submit" aria-label="Search" className="flex size-6 flex-none items-center justify-center text-espresso-900/60">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
      </button>
      <input
        type="search"
        name="q"
        defaultValue={q}
        maxLength={MAX_SEARCH}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent py-2"
      />
      {keep ? <input type="hidden" name={keep.name} value={keep.value} /> : null}
    </form>
  );
}
