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

// The Track an order design: a reference and the phone the order was made with, "Find my order", and below the result.
describe("TrackFormView", () => {
  it("asks for the reference and the phone, and offers Find my order", () => {
    const html = view();

    expect(html).toContain("Reference number");
    expect(html).toContain("Phone number");
    expect(html).toContain('placeholder="ORD-000000"');
    expect(html).toContain('placeholder="07x xxx xxxx"');
    expect(html).toContain("Find my order");
    expect(html).not.toContain("HAL-0000-0000");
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

  it("holds the button and says it is working while it looks the order up", () => {
    const html = view({ searching: true });

    expect(html).toMatch(/<button[^>]*\sdisabled=""/);
    expect(html).toContain("Finding");
    expect(html).not.toContain("Find my order");
    expect(html).toContain('aria-busy="true"');
  });

  it("says, for an order that was not found, what the design says and gives the shop's phone number", () => {
    const html = view({ outcome: { status: "notfound", subject: "order" } });

    expect(html).toContain("No order matches that reference and phone number.");
    expect(html).toContain(`Check the reference on your confirmation, or call us on ${business.phone}.`);
    expect(html).toContain("border-clay-500/40");
  });

  it("turns only the reference line clay for a miss, as the design does, and never says which part was wrong", () => {
    const html = view({ outcome: { status: "notfound", subject: "order" } });

    expect(html.match(/aria-invalid="true"/g)).toHaveLength(1);
    expect(html).not.toContain("text-clay-500");
    expect(html).not.toMatch(/phone number is (wrong|incorrect)/i);
  });

  it("shows a failure in the same kind of box, with its own words, and does not flag the reference", () => {
    const html = view({ outcome: { status: "error", message: "We could not reach the server. Check your connection and try again." } });

    expect(html).toContain("We could not reach the server. Check your connection and try again.");
    expect(html).not.toContain("No order matches");
    expect(html).not.toContain("aria-invalid");
  });

  it("shows the order card for an order that was found", () => {
    const html = view({ outcome: { status: "found", order: anOrder({ total: "13950.00" }) } });

    expect(html).toContain("ORD-000123");
    expect(html).toContain("Placed 20 Nov 2026 · Rs. 13,950");
    expect(html).not.toContain("No order matches");
  });

  it("says, for a booking that was not found, that no booking matches, and keeps the order wording for an order", () => {
    const booking = view({ outcome: { status: "notfound", subject: "booking" } });
    const order = view({ outcome: { status: "notfound", subject: "order" } });

    expect(booking).toContain("No booking matches that reference and phone number.");
    expect(booking).not.toContain("No order matches");
    expect(booking).toContain(`Check the reference on your confirmation, or call us on ${business.phone}.`);
    expect(order).toContain("No order matches that reference and phone number.");
    expect(order).not.toContain("No booking matches");
  });

  it("shows the booking card for a booking request that was found, and not the order card", () => {
    const html = view({ outcome: { status: "foundBooking", booking: anAppointment() } });

    expect(html).toContain("BKG-000045");
    expect(html).toContain("Your request is pending. We will confirm it with you.");
    expect(html).not.toContain("No booking matches");
    expect(html).not.toContain("Placed");
  });

  it("asks for the reference from an order or a booking confirmation, as the field says", () => {
    expect(view()).toContain('placeholder="ORD-000000"');
  });

  it("leaves the button free to press when nothing is being looked up", () => {
    expect(view()).not.toMatch(/<button[^>]*\sdisabled=""/);
  });

  it("keeps a polite live region on the page at all times, so a result is announced when it arrives", () => {
    expect(view()).toContain('aria-live="polite"');
    expect(view({ outcome: { status: "notfound", subject: "order" } })).toContain('aria-live="polite"');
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
