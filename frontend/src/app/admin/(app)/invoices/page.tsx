import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminInvoiceList } from "@/components/admin-invoice-list";
import { AdminLoadError } from "@/components/admin-load-error";
import { OrderPager } from "@/components/order-history";
import { loadAdminInvoices, loadAdminSummary } from "@/lib/admin-load";
import { invoicesHref, parseInvoiceSearch, parseInvoiceStatus } from "@/lib/invoices";
import { pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Invoices" };

// The owner's invoice history, with what is still outstanding (the Overview's figure): newest first, in pages of 20, optionally of one status (?status=UNPAID) and matching a search
// (?q=Nethmi). Each row opens the invoice.
export default async function InvoicesPage({ searchParams }: PageProps<"/admin/invoices">) {
  const params = await searchParams;
  const status = parseInvoiceStatus(params.status);
  const q = parseInvoiceSearch(params.q);
  const page = parsePage(params.page);
  const [result, summary] = await Promise.all([loadAdminInvoices(status, q, page), loadAdminSummary()]);

  // A page number past the last one (an old bookmark) goes back to the first page of the same status and search.
  if (result.status === "ready" && result.invoices.length === 0 && page > 1) redirect(invoicesHref({ status, q }));

  if (result.status !== "ready") {
    return <AdminLoadError title="We could not load the invoices" />;
  }

  return (
    <div>
      <AdminInvoiceList
        invoices={result.invoices}
        status={status}
        q={q}
        outstanding={summary.status === "ready" ? summary.summary.unpaidInvoices.amountOutstanding : null}
      />
      <OrderPager noun="invoices" {...pagerFor(page, result.totalPages, (target) => invoicesHref({ status, q, page: target }))} />
    </div>
  );
}
