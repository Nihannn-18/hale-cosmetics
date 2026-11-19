import type { Customer, CustomerRow } from "@/lib/customers";

// Customers as the owner's endpoints send them, for tests (and nothing else): a row of the list and the whole customer.
export function aCustomerRow(overrides: Partial<CustomerRow> = {}): CustomerRow {
  return {
    id: 31,
    fullName: "Nethmi Perera",
    phone: "94771234567",
    email: "nethmi@example.com",
    hasAccount: true,
    orderCount: 6,
    bookingCount: 3,
    eligibility: { eligible: true },
    ...overrides,
  };
}

export function aCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 31,
    fullName: "Nethmi Perera",
    phone: "94771234567",
    email: "nethmi@example.com",
    address: "42/3 Test Avenue, Nugegoda",
    hasAccount: true,
    createdAt: "2026-10-28T04:10:00Z",
    eligibility: {
      customerId: 31,
      eligible: true,
      reason: null,
      decidingRecord: {
        id: 5,
        appointmentId: 12,
        customerId: 31,
        outcome: "SUITABLE",
        revoked: false,
        createdAt: "2026-10-28T09:00:00Z",
      },
    },
    orderCount: 3,
    bookingCount: 3,
    orders: [
      { id: 55, orderNo: "ORD-000055", status: "COMPLETED", total: "13950.00", createdAt: "2026-11-08T04:00:00Z" },
      { id: 41, orderNo: "ORD-000041", status: "CANCELLED", total: "2500.00", createdAt: "2026-10-19T04:00:00Z" },
      { id: 30, orderNo: "ORD-000030", status: "PLACED", total: "4000.00", createdAt: "2026-09-27T04:00:00Z" },
    ],
    appointments: [
      {
        id: 17,
        refNo: "BKG-000017",
        type: "TREATMENT",
        status: "REQUESTED",
        serviceName: "Hydra Facial",
        requestedStart: "2026-11-14T05:00:00Z",
        createdAt: "2026-11-08T04:10:00Z",
      },
      {
        id: 12,
        refNo: "BKG-000012",
        type: "CONSULTATION",
        status: "COMPLETED",
        requestedStart: "2026-10-28T05:00:00Z",
        confirmedStart: "2026-10-28T05:30:00Z",
        createdAt: "2026-10-20T04:10:00Z",
      },
      {
        id: 9,
        refNo: "BKG-000009",
        type: "TREATMENT",
        status: "CANCELLED",
        serviceName: "Facials",
        requestedStart: "2026-10-02T05:00:00Z",
        createdAt: "2026-09-20T04:10:00Z",
      },
    ],
    ...overrides,
  };
}
