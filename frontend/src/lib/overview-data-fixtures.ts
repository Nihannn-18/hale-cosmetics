import type { Activity, Attention, BestSellers, OrderStatusCounts, Sales, SalesMonth } from "@/lib/overview-data";

// Sample answers of the overview endpoints (docs/02-api-design.md, section 14b), for the tests. Every amount is a text, as the API sends it.

export function nothingWaiting(): Attention {
  return {
    appointmentRequests: { count: 0, items: [] },
    ordersToConfirm: { count: 0, items: [] },
    appointmentsToComplete: { count: 0, items: [] },
    ordersInProgress: { count: 0, items: [] },
    unpaidInvoices: { count: 0, amountOutstanding: "0.00", items: [] },
    notInvoiced: { count: 0, items: [] },
    lowMaterials: { count: 0, items: [] },
    outOfStockProducts: { count: 0, items: [] },
  };
}

export function somethingWaiting(): Attention {
  return {
    appointmentRequests: {
      count: 2,
      items: [
        { id: 11, refNo: "BKG-000011", customerName: "Nihan", type: "CONSULTATION", serviceName: null, requestedStart: "2026-11-28T04:00:00Z", waitingSince: "2026-11-18T04:00:00Z" },
        { id: 12, refNo: "BKG-000012", customerName: "Manuthi Perera", type: "TREATMENT", serviceName: "Hydra Facial", requestedStart: "2026-11-30T05:30:00Z", waitingSince: "2026-11-23T02:00:00Z" },
      ],
    },
    ordersToConfirm: { count: 1, items: [{ id: 21, orderNo: "ORD-000021", customerName: "Visual Check", total: "3750.00", fulfilment: "DELIVERY", placedAt: "2026-11-22T04:00:00Z" }] },
    appointmentsToComplete: { count: 0, items: [] },
    ordersInProgress: { count: 1, items: [{ id: 22, orderNo: "ORD-000022", customerName: "Nihan", status: "READY", fulfilment: "COLLECTION", total: "1500.00", since: "2026-11-20T04:00:00Z" }] },
    unpaidInvoices: { count: 3, amountOutstanding: "24400.00", items: [{ id: 31, invoiceNo: "HC-0031", customerName: "Nihan", issueDate: "2026-11-02", total: "2000.00", balance: "2000.00", status: "UNPAID" }] },
    notInvoiced: { count: 1, items: [{ kind: "ORDER", id: 23, reference: "ORD-000023", customerName: "Manuthi Perera", finishedAt: "2026-11-19T04:00:00Z" }] },
    lowMaterials: { count: 1, items: [{ id: 41, name: "Kojic acid", unit: "g", currentStock: "120", lowStockThreshold: "200" }] },
    outOfStockProducts: { count: 0, items: [] },
  };
}

function month(key: string, products: string, treatments: string, total: string, received: string): SalesMonth {
  return { month: key, products, treatments, total, received };
}

// November 2026 is the current month; December has not come.
export function aYearOfSales(): Sales {
  const months: SalesMonth[] = [
    month("2026-01", "0.00", "0.00", "0.00", "0.00"),
    month("2026-02", "4000.00", "1500.00", "5500.00", "5000.00"),
    month("2026-03", "0.00", "0.00", "0.00", "0.00"),
    month("2026-04", "0.00", "0.00", "0.00", "0.00"),
    month("2026-05", "0.00", "0.00", "0.00", "0.00"),
    month("2026-06", "0.00", "0.00", "0.00", "0.00"),
    month("2026-07", "0.00", "0.00", "0.00", "0.00"),
    month("2026-08", "0.00", "0.00", "0.00", "0.00"),
    month("2026-09", "0.00", "0.00", "0.00", "0.00"),
    month("2026-10", "8000.00", "2500.00", "10500.00", "9000.00"),
    month("2026-11", "12000.00", "7500.00", "19500.00", "6000.00"),
    month("2026-12", "0.00", "0.00", "0.00", "0.00"),
  ];
  return { year: 2026, months, thisMonth: months[10], lastMonth: months[9] };
}

export function someBestSellers(): BestSellers {
  return {
    month: "2026-11",
    items: [
      { name: "Hydra Facial", kind: "TREATMENT", quantity: 3, amount: "45000.00" },
      { name: "Alpha Arbutin Serum", kind: "PRODUCT", quantity: 9, amount: "18000.00" },
      { name: "SPF Cream", kind: "PRODUCT", quantity: 1, amount: "1750.00" },
    ],
  };
}

export function eightWeeks(): Activity {
  const starts = ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"];
  const orders = [1, 0, 3, 2, 4, 6, 5, 2];
  const appointments = [0, 1, 1, 2, 0, 3, 2, 1];
  return { weeks: starts.map((weekStart, index) => ({ weekStart, orders: orders[index], appointments: appointments[index] })) };
}

export function someOrders(): OrderStatusCounts {
  return { finishedDays: 30, placed: 2, confirmed: 1, ready: 1, dispatched: 0, completed: 5, cancelled: 1 };
}
