import type { AdminAppointment, AdminAppointmentRow } from "@/lib/admin-appointments";

// Appointments as the owner's endpoints send them, for tests. Not used by any page.
export function anAdminAppointment(overrides: Partial<AdminAppointment> = {}): AdminAppointment {
  return {
    id: 17,
    refNo: "BKG-000045",
    type: "TREATMENT",
    status: "REQUESTED",
    service: { id: 2, name: "Hydra Facial", durationMinutes: 60 },
    customer: { id: 3, fullName: "Nethmi Perera", phone: "94771234567", email: "nethmi@example.lk" },
    requestedStart: "2026-11-14T05:30:00Z",
    actions: ["CONFIRM", "REJECT", "CANCEL"],
    eligibility: { eligible: true, reason: null, decidedAt: "2026-10-28T10:28:00Z" },
    canRecordOutcome: false,
    createdAt: "2026-11-08T08:42:00Z",
    ...overrides,
  };
}

export function anAdminAppointmentRow(overrides: Partial<AdminAppointmentRow> = {}): AdminAppointmentRow {
  return {
    id: 17,
    refNo: "BKG-000045",
    type: "TREATMENT",
    status: "REQUESTED",
    serviceName: "Hydra Facial",
    customerName: "Nethmi Perera",
    customerPhone: "94771234567",
    requestedStart: "2026-11-14T05:30:00Z",
    createdAt: "2026-11-08T08:42:00Z",
    ...overrides,
  };
}
