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

// The Consultation request design: who you are and what concerns you on the left, a date and a time on the right, and Send request.
describe("ConsultationFormView", () => {
  it("asks a guest for a name, a phone and an email, as the design words them", () => {
    const html = view();

    expect(html).toContain("Full name");
    expect(html).toContain('placeholder="Nethmi Perera"');
    expect(html).toContain("Phone number");
    expect(html).toContain('placeholder="07x xxx xxxx"');
    expect(html).toContain("Email");
    expect(html).toContain('placeholder="you@example.lk"');
  });

  it("asks what the person would like help with, and that is optional", () => {
    const html = view();

    expect(html).toContain("What would you like help with?");
    expect(html).toContain('placeholder="A few words about your skin"');
    expect(html).not.toMatch(/required/i);
  });

  it("offers the date and time pickers", () => {
    const html = view();

    expect(html).toContain("Preferred date");
    expect(html).toContain("Preferred time");
  });

  it("says Send request, and that nothing is reserved until the owner confirms (rule R2), with no promise of when", () => {
    const html = view();

    expect(html).toContain("Send request");
    expect(html).toContain("Nothing is reserved until we confirm.");
    expect(html).not.toMatch(/working day|within one|same day/i);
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
    expect(html).not.toContain('placeholder="you@example.lk"');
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
    expect(html).not.toContain("Send request");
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
