import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateInvoiceDialog } from "@/components/create-invoice-dialog";
import { useSaveDialog } from "@/components/save-dialog";

// The stateful dialog is a hook and a view. The shared hook is replaced here by a stand-in that keeps what it was asked to do, so
// this checks the wiring: where the form starts, what is checked and what is sent, and which words say it was done. The view is
// tested in create-invoice-dialog.test.tsx.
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

const sendJson = vi.fn(async () => ({ ok: true as const, status: 201, data: { id: 9 } }));
vi.mock("@/lib/browser-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/browser-api")>()),
  sendJson: (...args: unknown[]) => (sendJson as (...a: unknown[]) => unknown)(...args),
}));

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

beforeEach(() => sendJson.mockClear());
afterEach(() => vi.clearAllMocks());

describe("CreateInvoiceDialog", () => {
  const open = (source: { type: "ORDER" | "APPOINTMENT"; id: number }) => {
    const onSaved = vi.fn();
    const onClose = vi.fn();
    CreateInvoiceDialog({ source, reference: "ORD-000055", total: "3650.00", onSaved, onClose });
    return { onSaved, onClose };
  };

  it("starts with no discount", () => {
    open({ type: "ORDER", id: 55 });

    expect(options().start()).toEqual({ discount: "" });
  });

  it("makes the invoice for the order it was opened on", () => {
    open({ type: "ORDER", id: 55 });

    expect(options().prepare({ discount: "750" } as never)).toEqual({ ok: true, body: { orderId: 55, discount: "750" } });
  });

  it("makes the invoice for the appointment it was opened on", () => {
    open({ type: "APPOINTMENT", id: 17 });

    expect(options().prepare({ discount: "" } as never)).toEqual({ ok: true, body: { appointmentId: 17 } });
  });

  it("does not send a discount that is not a number", () => {
    open({ type: "ORDER", id: 55 });

    expect(options().prepare({ discount: "lots" } as never)).toEqual({ ok: false, errors: { discount: "Enter a number such as 500 or 12.5." } });
  });

  it("posts to the invoices", async () => {
    open({ type: "ORDER", id: 55 });

    await options().send({ orderId: 55 } as never);

    expect(sendJson).toHaveBeenCalledWith("POST", "/admin/invoices", { orderId: 55 });
  });

  it("says Invoice created, to the notice it was given, and closes through the handler it was given", () => {
    const { onSaved, onClose } = open({ type: "ORDER", id: 55 });

    expect(options().done).toBe("Invoice created");
    expect(options().notify).toBe(onSaved);
    expect(options().onClose).toBe(onClose);
  });

  it("puts a problem by the discount", () => {
    open({ type: "ORDER", id: 55 });

    expect(options().errorKey("discount")).toBe("discount");
  });
});
