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

// The design's "Preferred date" and "Preferred time": a grid of 28 days with the early ones greyed out, and six times.
describe("DateTimePicker", () => {
  it("shows a placeholder, and no day to press, until it knows today's date (the server and hydration)", () => {
    const markup = html({ now: null });

    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("shimmer");
    expect(markup).not.toMatch(/<button/);
  });

  it("labels the two groups as the design does", () => {
    const markup = html();

    expect(markup).toContain("Preferred date");
    expect(markup).toContain("Preferred time");
    expect(markup.match(/role="group"/g)).toHaveLength(2);
  });

  it("draws the design's weekday headings, Monday first, hidden from a screen reader because every day is labelled in full", () => {
    const markup = html();

    const headings = [...markup.matchAll(/aria-hidden="true">([A-Z])<\/div>/g)].map((match) => match[1]);

    expect(headings).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
  });

  it("offers 28 days and six times", () => {
    expect(days()).toHaveLength(28);
    expect(slots()).toHaveLength(6);
  });

  it("writes each day in full for a screen reader", () => {
    const labels = days().map((day) => day.label);

    expect(labels[0]).toBe("Monday 23 November 2026");
    expect(labels[2]).toBe("Wednesday 25 November 2026");
    expect(labels[27]).toBe("Sunday 20 December 2026");
  });

  it("greys out and disables the days before today, and leaves today and later open", () => {
    const grid = days();

    expect(grid.filter((day) => day.disabled).map((day) => day.label)).toEqual(["Monday 23 November 2026", "Tuesday 24 November 2026"]);
    expect(grid[2].disabled).toBe(false);
    expect(html()).toContain("text-espresso-900/28");
  });

  it("numbers the days by their day of the month, and names the month on the first", () => {
    const markup = html();

    expect(markup).toContain(">25<");
    expect(markup).toContain(">Dec<");
    expect(markup.match(/>Dec</g)).toHaveLength(1);
    expect(markup).not.toContain(">Nov<");
  });

  it("says which months the grid covers", () => {
    expect(html()).toContain("November to December 2026");
  });

  it("marks the chosen day as pressed, with the champagne outline, and no other", () => {
    const grid = days({ date: "2026-11-27" });

    expect(grid.filter((day) => day.pressed === true).map((day) => day.label)).toEqual(["Friday 27 November 2026"]);
    expect(html({ date: "2026-11-27" })).toContain("border-champagne-500");
    expect(html()).not.toContain("border-champagne-500");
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
    expect(markup).toContain('id="consultation-date-message"');
    expect(markup).toContain('id="consultation-slot-message"');
  });

  it("turns the label of a group with a problem clay, as the other fields do, and only that group's", () => {
    const dateLabel = /id="consultation-date-label" class="[^"]*text-clay-500/;
    const slotLabel = /id="consultation-slot-label" class="[^"]*text-clay-500/;

    expect(html({ dateError: "x" })).toMatch(dateLabel);
    expect(html({ dateError: "x" })).not.toMatch(slotLabel);
    expect(html({ slotError: "x" })).toMatch(slotLabel);
    expect(html({ slotError: "x" })).not.toMatch(dateLabel);
    expect(html()).not.toContain("text-clay-500");
  });

  it("shows no alert when nothing is wrong", () => {
    expect(html()).not.toContain('role="alert"');
    expect(html()).not.toContain("aria-describedby");
  });
});
