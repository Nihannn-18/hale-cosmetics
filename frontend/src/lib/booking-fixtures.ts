import type { AppointmentResponse } from "@/lib/booking";

// An appointment as the API sends it after a request or a lookup, for tests. Not used by any page.
export function anAppointment(overrides: Partial<AppointmentResponse> = {}): AppointmentResponse {
  return {
    refNo: "BKG-000045",
    type: "CONSULTATION",
    status: "REQUESTED",
    serviceName: "Consultation",
    requestedStart: "2026-11-25T05:30:00Z",
    message: "Your request is pending. We will confirm it with you.",
    createdAt: "2026-11-20T04:35:00Z",
    ...overrides,
  };
}
