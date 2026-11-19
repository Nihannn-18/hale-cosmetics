import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PaymentDialog, VoidDialog } from "@/components/invoice-dialogs";
import { useSaveDialog } from "@/components/save-dialog";

// The two stateful dialogs are a hook and a view. The hook (the shared one) is replaced here by a stand-in that keeps what it was
// asked to do, so this checks the wiring: which words say it was done, where each form starts, what is checked and what is sent,
// and where a refusal lands. The view is tested in invoice-dialogs.test.tsx.
vi.mock("@/components/save-dialog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/save-dialog")>()),
  useSaveDialog: vi.fn((options: { start: () => unknown; onClose: () => void }) => ({
    form: options.start(),
    errors: {},
    error: null,
    busy: false,
    onField: () => {},
    onConfirm: () => {},
    onClose: options.onClose,
  })),
}));

const sendJson = vi.fn(async () => ({ ok: true as const, status: 200, data: {} }));
vi.mock("@/lib/browser-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/browser-api")>()),
  sendJson: (...args: unknown[]) => (sendJson as (...a: unknown[]) => unknown)(...args),
}));

// The options the last dialog gave the hook.
type Options = {
  start: () => unknown;
  prepare: (form: never) => unknown;
  send: (body: never) => Promise<unknown>;
  done: string;
  notify: (message: string) => void;
  errorKey: (field: string) => string;
  onClose: () => void;
};
const options = () => vi.mocked(useSaveDialog).mock.calls.at(-1)![0] as unknown as Options;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-19T06:00:00Z"));
  sendJson.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PaymentDialog", () => {
  const open = () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();
    PaymentDialog({ invoiceId: 8, balance: "4700.00", onSaved, onClose });
    return { onSaved, onClose };
  };

  it("starts with what is owed, paid in cash on today's date in Colombo", () => {
    open();

    expect(options().start()).toEqual({ amount: "4700", method: "CASH", date: "2026-11-19", reference: "" });
  });

  it("goes by Colombo's date, which is ahead of UTC", () => {
    vi.setSystemTime(new Date("2026-11-19T20:00:00Z"));
    open();

    expect(options().start()).toMatchObject({ date: "2026-11-20" });
  });

  it("checks the form against today's date", () => {
    open();
    const form = { amount: "100", method: "CASH", date: "2026-11-20", reference: "" };

    expect(options().prepare(form as never)).toEqual({ ok: false, errors: { paidOn: "A payment cannot be dated in the future." } });
    expect(options().prepare({ ...form, date: "2026-11-19" } as never)).toMatchObject({ ok: true });
  });

  it("sends the payment to this invoice", async () => {
    open();

    await options().send({ method: "CASH", amount: "100", paidOn: "2026-11-19" } as never);

    expect(sendJson).toHaveBeenCalledWith("POST", "/admin/invoices/8/payments", { method: "CASH", amount: "100", paidOn: "2026-11-19" });
  });

  it("says Payment recorded, to the notice it was given, and closes through the handler it was given", () => {
    const { onSaved, onClose } = open();

    expect(options().done).toBe("Payment recorded");
    expect(options().notify).toBe(onSaved);
    expect(options().onClose).toBe(onClose);
  });

  it("puts the date's problem by the date field, which the API calls paidOn, and every other problem by its own", () => {
    open();

    expect(options().errorKey("date")).toBe("paidOn");
    for (const field of ["amount", "method", "reference"]) expect(options().errorKey(field)).toBe(field);
  });
});

describe("VoidDialog", () => {
  const open = () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();
    VoidDialog({ invoiceId: 8, onSaved, onClose });
    return { onSaved, onClose };
  };

  it("starts with no reason", () => {
    open();

    expect(options().start()).toEqual({ reason: "" });
  });

  it("checks that there is a reason", () => {
    open();

    expect(options().prepare({ reason: " " } as never)).toEqual({ ok: false, errors: { reason: "Say why the invoice is being voided." } });
    expect(options().prepare({ reason: "Wrong order" } as never)).toEqual({ ok: true, body: { reason: "Wrong order" } });
  });

  it("voids this invoice", async () => {
    open();

    await options().send({ reason: "Wrong order" } as never);

    expect(sendJson).toHaveBeenCalledWith("PATCH", "/admin/invoices/8/void", { reason: "Wrong order" });
  });

  it("says Invoice voided, to the notice it was given, and closes through the handler it was given", () => {
    const { onSaved, onClose } = open();

    expect(options().done).toBe("Invoice voided");
    expect(options().notify).toBe(onSaved);
    expect(options().onClose).toBe(onClose);
  });

  it("puts a problem by the reason", () => {
    open();

    expect(options().errorKey("reason")).toBe("reason");
  });
});
