import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { invoiceStatusWord } from "@/lib/invoices";
import { appointmentStatusWord } from "@/lib/booking";
import { statusWord } from "@/lib/order-status";
import { CHIP_COLOURS, STATUS_CHIPS, statusChip, type StatusKind } from "@/lib/status-chip";

import { designFile } from "./design-v2-source";

// "Status badges: the exact words, in sentence case, never anything else" (DS-v2-Components.dc.html). Every chip on every screen
// draws from one mapping: green for moving or done, amber for waiting, clay for stopped, grey for neutral. The mapping is checked
// against the words and the colours the design page draws, so a word or a colour cannot drift.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

// A colour token's hex value in globals.css: lib/status-chip.ts names tokens and holds no hex (components never hard-code colours).
function hexOf(token: string): string {
  const match = new RegExp(`--color-${token}:\\s*(#[0-9A-Fa-f]{6})`).exec(css);
  if (!match) throw new Error(`No colour token ${token}`);
  return match[1].toUpperCase();
}

const page = designFile("DS-v2-Components.dc.html");
const section = page.slice(page.indexOf("Status badges"), page.indexOf("Stepper, table, pager"));

// The design draws four groups; each chip is a span with a tint, an ink and a word.
function drawn(): Record<string, { word: string; background: string; colour: string }[]> {
  const groups: Record<string, { word: string; background: string; colour: string }[]> = {};
  let group = "";

  const pieces = section.matchAll(
    /<span style="width: 110px[^>]*>([^<]*)<\/span>|border-radius: 999px; background: (#[0-9A-F]{6}); color: (#[0-9A-F]{6}); font-size: \d+px; font-weight: 600;">([^<]*)<\/span>/g,
  );
  for (const piece of pieces) {
    if (piece[1]) {
      group = piece[1];
      groups[group] = [];
    } else {
      groups[group].push({ word: piece[4], background: piece[2], colour: piece[3] });
    }
  }
  return groups;
}

const TINTS: Record<string, string> = { "#E7F0EA": "done", "#F6EEDF": "waiting", "#F6E8E5": "stopped", "#F5F5F5": "neutral" };
const KIND: Record<string, StatusKind> = {
  Orders: "order",
  Appointments: "appointment",
  Invoices: "invoice",
  Consultation: "consultation",
};

describe("the status chips the design draws", () => {
  const groups = drawn();

  it("are four groups: orders, appointments, invoices and the consultation outcome", () => {
    expect(Object.keys(groups)).toEqual(["Orders", "Appointments", "Invoices", "Consultation"]);
    expect(Object.values(groups).map((group) => group.length)).toEqual([6, 5, 4, 3]);
  });

  describe.each(Object.entries(groups))("%s", (name, chips) => {
    it.each(chips.map((chip) => [chip.word, chip] as const))("%s has the word and the colour of the design", (word, chip) => {
      const kind = KIND[name];
      const found = Object.values(STATUS_CHIPS[kind]).find((entry) => entry.word === word);

      expect(found, `${word} is not a ${kind} status`).toBeDefined();
      expect(found?.tone).toBe(TINTS[chip.background]);

      const colours = CHIP_COLOURS[found?.tone ?? "neutral"];
      expect(hexOf(colours.ink)).toBe(chip.colour);
      expect(hexOf(colours.tint)).toBe(chip.background);
    });
  });
});

describe("the words", () => {
  it("are exactly the lifecycles of CLAUDE.md, in sentence case", () => {
    expect(Object.values(STATUS_CHIPS.order).map((entry) => entry.word)).toEqual([
      "Placed",
      "Confirmed",
      "Ready",
      "Dispatched",
      "Completed",
      "Cancelled",
    ]);
    expect(Object.values(STATUS_CHIPS.appointment).map((entry) => entry.word)).toEqual([
      "Requested",
      "Confirmed",
      "Completed",
      "Rejected",
      "Cancelled",
    ]);
    expect(Object.values(STATUS_CHIPS.invoice).map((entry) => entry.word)).toEqual(["Unpaid", "Partially paid", "Paid", "Void"]);
    expect(Object.values(STATUS_CHIPS.consultation).map((entry) => entry.word)).toEqual(["Suitable", "Not suitable", "Follow-up needed"]);
  });

  it("are the words the rest of the app already uses, so the app has one vocabulary", () => {
    for (const [status, entry] of Object.entries(STATUS_CHIPS.order)) {
      expect(entry.word).toBe(statusWord(status as Parameters<typeof statusWord>[0]));
    }
    for (const [status, entry] of Object.entries(STATUS_CHIPS.appointment)) {
      expect(entry.word).toBe(appointmentStatusWord(status as Parameters<typeof appointmentStatusWord>[0]));
    }
    for (const [status, entry] of Object.entries(STATUS_CHIPS.invoice)) {
      expect(entry.word).toBe(invoiceStatusWord(status as Parameters<typeof invoiceStatusWord>[0]));
    }
  });

  it("never include Awaiting confirmation, which is only the Overview tile's heading", () => {
    const every = Object.values(STATUS_CHIPS).flatMap((kind) => Object.values(kind).map((entry) => entry.word));

    expect(every.join(" ")).not.toMatch(/awaiting/i);
  });
});

describe("the chip classes", () => {
  it.each(Object.entries(CHIP_COLOURS))("%s is its tint behind its ink, and nothing else", (_tone, colours) => {
    expect(colours.classes).toBe(`bg-${colours.tint} text-${colours.ink}`);
  });
});

describe("statusChip", () => {
  it("gives the word and the tone of a status", () => {
    expect(statusChip("appointment", "REQUESTED")).toEqual({ word: "Requested", tone: "waiting" });
    expect(statusChip("order", "DISPATCHED")).toEqual({ word: "Dispatched", tone: "done" });
    expect(statusChip("invoice", "VOID")).toEqual({ word: "Void", tone: "stopped" });
    expect(statusChip("consultation", "FOLLOW_UP")).toEqual({ word: "Follow-up needed", tone: "waiting" });
  });

  it("falls back to a neutral chip with the raw word for a status it does not know, so a new status is never blank", () => {
    expect(statusChip("order", "SOMETHING_NEW" as never)).toEqual({ word: "Something new", tone: "neutral" });
  });
});
