import type { Summary } from "@/lib/overview";

// The dashboard summary as the API sends it, for tests (and nothing else).
export function aSummary(overrides: Partial<Summary> = {}): Summary {
  return {
    appointmentsAwaitingConfirmation: 4,
    ordersAwaitingConfirmation: 2,
    lowStockMaterials: 4,
    unpaidInvoices: { count: 3, amountOutstanding: "24400.00" },
    todaysConfirmedAppointments: 2,
    ...overrides,
  };
}
