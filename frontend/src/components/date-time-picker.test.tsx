import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { DateTimePicker } from "@/components/date-time-picker";
import type { ColomboNow } from "@/lib/booking-time";
import { findAll } from "@/lib/test-tree";

// Wednesday 25 November 2026, noon in Colombo. The grid starts on Monday the 23rd.
const NOW: ColomboNow = { date: "2026-11-25", minutes: 12 * 60 };

type Props = Parameters<typeof DateTimePicker>[0];

function props(overrides: Partial<Props> = {}): Props {
  return { now: NOW, date: "", slot: "", onDate: () => {}, onSlot: () => {}, ...overrides };
}

const html = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<DateTimePicker {...props(overrides)} />);

function buttons(overrides: Partial<Props> = {}) {
  const tree = DateTimePicker(props(overrides));
  return findAll(tree, (element) => element.type === "button").map((element) => ({
    label: element.props["aria-label"] as string | undefined,
    disabled: element.props.disabled === true,
    pressed: element.props["aria-pressed"],
    click: element.props.onClick as () => void,
    element,
  }));
}

const days = (overrides: Partial<Props> = {}) => buttons(overrides).filter((button) => button.label !== undefined && /day \d/.test(button.label));
const slots = (overrides: Partial<Props> = {}) => buttons(overrides).filter((button) => button.label === undefined || !/day \d/.test(button.label));

