import { describe, expect, it } from "vitest";

import {
  ageInDays,
  ageWords,
  attentionSections,
  attentionSentence,
  attentionTotal,
  axisWords,
  changeBetween,
  changeWords,
  geometry,
  greeting,
  longDay,
  monthLong,
  monthShort,
  niceMax,
  urgency,
  weekLabel,
  type Attention,
} from "@/lib/overview-data";

const EMPTY: Attention = {
  appointmentRequests: { count: 0, items: [] },
  ordersToConfirm: { count: 0, items: [] },
  appointmentsToComplete: { count: 0, items: [] },
  ordersInProgress: { count: 0, items: [] },
  unpaidInvoices: { count: 0, amountOutstanding: "0.00", items: [] },
  notInvoiced: { count: 0, items: [] },
  lowMaterials: { count: 0, items: [] },
  outOfStockProducts: { count: 0, items: [] },
};

const TODAY = "2026-11-23";

describe("greeting", () => {
  it("says good morning before noon, good afternoon until five and good evening after", () => {
    expect(greeting(0)).toBe("Good morning");
    expect(greeting(11 * 60 + 59)).toBe("Good morning");
    expect(greeting(12 * 60)).toBe("Good afternoon");
    expect(greeting(16 * 60 + 59)).toBe("Good afternoon");
    expect(greeting(17 * 60)).toBe("Good evening");
    expect(greeting(23 * 60 + 59)).toBe("Good evening");
  });
});

describe("longDay", () => {
  it("writes a Colombo date in full, from the date itself", () => {
    expect(longDay("2026-11-23")).toBe("Monday 23 November 2026");
    expect(longDay("2026-12-01")).toBe("Tuesday 1 December 2026");
  });
});

describe("how long something has waited", () => {
  it("counts whole Colombo days, from an instant or from a date", () => {
    expect(ageInDays("2026-11-23T01:00:00Z", TODAY)).toBe(0);
    expect(ageInDays("2026-11-20T08:00:00Z", TODAY)).toBe(3);
    expect(ageInDays("2026-11-20", TODAY)).toBe(3);
    // 20:00 UTC on the 22nd is 01:30 on the 23rd in Colombo: today.
    expect(ageInDays("2026-11-22T20:00:00Z", TODAY)).toBe(0);
    // 18:00 UTC on the 22nd is 23:30 on the 22nd in Colombo: yesterday.
    expect(ageInDays("2026-11-22T18:00:00Z", TODAY)).toBe(1);
  });

  it("is never negative", () => {
    expect(ageInDays("2026-12-25", TODAY)).toBe(0);
  });

  it("says it in the words a person would use", () => {
    expect(ageWords(0)).toBe("today");
    expect(ageWords(1)).toBe("1 day");
    expect(ageWords(2)).toBe("2 days");
    expect(ageWords(13)).toBe("13 days");
    expect(ageWords(14)).toBe("2 weeks");
    expect(ageWords(30)).toBe("4 weeks");
  });

  it("is calm for a day or two, to watch from three days and urgent from a week", () => {
    expect(urgency(0)).toBe("calm");
    expect(urgency(2)).toBe("calm");
    expect(urgency(3)).toBe("watch");
    expect(urgency(6)).toBe("watch");
    expect(urgency(7)).toBe("urgent");
    expect(urgency(40)).toBe("urgent");
  });
});

