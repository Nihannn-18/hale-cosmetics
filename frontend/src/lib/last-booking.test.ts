import { describe, expect, it } from "vitest";

import { anAppointment } from "@/lib/booking-fixtures";
import {
  LAST_BOOKING_KEY,
  describeLastBooking,
  parseLastBooking,
  readLastBookingText,
  saveLastBooking,
  type BookingStorage,
} from "@/lib/last-booking";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: BookingStorage & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
  return storage;
}

// "Request received" shows the request that was just sent. It is kept in the tab's sessionStorage (it goes when the tab
// closes), not in the address.
describe("the last booking request", () => {
  it("is saved and read back whole", () => {
    const storage = fakeStorage();

    saveLastBooking(anAppointment(), storage);

    expect(parseLastBooking(readLastBookingText(storage))).toEqual(anAppointment());
  });

  it("is saved under its own key, apart from the last order", () => {
    const storage = fakeStorage();

    saveLastBooking(anAppointment(), storage);

    expect([...storage.data.keys()]).toEqual([LAST_BOOKING_KEY]);
    expect(LAST_BOOKING_KEY).not.toBe("hale-last-order-v1");
  });

  it("is nothing when nothing was saved", () => {
    expect(readLastBookingText(fakeStorage())).toBeNull();
    expect(parseLastBooking(null)).toBeNull();
    expect(parseLastBooking("")).toBeNull();
  });

  it("is nothing, and never throws, when what was saved is damaged or not an appointment", () => {
    for (const bad of ["{", "[]", "null", "42", '{"refNo":42}', '{"refNo":"BKG-1"}', JSON.stringify({ ...anAppointment(), status: "SHIPPED" })]) {
      expect(parseLastBooking(bad), bad).toBeNull();
    }
  });

  it("does not crash when the browser will not give or take storage", () => {
    const blocked: BookingStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };

    expect(() => saveLastBooking(anAppointment(), blocked)).not.toThrow();
    expect(readLastBookingText(blocked)).toBeNull();
    expect(readLastBookingText(null)).toBeNull();
    expect(() => saveLastBooking(anAppointment(), null)).not.toThrow();
  });
});

describe("describeLastBooking", () => {
  it("is loading while the page has not read storage yet (the server, and hydration)", () => {
    expect(describeLastBooking(undefined)).toEqual({ kind: "loading" });
  });

  it("shows the request when there is one", () => {
    expect(describeLastBooking(JSON.stringify(anAppointment()))).toEqual({ kind: "booking", booking: anAppointment() });
  });

  it("is nothing to show when nothing was saved or what was saved is not an appointment, so the page sends the person away", () => {
    expect(describeLastBooking(null)).toEqual({ kind: "none" });
    expect(describeLastBooking("")).toEqual({ kind: "none" });
    expect(describeLastBooking("{not json")).toEqual({ kind: "none" });
    expect(describeLastBooking('{"refNo":"BKG-1"}')).toEqual({ kind: "none" });
  });
});
