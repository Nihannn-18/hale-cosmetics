import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ConsultationFormView } from "@/components/consultation-form";
import { DateTimePicker } from "@/components/date-time-picker";
import type { ColomboNow } from "@/lib/booking-time";
import type { ConsultationValues } from "@/lib/consultation";
import { findAll } from "@/lib/test-tree";

const NOW: ColomboNow = { date: "2026-11-25", minutes: 12 * 60 };
const EMPTY: ConsultationValues = { fullName: "", phone: "", email: "", concern: "", date: "", slot: "" };

type Props = Parameters<typeof ConsultationFormView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    kind: "consultation",
    values: EMPTY,
    errors: {},
    now: NOW,
    account: null,
    busy: false,
    onField: () => {},
    onDate: () => {},
    onSlot: () => {},
    onSubmit: () => {},
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<ConsultationFormView {...props(overrides)} />);

// The request form of the Consultation request and Treatment request boards (Public-v2-Booking).
describe("ConsultationFormView", () => {
  it("asks a guest for a name, a phone and an email, as the design words them", () => {
    const html = view();

    expect(html).toContain("Who the consultation is for");
    expect(html).toContain("Full name");
    expect(html).toContain('placeholder="Your name"');
    expect(html).toContain("Phone number");
    expect(html).toContain('placeholder="07x xxx xxxx"');
    expect(html).toContain("Email");
    expect(html).toContain('placeholder="you@example.com"');
  });

  it("asks what the person would like help with, and that is optional", () => {
    const html = view();

    expect(html).toMatch(/<h2[^>]*><label for="request-note">What would you like help with\?<\/label><\/h2>/);
    expect(html).toContain('placeholder="Optional"');
    expect(html).toContain(">Optional<");
    expect(html).not.toMatch(/required/i);
  });

  it("offers the date and time pickers", () => {
    const html = view();

    expect(html).toContain("Pick a day");
    expect(html).toContain("Pick a time");
  });

  it("says Send the request, and that what is picked is a preference and not a booking (rule R2), with no promise of when", () => {
    const html = view();

    expect(html).toContain("Send the request");
    expect(html).toContain("a preference, not a booking");
    expect(html).not.toMatch(/working day|within one|same day/i);
  });

  it("counts the note against the 1000 characters the API allows, and says it is optional", () => {
    const html = view({ values: { ...EMPTY, concern: "Dry skin" } });

    expect(html).toContain("8 / 1,000");
    expect(html).toContain(">Optional<");
  });

  it("lets a note of exactly 1000 characters through: it is only over at 1001", () => {
    const exact = view({ values: { ...EMPTY, concern: "x".repeat(1000) } });
    const over = view({ values: { ...EMPTY, concern: "x".repeat(1001) } });

    expect(exact).toContain("1,000 / 1,000");
    expect(exact).not.toContain("Over the limit");
    expect(over).toContain("Over the limit");
    expect(over).toContain("Take out 1 and it will send.");
  });

  it("keeps a note that is too long, and says by how much it is over, in clay, without cutting it", () => {
    const long = "x".repeat(1060);
    const html = view({ values: { ...EMPTY, concern: long } });

    expect(html).toContain(long);
    expect(html).toContain("1,060 / 1,000");
    expect(html).toContain("Over the limit");
    expect(html).toContain("That is 1,060 characters. Take out 60 and it will send.");
    expect(html).toContain("border-clay");
  });

  it("is the treatment request when it is told so: no contact heading, 'Anything we should know?', and a line that sending books nothing", () => {
    const html = view({ kind: "treatment", account: { fullName: "Nimali Perera", email: "nimali@example.lk" } });

    expect(html).not.toContain("Who the consultation is for");
    expect(html).toMatch(/<label for="request-note">Anything we should know\?<\/label>/);
    expect(html).toContain("Sending this does not book anything. It reaches the owner as a request, and we call you back.");
    expect(html).toContain("Send the request");
  });

  it("shows what was typed", () => {
    const html = view({ values: { ...EMPTY, fullName: "Nimali Perera", phone: "0771234567", email: "n@e.lk", concern: "Dry skin" } });

    expect(html).toContain('value="Nimali Perera"');
    expect(html).toContain('value="0771234567"');
    expect(html).toContain('value="n@e.lk"');
    expect(html).toContain(">Dry skin</textarea>");
  });

  it("asks a logged-in customer for no contact details and says who the request is from", () => {
    const html = view({ account: { fullName: "Nimali Perera", email: "nimali@example.lk" } });

    expect(html).toContain("Requesting as");
    expect(html).toContain("Nimali Perera");
    expect(html).toContain("(nimali@example.lk)");
    expect(html).not.toContain("Full name");
    expect(html).not.toContain("Phone number");
    expect(html).not.toContain('placeholder="you@example.com"');
  });

  it("shows what is wrong with a field next to that field", () => {
    const html = view({
      errors: {
        fullName: "Enter your name.",
        phone: "Enter a Sri Lankan phone number, for example 077 123 4567.",
        email: "Please enter a full email address.",
        concern: "Use 1000 characters or fewer.",
        date: "Choose a preferred date.",
        slot: "Choose a preferred time.",
      },
    });

    for (const message of [
      "Enter your name.",
      "Enter a Sri Lankan phone number, for example 077 123 4567.",
      "Please enter a full email address.",
      "Use 1000 characters or fewer.",
      "Choose a preferred date.",
      "Choose a preferred time.",
    ]) {
      expect(html, message).toContain(message);
    }
  });

  it("shows a refusal that belongs to no field above the button, so it is never lost", () => {
    const html = view({ formError: "Too many attempts. Please wait 2 minutes and try again." });

    expect(html).toContain("Too many attempts. Please wait 2 minutes and try again.");
    expect(html).toContain('role="alert"');
  });

  it("holds the button and says it is sending while the request is on its way", () => {
    const html = view({ busy: true });

    expect(html).toMatch(/<button[^>]*type="submit"[^>]*\sdisabled=""/);
    expect(html).toContain("Sending");
    expect(html).not.toContain("Send the request");
    expect(html).toContain('aria-busy="true"');
  });

  it("leaves the button free to press when nothing is being sent", () => {
    expect(view()).not.toMatch(/<button[^>]*type="submit"[^>]*\sdisabled=""/);
  });

  it("is a form that would post and that the page always stops, so nothing typed can end up in the address", () => {
    const html = view();

    expect(html).toContain('method="post"');
    expect(html).toContain('noValidate=""');
  });
});