describe("attentionSections", () => {
  it("has no section for a group with nothing in it", () => {
    expect(attentionSections(EMPTY, TODAY)).toEqual([]);
  });

  it("puts the customers waiting first, then half-done work, then money, then stock", () => {
    const all: Attention = {
      appointmentRequests: { count: 1, items: [{ id: 1, refNo: "BKG-1", customerName: "A", type: "CONSULTATION", serviceName: null, requestedStart: "2026-11-25T04:00:00Z", waitingSince: "2026-11-22T04:00:00Z" }] },
      ordersToConfirm: { count: 1, items: [{ id: 2, orderNo: "ORD-2", customerName: "B", total: "2000.00", fulfilment: "COLLECTION", placedAt: "2026-11-22T04:00:00Z" }] },
      appointmentsToComplete: { count: 1, items: [{ id: 3, refNo: "BKG-3", customerName: "C", type: "TREATMENT", serviceName: "Hydra Facial", confirmedStart: "2026-11-21T04:00:00Z", confirmedEnd: "2026-11-21T05:00:00Z" }] },
      ordersInProgress: { count: 1, items: [{ id: 4, orderNo: "ORD-4", customerName: "D", status: "READY", fulfilment: "COLLECTION", total: "1500.00", since: "2026-11-20T04:00:00Z" }] },
      unpaidInvoices: { count: 1, amountOutstanding: "2000.00", items: [{ id: 5, invoiceNo: "HC-5", customerName: "E", issueDate: "2026-11-10", total: "2000.00", balance: "2000.00", status: "UNPAID" }] },
      notInvoiced: { count: 1, items: [{ kind: "ORDER", id: 6, reference: "ORD-6", customerName: "F", finishedAt: "2026-11-19T04:00:00Z" }] },
      lowMaterials: { count: 1, items: [{ id: 7, name: "Kojic acid", unit: "g", currentStock: "120", lowStockThreshold: "200" }] },
      outOfStockProducts: { count: 1, items: [{ id: 8, name: "Sunscreen Serum" }] },
    };

    const sections = attentionSections(all, TODAY);

    expect(sections.map((section) => section.key)).toEqual(["requests", "orders", "finish", "progress", "unpaid", "not-invoiced", "low", "out-of-stock"]);
  });

  it("words a request with who it is, what they asked for, when, and how long it has waited, and sends the owner to it", () => {
    const [section] = attentionSections(
      { ...EMPTY, appointmentRequests: { count: 1, items: [{ id: 9, refNo: "BKG-000009", customerName: "Nihan", type: "TREATMENT", serviceName: "Hydra Facial", requestedStart: "2026-11-28T04:00:00Z", waitingSince: "2026-11-18T04:00:00Z" }] } },
      TODAY,
    );

    expect(section.title).toBe("Appointment requests");
    expect(section.rows[0].title).toBe("Nihan · Hydra Facial");
    expect(section.rows[0].subtitle).toBe("BKG-000009 · asked for Sat 28 Nov, 9.30");
    expect(section.rows[0].age).toEqual({ words: "sent 5 days ago", urgency: "watch" });
    expect(section.rows[0].action).toEqual({ label: "Review", href: "/admin/appointments/9" });
    expect(section.tone).toBe("amber");
  });

  it("calls a consultation without a service a Consultation", () => {
    const [section] = attentionSections(
      { ...EMPTY, appointmentRequests: { count: 1, items: [{ id: 1, refNo: "BKG-1", customerName: "A", type: "CONSULTATION", serviceName: null, requestedStart: "2026-11-25T04:00:00Z", waitingSince: "2026-11-23T01:00:00Z" }] } },
      TODAY,
    );

    expect(section.rows[0].title).toBe("A · Consultation");
    expect(section.rows[0].age).toEqual({ words: "sent today", urgency: "calm" });
  });

  it("shows an order's reference, who, what it comes to (the API's own text) and whether it is a delivery", () => {
    const [section] = attentionSections(
      { ...EMPTY, ordersToConfirm: { count: 1, items: [{ id: 2, orderNo: "ORD-000002", customerName: "Visual Check", total: "3750.00", fulfilment: "DELIVERY", placedAt: "2026-11-21T04:00:00Z" }] } },
      TODAY,
    );

    expect(section.rows[0].title).toBe("ORD-000002 · Visual Check");
    expect(section.rows[0].subtitle).toBe("Rs. 3,750 · Delivery");
    expect(section.rows[0].action).toEqual({ label: "Open", href: "/admin/orders/2" });
  });

  it("says an unpaid invoice's balance and how long ago it was raised, with a button to record a payment", () => {
    const [section] = attentionSections(
      { ...EMPTY, unpaidInvoices: { count: 2, amountOutstanding: "3500.00", items: [{ id: 5, invoiceNo: "HC-0005", customerName: "E", issueDate: "2026-11-02", total: "4000.00", balance: "3500.00", status: "PARTIALLY_PAID" }] } },
      TODAY,
    );

    expect(section.why).toBe("Money still to collect: Rs. 3,500 in all.");
    expect(section.rows[0].subtitle).toBe("Rs. 3,500 still owed (part paid)");
    expect(section.rows[0].age).toEqual({ words: "raised 3 weeks ago", urgency: "urgent" });
    expect(section.rows[0].action.label).toBe("Record a payment");
  });

  it("sends an order that is finished but not invoiced to the order and an appointment to the appointment", () => {
    const [section] = attentionSections(
      { ...EMPTY, notInvoiced: { count: 2, items: [{ kind: "ORDER", id: 6, reference: "ORD-6", customerName: "F", finishedAt: "2026-11-19T04:00:00Z" }, { kind: "APPOINTMENT", id: 7, reference: "BKG-7", customerName: "G", finishedAt: "2026-11-20T04:00:00Z" }] } },
      TODAY,
    );

    expect(section.rows.map((row) => row.action.href)).toEqual(["/admin/orders/6", "/admin/appointments/7"]);
    expect(section.rows.map((row) => row.action.label)).toEqual(["Create an invoice", "Create an invoice"]);
    expect(section.rows[0].subtitle).toBe("Order, completed");
    expect(section.rows[1].subtitle).toBe("Appointment, completed");
  });

  it("shows a material's stock against its minimum in its own unit, with no age", () => {
    const [section] = attentionSections({ ...EMPTY, lowMaterials: { count: 1, items: [{ id: 7, name: "Kojic acid", unit: "g", currentStock: "120", lowStockThreshold: "200" }] } }, TODAY);

    expect(section.rows[0].title).toBe("Kojic acid");
    expect(section.rows[0].subtitle).toBe("120 g left · min 200 g");
    expect(section.rows[0].age).toBeUndefined();
    expect(section.tone).toBe("clay");
  });

  it("says how many more there are than the rows shown, and where all of them are", () => {
    const items = [1, 2, 3, 4, 5].map((id) => ({ id, orderNo: `ORD-${id}`, customerName: "X", total: "100.00", fulfilment: "COLLECTION" as const, placedAt: "2026-11-23T01:00:00Z" }));
    const [section] = attentionSections({ ...EMPTY, ordersToConfirm: { count: 12, items } }, TODAY);

    expect(section.rows).toHaveLength(5);
    expect(section.more).toEqual({ count: 7, href: "/admin/orders?status=PLACED" });
  });

  it("says no more when the rows shown are all of them", () => {
    const [section] = attentionSections({ ...EMPTY, outOfStockProducts: { count: 1, items: [{ id: 8, name: "Sunscreen Serum" }] } }, TODAY);

    expect(section.more.count).toBe(0);
    expect(section.more.href).toBe("/admin/products?show=out");
  });
});

