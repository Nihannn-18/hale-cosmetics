import { looksLikeAnAppointment, type AppointmentResponse } from "@/lib/booking";

// The part of sessionStorage this uses, so a test can hand in a stand-in.
export type BookingStorage = Pick<Storage, "getItem" | "setItem">;

export const LAST_BOOKING_KEY = "hale-last-booking-v1";

// "Request received" shows the request that was just sent. It is kept in this tab's sessionStorage, which goes when the tab
// closes, and not in the address: a name and a time do not belong in a URL (or in a history, or a log).
export function saveLastBooking(appointment: AppointmentResponse, storage: BookingStorage | null): void {
  try {
    storage?.setItem(LAST_BOOKING_KEY, JSON.stringify(appointment));
  } catch {
    // Not saved: the page then has nothing to show and sends the person back to the treatments.
  }
}

export function readLastBookingText(storage: BookingStorage | null): string | null {
  try {
    return storage?.getItem(LAST_BOOKING_KEY) ?? null;
  } catch {
    return null;
  }
}

// What was saved, or null if there is nothing or it is not an appointment. Never throws.
export function parseLastBooking(text: string | null): AppointmentResponse | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    return looksLikeAnAppointment(data) ? data : null;
  } catch {
    return null;
  }
}

export type LastBookingView = { kind: "loading" } | { kind: "none" } | { kind: "booking"; booking: AppointmentResponse };

// What the page should do with what it read: undefined means it has not read storage yet (the server, and hydration), null
// or something that is not an appointment means there is nothing to show.
export function describeLastBooking(text: string | null | undefined): LastBookingView {
  if (text === undefined) return { kind: "loading" };
  const booking = parseLastBooking(text);
  return booking ? { kind: "booking", booking } : { kind: "none" };
}
