import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TrackFormView } from "@/components/track-form";
import { anAppointment } from "@/lib/booking-fixtures";
import { business } from "@/lib/business";
import { anOrder } from "@/lib/order-fixtures";

type Props = Parameters<typeof TrackFormView>[0];

function view(overrides: Partial<Props> = {}) {
  return renderToStaticMarkup(
    <TrackFormView
      reference=""
      phone=""
      errors={{}}
      searching={false}
      outcome={null}
      onReference={() => {}}
      onPhone={() => {}}
      onSubmit={() => {}}
      {...overrides}
    />,
  );
}

// The Track an order board (Public-v2-Shopping, "Track"): a box with the reference and the phone the order was made with, "Find my order", and below
// the result.
describe("TrackFormView", () => {
  it("asks for the reference and the phone, with the board's placeholders, and offers Find my order", () => {
    const html = view();

    expect(html).toContain(">Reference<");
    expect(html).toContain(">Phone number<");
    expect(html).toContain('placeholder="ORD-000123"');
    expect(html).toContain('placeholder="07XXXXXXXX"');
    expect(html).toContain("Find my order");
  });

  it("is a bordered box of 28 px, the two fields in two columns (one on a narrow page), the reference in the mono face", () => {
    const html = view();

    expect(html).toMatch(/<form[^>]*rounded-card border border-line-1 p-7/);
    expect(html).toContain("grid-cols-2 gap-6 @max-[560px]/page:grid-cols-1");
    expect(html).toMatch(/<input[^>]*name="reference"[^>]*font-ref|<input[^>]*font-ref[^>]*name="reference"/);
  });

  it("is a form that would post, so a reference and a phone can never end up in the address", () => {
    const html = view();

    expect(html).toContain('method="post"');
    expect(html).not.toContain('method="get"');
  });

  it("starts with the reference it was given and an empty phone", () => {
    const html = view({ reference: "ORD-000123" });

    expect(html).toContain('value="ORD-000123"');
    expect(html).toContain('value=""');
  });

  it("shows what is wrong with a field next to that field", () => {
    const html = view({ errors: { reference: "Enter the reference number from your confirmation.", phone: "Enter the phone number you ordered or booked with." } });

    expect(html).toContain("Enter the reference number from your confirmation.");
    expect(html).toContain("Enter the phone number you ordered or booked with.");
  });

  it("holds the button with a spinner and says it is working while it looks the order up", () => {
    const html = view({ searching: true });

    expect(html).toMatch(/<button[^>]*\sdisabled=""/);
    expect(html).toContain("Finding");
    expect(html).not.toContain("Find my order");
    expect(html).toContain('aria-busy="true"');
  });

  it("says, for anything that was not found, what to check and where to ask, with the shop's WhatsApp number", () => {
    const html = view({ outcome: { status: "notfound", subject: "order" } });

    expect(html).toContain("We could not find that");
    expect(html).toContain("Check the reference and the phone number. They have to be the ones on the order.");
    expect(html).toMatch(new RegExp(`<a [^>]*href="${business.whatsappUrl.replace(/[.?]/g, "\\$&")}"[^>]*>${business.phone}</a>`));
    expect(html).toContain("M15.4 15.4 20 20");
  });

  it("says the same for an order and for a booking, because the board does", () => {
    const booking = view({ outcome: { status: "notfound", subject: "booking" } });
    const order = view({ outcome: { status: "notfound", subject: "order" } });

    expect(booking).toContain("We could not find that");
    expect(order).toContain("We could not find that");
  });

  it("turns only the reference line clay for a miss, as the design does, and never says which part was wrong", () => {
    const html = view({ outcome: { status: "notfound", subject: "order" } });

    expect(html.match(/aria-invalid="true"/g)).toHaveLength(1);
    expect(html).not.toMatch(/phone number is (wrong|incorrect)/i);
  });

  it("shows a failure in a clay box with its own words, as an alert, and does not call it a miss or flag the reference", () => {
    const html = view({ outcome: { status: "error", message: "We could not reach the server. Check your connection and try again." } });

    expect(html).toContain("We could not reach the server. Check your connection and try again.");
    expect(html).toContain("border-clay bg-clay-tint");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("We could not find that");
    expect(html).not.toContain("aria-invalid");
  });

  it("shows the order card for an order that was found", () => {
    const html = view({ outcome: { status: "found", order: anOrder({ total: "13950.00" }) } });

    expect(html).toContain("ORD-000123");
    expect(html).toContain("Placed 20 Nov 2026 · Rs. 13,950");
    expect(html).not.toContain("We could not find that");
  });

  it("shows the booking card for a booking request that was found, and not the order card", () => {
    const html = view({ outcome: { status: "foundBooking", booking: anAppointment() } });

    expect(html).toContain("BKG-000045");
    expect(html).toContain("Your request is pending. We will confirm it with you.");
    expect(html).not.toContain("We could not find that");
    expect(html).not.toContain("Placed");
  });

  it("leaves the button free to press when nothing is being looked up", () => {
    expect(view()).not.toMatch(/<button[^>]*\sdisabled=""/);
  });

  it("keeps a polite live region on the page at all times, so a result is announced when it arrives", () => {
    expect(view()).toContain('aria-live="polite"');
    expect(view({ outcome: { status: "notfound", subject: "order" } })).toContain('aria-live="polite"');
  });

  it("has no first-round tokens", () => {
    const html = view({ outcome: { status: "notfound", subject: "order" } });

    expect(html).not.toMatch(/espresso|champagne|clay-500|font-display|uppercase/);
  });
});

// The view is a plain function, so it can be called and its tree read without a browser: this checks what the form's
// handlers do, which markup alone cannot show.
type Element = ReactElement<Record<string, unknown>>;

function findAll(node: ReactNode, matches: (element: Element) => boolean, found: Element[] = []): Element[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, matches, found));
  } else if (node && typeof node === "object" && "props" in node) {
    const element = node as Element;
    if (matches(element)) found.push(element);
    findAll(element.props.children as ReactNode, matches, found);
  }
  return found;
}

function handlers() {
  const calls: string[] = [];
  const tree = TrackFormView({
    reference: "",
    phone: "",
    errors: {},
    searching: false,
    outcome: null,
    onReference: (value) => calls.push(`reference:${value}`),
    onPhone: (value) => calls.push(`phone:${value}`),
    onSubmit: () => calls.push("submit"),
  });
  const form = findAll(tree, (element) => element.type === "form")[0];
  const field = (name: string) => findAll(tree, (element) => element.props.name === name)[0];
  return { calls, form, field };
}

describe("TrackFormView handlers", () => {
  it("stops the browser from sending the form and asks the page to look the order up", () => {
    const { calls, form } = handlers();
    const preventDefault = vi.fn();

    (form.props.onSubmit as (event: { preventDefault: () => void }) => void)({ preventDefault });

    expect(preventDefault).toHaveBeenCalledOnce();
    expect(calls).toEqual(["submit"]);
  });

  it("passes what is typed in each field to that field's handler and no other", () => {
    const { calls, field } = handlers();

    (field("reference").props.onChange as (event: { target: { value: string } }) => void)({ target: { value: "ORD-000123" } });
    (field("phone").props.onChange as (event: { target: { value: string } }) => void)({ target: { value: "0771234567" } });

    expect(calls).toEqual(["reference:ORD-000123", "phone:0771234567"]);
  });
});