function handlers() {
  const calls: string[] = [];
  const tree = ConsultationFormView(
    props({
      onField: (field, value) => calls.push(`${field}:${value}`),
      onDate: (date) => calls.push(`date:${date}`),
      onSlot: (slot) => calls.push(`slot:${slot}`),
      onSubmit: () => calls.push("submit"),
    }),
  );
  const form = findAll(tree, (element) => element.type === "form")[0];
  const field = (name: string) => findAll(tree, (element) => element.props.name === name)[0];
  const picker = findAll(tree, (element) => element.type === DateTimePicker)[0];
  return { calls, form, field, picker };
}

describe("ConsultationFormView handlers", () => {
  it("stops the browser from sending the form and asks the page to send the request", () => {
    const { calls, form } = handlers();
    const preventDefault = vi.fn();

    (form.props.onSubmit as (event: { preventDefault: () => void }) => void)({ preventDefault });

    expect(preventDefault).toHaveBeenCalledOnce();
    expect(calls).toEqual(["submit"]);
  });

  it("passes what is typed in each field to the page under that field's name", () => {
    const { calls, field } = handlers();
    const type = (name: string, value: string) =>
      (field(name).props.onChange as (event: { target: { value: string } }) => void)({ target: { value } });

    type("fullName", "Nimali");
    type("phone", "0771234567");
    type("email", "n@e.lk");
    type("concern", "Dry skin");

    expect(calls).toEqual(["fullName:Nimali", "phone:0771234567", "email:n@e.lk", "concern:Dry skin"]);
  });

  it("hands the pickers the page's own date and time handlers, today's date, and what is chosen", () => {
    const { calls, picker } = handlers();

    (picker.props.onDate as (date: string) => void)("2026-11-26");
    (picker.props.onSlot as (slot: string) => void)("11.00");

    expect(calls).toEqual(["date:2026-11-26", "slot:11.00"]);
    expect(picker.props.now).toEqual(NOW);
  });

  it("gives the pickers the date and time problems", () => {
    const tree = ConsultationFormView(props({ errors: { date: "D", slot: "S" } }));
    const picker = findAll(tree, (element) => element.type === DateTimePicker)[0];

    expect(picker.props.dateError).toBe("D");
    expect(picker.props.slotError).toBe("S");
  });
});
