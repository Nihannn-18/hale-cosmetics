import type { Invoice, InvoiceRow } from "@/lib/invoices";

// Invoices as the owner's endpoints send them, for tests (and nothing else): a row of the list and the whole invoice.
export function anInvoiceRow(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 8,
    invoiceNo: "HC-0008",
    status: "UNPAID",
    issueDate: "2026-11-08",
    customerId: 31,
    customerName: "Nethmi Perera",
    customerPhone: "94771234567",
    source: { type: "ORDER", id: 55, refNo: "ORD-000055" },
    total: "13950.00",
    paid: "0.00",
    balance: "13950.00",
    ...overrides,
  };
}

export function anInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 8,
    invoiceNo: "HC-0008",
    status: "PARTIALLY_PAID",
    issueDate: "2026-11-08",
    customer: { id: 31, fullName: "Nethmi Perera", phone: "94771234567", email: "nethmi@example.com" },
    source: { type: "ORDER", id: 55, refNo: "ORD-000055" },
    lines: [
      { description: "Alpha Arbutin Serum", quantity: 2, unitPrice: "2000.00", lineTotal: "4000.00" },
      { description: "Pimple Care Cream", quantity: 1, unitPrice: "3000.00", lineTotal: "3000.00" },
      { description: "Delivery", quantity: 1, unitPrice: "450.00", lineTotal: "450.00" },
    ],
    subtotal: "7450.00",
    discount: "750.00",
    total: "6700.00",
    paid: "2000.00",
    balance: "4700.00",
    payments: [{ method: "CASH", amount: "2000.00", paidOn: "2026-11-08" }],
    ...overrides,
  };
}