// "Pick a day" and "Pick a time" (Public-v2-Booking, "Consultation request"): a grid of 28 days with the early ones greyed out, and six times.
describe("DateTimePicker", () => {
  it("shows a placeholder, and no day to press, until it knows today's date (the server and hydration)", () => {
    const markup = html({ now: null });

    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("skeleton");
    expect(markup).not.toMatch(/<button/);
  });

  it("labels the two groups as the board does, and says that what is picked is a preference, not a booking (rule R2)", () => {
    const markup = html();

    expect(markup).toMatch(/<h2[^>]*>Pick a day<\/h2>/);
    expect(markup).toMatch(/<h2[^>]*>Pick a time<\/h2>/);
    expect(markup.match(/role="group"/g)).toHaveLength(2);
    expect(markup).toContain("The day you pick is a preference, not a booking.");
    expect(markup).toContain("Six slots a day. The one you pick is a preference, not a booking.");
  });

  it("draws the design's weekday headings, Monday first, hidden from a screen reader because every day is labelled in full", () => {
    const markup = html();

    const headings = [...markup.matchAll(/aria-hidden="true" class="[^"]*">([A-Z])<\/div>/g)].map((match) => match[1]);

    expect(headings).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
  });

  // WCAG 2.5.3 (label in name): a person who says what they see ("1") must be understood by speech control, so each day's accessible
  // name starts with the number written on the button, then says the whole date for a screen reader.
  it("names each day starting with the number written on its button, then the whole date", () => {
    const buttonsMarkup = [...html().matchAll(/<button[^>]*aria-label="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
    const visible = buttonsMarkup.map((match) => match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

    expect(buttonsMarkup).toHaveLength(28);
    buttonsMarkup.forEach((match, index) => {
      expect(visible[index], "the only text on a day button is its number").toMatch(/^\d{1,2}$/);
      expect(match[1].startsWith(`${visible[index]}, `), `${match[1]} for the text "${visible[index]}"`).toBe(true);
      expect(match[1]).toMatch(/day \d/);
    });
  });

  it("shows the month above the first day of a month as drawn content, not as text", () => {
    const markup = html();

    expect(markup).toMatch(/data-month="Dec"[^>]*>1<\/span>/);
    expect(markup).not.toMatch(/>Dec</);
    expect(markup).toContain("before:content-[attr(data-month)]");
    // small and quiet above the number
    expect(markup).toContain("before:text-[10px] before:font-medium before:opacity-70");
  });

  it("offers 28 days and six times", () => {
    expect(days()).toHaveLength(28);
    expect(slots()).toHaveLength(6);
  });

  it("writes each day in full for a screen reader, after the number written on the button", () => {
    const labels = days().map((day) => day.label);

    expect(labels[0]).toBe("23, Monday 23 November 2026");
    expect(labels[2]).toBe("25, Wednesday 25 November 2026");
    expect(labels[27]).toBe("20, Sunday 20 December 2026");
  });

  it("greys out and disables the days before today, and leaves today and later open", () => {
    const grid = days();

    expect(grid.filter((day) => day.disabled).map((day) => day.label)).toEqual(["23, Monday 23 November 2026", "24, Tuesday 24 November 2026"]);
    expect(grid[2].disabled).toBe(false);
    expect(html()).toContain("bg-paper-glint font-medium text-ink-faint");
  });

  it("numbers the days by their day of the month, and names the month on the first", () => {
    const markup = html();

    expect(markup).toContain(">25<");
    expect(markup).toContain('data-month="Dec"');
    expect(markup.match(/data-month="/g)).toHaveLength(1);
    expect(markup).not.toContain('data-month="Nov"');
  });

  it("says which months the grid covers", () => {
    expect(html()).toContain("November to December 2026");
  });

  it("marks the chosen day as pressed, in ink, and no other", () => {
    const grid = days({ date: "2026-11-27" });

    expect(grid.filter((day) => day.pressed === true).map((day) => day.label)).toEqual(["27, Friday 27 November 2026"]);
    expect(html({ date: "2026-11-27" })).toContain("border-ink bg-ink font-semibold text-paper");
    expect(html()).not.toContain("border-ink bg-ink");
  });

  it("tells the page which day was pressed", () => {
    const onDate = vi.fn();

    days({ onDate })[4].click();

    expect(onDate).toHaveBeenCalledWith("2026-11-27");
  });

  it("offers the design's six times and marks none of them taken, because they are only suggestions", () => {
    const markup = html();

    for (const slot of ["9.30", "11.00", "12.30", "14.00", "15.30", "16.30"]) expect(markup, slot).toContain(`>${slot}<`);
    expect(markup).not.toMatch(/taken/i);
  });

  it("marks the chosen time as pressed and tells the page which time was pressed", () => {
    const onSlot = vi.fn();

    expect(slots({ slot: "14.00" }).filter((slot) => slot.pressed === true)).toHaveLength(1);
    slots({ onSlot })[3].click();

    expect(onSlot).toHaveBeenCalledWith("14.00");
  });

  it("leaves every time open until a day is chosen", () => {
    expect(slots().filter((slot) => slot.disabled)).toHaveLength(0);
  });

  it("closes the times that have passed when today is chosen, and no others", () => {
    const closed = slots({ date: "2026-11-25" }).filter((slot) => slot.disabled);

    expect(closed).toHaveLength(2);
    expect(slots({ date: "2026-11-25" }).map((slot) => slot.disabled)).toEqual([true, true, false, false, false, false]);
  });

  it("leaves every time open on a later day", () => {
    expect(slots({ date: "2026-11-26" }).filter((slot) => slot.disabled)).toHaveLength(0);
  });

  it("is made of buttons that do not send the form", () => {
    for (const button of buttons()) expect(button.element.props.type).toBe("button");
  });

  it("shows what is wrong with the date and the time under each, and ties the message to its group for a screen reader", () => {
    const markup = html({ dateError: "Choose a preferred date.", slotError: "Choose a preferred time." });

    expect(markup).toContain("Choose a preferred date.");
    expect(markup).toContain("Choose a preferred time.");
    expect(markup.match(/role="alert"/g)).toHaveLength(2);
    expect(markup.match(/aria-describedby="[^"]+"/g)).toHaveLength(2);
    expect(markup).toContain('id="request-date-message"');
    expect(markup).toContain('id="request-slot-message"');
  });

  it("turns the calendar's box and its line clay when the day is missing, and says nothing is chosen yet", () => {
    const missing = html({ dateError: "Choose a preferred date." });

    expect(missing).toMatch(/rounded-card border p-5 [^"]*border-clay/);
    expect(missing).toContain("Nothing is chosen yet.");
    expect(html()).not.toContain("border-clay");
    expect(html()).not.toContain("Nothing is chosen yet.");
  });

  it("closes a time that has passed today and says so, in words as well as in grey", () => {
    const markup = html({ date: "2026-11-25" });

    expect(markup.match(/>passed</g)).toHaveLength(2);
    expect(html({ date: "2026-11-26" })).not.toContain("passed");
  });

  it("draws the times as round pills, three across and two on a narrow page, and a legend under the days", () => {
    const markup = html();

    expect(markup).toContain("grid-cols-3 gap-2.5 @max-[560px]/page:grid-cols-2");
    expect(markup).toContain("h-[54px]");
    expect(markup).toContain("rounded-pill");
    for (const word of ["Chosen", "Open", "Past"]) expect(markup).toContain(`${word}</span>`);
  });

  it("has no first-round tokens", () => {
    expect(html({ date: "2026-11-27" })).not.toMatch(/espresso|champagne|uppercase|tracking-/);
  });

  it("shows no alert when nothing is wrong", () => {
    expect(html()).not.toContain('role="alert"');
    expect(html()).not.toContain("aria-describedby");
  });
});