describe("attentionTotal and the sentence", () => {
  it("adds the eight groups' counts, each thing once", () => {
    expect(attentionTotal(EMPTY)).toBe(0);
    expect(
      attentionTotal({
        appointmentRequests: { count: 1, items: [] },
        ordersToConfirm: { count: 2, items: [] },
        appointmentsToComplete: { count: 3, items: [] },
        ordersInProgress: { count: 4, items: [] },
        unpaidInvoices: { count: 5, amountOutstanding: "1.00", items: [] },
        notInvoiced: { count: 6, items: [] },
        lowMaterials: { count: 7, items: [] },
        outOfStockProducts: { count: 8, items: [] },
      }),
    ).toBe(36);
  });

  it("says that nothing is waiting, that one thing is, or how many", () => {
    expect(attentionSentence(0)).toBe("You are all caught up. Nothing is waiting for you.");
    expect(attentionSentence(1)).toBe("One thing needs you.");
    expect(attentionSentence(7)).toBe("7 things need you.");
  });
});

describe("months", () => {
  it("names a month short and long", () => {
    expect(monthShort("2026-11")).toBe("Nov");
    expect(monthShort("2026-01")).toBe("Jan");
    expect(monthLong("2026-11")).toBe("November 2026");
  });
});

describe("change from last month", () => {
  it("is a whole percent up or down", () => {
    expect(changeBetween("3000.00", "2000.00")).toEqual({ kind: "up", percent: 50 });
    expect(changeBetween("1000.00", "2000.00")).toEqual({ kind: "down", percent: 50 });
    expect(changeBetween("2000.00", "2000.00")).toEqual({ kind: "same", percent: 0 });
  });

  it("is new when last month sold nothing and none when neither did", () => {
    expect(changeBetween("500.00", "0.00")).toEqual({ kind: "new", percent: 0 });
    expect(changeBetween("0.00", "0.00")).toEqual({ kind: "none", percent: 0 });
  });

  it("rounds to the nearest whole percent, and a change that rounds to nothing is the same", () => {
    expect(changeBetween("2008.00", "2000.00")).toEqual({ kind: "same", percent: 0 });
    expect(changeBetween("2010.00", "2000.00")).toEqual({ kind: "up", percent: 1 });
    expect(changeBetween("2100.00", "2000.00")).toEqual({ kind: "up", percent: 5 });
  });

  it("puts it in words", () => {
    expect(changeWords({ kind: "up", percent: 12 })).toBe("Up 12% on last month");
    expect(changeWords({ kind: "down", percent: 8 })).toBe("Down 8% on last month");
    expect(changeWords({ kind: "same", percent: 0 })).toBe("The same as last month");
    expect(changeWords({ kind: "new", percent: 0 })).toBe("Nothing sold last month");
    expect(changeWords({ kind: "none", percent: 0 })).toBe("Nothing yet");
  });
});

describe("chart helpers", () => {
  it("reads a money text as a number for geometry, and nothing else as anything but nothing", () => {
    expect(geometry("2450.50")).toBe(2450.5);
    expect(geometry("0.00")).toBe(0);
    expect(geometry("-5.00")).toBe(0);
    expect(geometry("abc")).toBe(0);
  });

  it("ends an axis on a round number a little above the biggest value", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(1800)).toBe(2000);
    expect(niceMax(2100)).toBe(2500);
    expect(niceMax(3900)).toBe(5000);
    expect(niceMax(15000)).toBe(20000);
    expect(niceMax(100)).toBe(100);
  });

  it("writes an axis figure in short words", () => {
    expect(axisWords(800)).toBe("800");
    expect(axisWords(999)).toBe("999");
    expect(axisWords(1000)).toBe("1k");
    expect(axisWords(15000)).toBe("15k");
    expect(axisWords(2500)).toBe("2.5k");
    expect(axisWords(2_500_000)).toBe("2.5M");
    expect(axisWords(1_000_000)).toBe("1M");
  });

  it("labels a week by its Monday", () => {
    expect(weekLabel("2026-11-02")).toBe("2 Nov");
    expect(weekLabel("2026-12-28")).toBe("28 Dec");
  });
});
