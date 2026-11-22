import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OutcomePanelView } from "@/components/outcome-panel";
import { ActionDialog } from "@/components/ui/dialog";
import type { ConsultationRecord } from "@/lib/admin-appointments";
import { findAll } from "@/lib/test-tree";

const RECORD: ConsultationRecord = {
  id: 5,
  appointmentId: 17,
  customerId: 3,
  outcome: "SUITABLE",
  notes: "Skin assessment, no contraindications.",
  revoked: false,
  createdAt: "2026-10-28T10:28:00Z",
};

type Props = Parameters<typeof OutcomePanelView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    type: "CONSULTATION",
    status: "CONFIRMED",
    record: undefined,
    eligibility: { eligible: false, reason: "NO_CONSULTATION" },
    canRecord: true,
    chosen: null,
    notes: "",
    errors: {},
    busy: false,
    notice: { message: "", visible: false },
    error: null,
    revokeOpen: false,
    revokeReason: "",
    revokeError: null,
    onChoose: () => {},
    onNotes: () => {},
    onSave: () => {},
    onDiscard: () => {},
    onOpenRevoke: () => {},
    onCloseRevoke: () => {},
    onRevokeReason: () => {},
    onConfirmRevoke: () => {},
    ...overrides,
  };
}

const panel = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<OutcomePanelView {...props(overrides)} />);

// The Consultation outcome card of the Appointment detail board (Admin-v2-Core): three outcomes to choose from, a note for the record, Save
// the outcome and Discard, and a clay link to revoke. Only a consultation has an outcome; a treatment shows whether the customer may
// request one (rule R1).
describe("OutcomePanelView, recording an outcome", () => {
  it("is a card headed Consultation outcome, saying what it is for", () => {
    const html = panel();

    expect(html).toMatch(/<h2[^>]*>Consultation outcome<\/h2>/);
    expect(html).toContain("This is what opens or closes the treatment pages for this customer.");
    expect(html).toContain("rounded-card border border-line-1 bg-paper");
  });

  it("offers the board's three outcomes, as a group of choices none of which is chosen yet, each a 44 px pill", () => {
    const html = panel();

    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-labelledby="outcome-label"');
    expect(html).toContain('id="outcome-label"');
    for (const label of ["Suitable", "Not suitable", "Follow-up needed"]) expect(html, label).toContain(`>${label}</button>`);
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html.match(/<button[^>]*role="radio"[^>]*class="[^"]*h-action rounded-pill/g)).toHaveLength(3);
    expect(html).not.toContain('aria-checked="true"');
  });

  it("marks the chosen outcome in its own colour (green, clay, grey), and only that one", () => {
    const colours = [
      ["SUITABLE", "border-green bg-green-tint text-green"],
      ["NOT_SUITABLE", "border-clay bg-clay-tint text-clay"],
      ["FOLLOW_UP", "border-ink-2 bg-paper-3 text-ink-2"],
    ] as const;

    for (const [outcome, classes] of colours) {
      const html = panel({ chosen: outcome });

      expect(html.match(/aria-checked="true"/g), outcome).toHaveLength(1);
      expect(html, outcome).toContain(classes);
    }
    expect(panel({ chosen: "NOT_SUITABLE" })).toMatch(/aria-checked="true"[^>]*>[\s\S]*?Not suitable/);
  });

  it("says what the chosen outcome does to the treatment pages, and nothing before one is chosen", () => {
    expect(panel()).not.toContain("treatment pages open");
    expect(panel({ chosen: "SUITABLE" })).toContain("The treatment pages open for this customer, and they can request a treatment.");
    expect(panel({ chosen: "NOT_SUITABLE" })).toContain("The treatment pages stay closed for this customer.");
    expect(panel({ chosen: "FOLLOW_UP" })).toContain("A new consultation is needed before the treatment pages open.");
  });

  it("asks for a note for the record, which is not shown to the customer", () => {
    const html = panel({ notes: "Dry skin" });

    expect(html).toContain(">Note for the record<");
    expect(html).toContain('placeholder="Not shown to the customer"');
    expect(html).toContain(">Dry skin</textarea>");
  });

  it("has Save the outcome and Discard, as the board does", () => {
    const html = panel();

    expect(html).toMatch(/<button[^>]*class="[^"]*bg-ink[^"]*"[^>]*>Save the outcome<\/button>/);
    expect(html).toMatch(/<button[^>]*class="[^"]*border-line-1[^"]*"[^>]*>Discard<\/button>/);
  });

  it("shows what is wrong with the choice or the notes", () => {
    const html = panel({ errors: { outcome: "Choose an outcome.", notes: "Use 4000 characters or fewer." } });

    expect(html).toContain("Choose an outcome.");
    expect(html).toContain("Use 4000 characters or fewer.");
  });

  it("holds both buttons and says it is saving while the outcome is on its way", () => {
    const html = panel({ busy: true });

    expect(html).toMatch(/<button[^>]*\sdisabled=""[^>]*>Saving…/);
    expect(html).toMatch(/<button[^>]*\sdisabled=""[^>]*>Discard/);
    expect(html).not.toContain(">Save the outcome<");
  });

  it("says why it did not work, and carries the notice that says it did", () => {
    expect(panel({ error: "An outcome has already been recorded for this consultation." })).toContain("An outcome has already been recorded");
    const shown = panel({ notice: { message: "Outcome saved — Suitable", visible: true } });

    expect(shown).toContain("Outcome saved — Suitable");
    expect(shown).toContain("glass-app");
  });

  it("offers no revoke link while there is nothing to revoke", () => {
    expect(panel()).not.toContain("Revoke consultation eligibility");
  });
});

describe("OutcomePanelView, an outcome that is recorded", () => {
  const recorded = (overrides: Partial<Props> = {}) => panel({ record: RECORD, canRecord: false, eligibility: { eligible: true, reason: null }, ...overrides });

  it("shows the outcome, when it was recorded, and the owner's notes, and no form", () => {
    const html = recorded();

    expect(html).toContain("Suitable");
    expect(html).toContain("28 Oct 2026");
    expect(html).toContain("Skin assessment, no contraindications.");
    expect(html).not.toContain("Save the outcome");
    expect(html).not.toContain('role="radiogroup"');
  });

  it("offers to revoke it, in clay", () => {
    const html = recorded();

    expect(html).toMatch(/<button[^>]*class="[^"]*text-clay[^"]*"[^>]*>Revoke consultation eligibility<\/button>/);
  });

  it("shows a revoked outcome as revoked, with the reason, and offers no second revoke", () => {
    const html = recorded({ record: { ...RECORD, revoked: true, revokedReason: "Skin condition changed" } });

    expect(html).toContain("Revoked");
    expect(html).toContain("Skin condition changed");
    expect(html).not.toContain("Revoke consultation eligibility");
  });

  it("says whether the customer may request treatments now", () => {
    expect(recorded()).toContain("May request treatments");
    expect(recorded({ eligibility: { eligible: false, reason: "REVOKED" } })).toContain("Outcome revoked");
  });

  it("copes with an outcome that has no notes", () => {
    const withoutNotes = { ...RECORD };
    delete withoutNotes.notes;

    expect(recorded({ record: withoutNotes })).toContain("Suitable");
  });
});

describe("OutcomePanelView, before an outcome can be recorded", () => {
  it("says, in a grey box, that the outcome can be recorded once the appointment is confirmed, and shows no form", () => {
    const html = panel({ canRecord: false, status: "REQUESTED" });

    expect(html).toMatch(/<div class="[^"]*bg-paper-3[^"]*">The outcome can be recorded once the appointment is confirmed\. Until then the customer&#x27;s treatment pages stay locked\.<\/div>/);
    expect(html).not.toContain("Save the outcome");
  });

  it("says there is none for a consultation that was rejected or cancelled", () => {
    for (const status of ["REJECTED", "CANCELLED"] as const) {
      expect(panel({ canRecord: false, status }), status).toContain("No outcome is recorded for a consultation that was rejected or cancelled.");
    }
  });
});

describe("OutcomePanelView, a treatment", () => {
  it("shows whether the customer may request treatments, from the API, and has no form to record an outcome", () => {
    const html = panel({ type: "TREATMENT", canRecord: false, eligibility: { eligible: true, reason: null, decidedAt: "2026-10-28T10:28:00Z" } });

    expect(html).toMatch(/<h2[^>]*>Treatment eligibility<\/h2>/);
    expect(html).toContain("May request treatments");
    expect(html).toContain("28 Oct 2026");
    expect(html).toContain("Outcomes are recorded on the customer&#x27;s consultation.");
    expect(html).not.toContain("Save the outcome");
    expect(html).not.toContain("Consultation outcome");
  });

  it("says why a customer may not", () => {
    expect(panel({ type: "TREATMENT", canRecord: false, eligibility: { eligible: false, reason: "FOLLOW_UP_NEEDED" } })).toContain("Last outcome: follow-up needed");
  });
});

describe("OutcomePanelView, the revoke dialog", () => {
  it("is not drawn until it is asked for", () => {
    expect(panel({ record: RECORD, canRecord: false })).not.toContain("<dialog");
  });

  it("asks for a reason, in the design's words, and revokes in clay with a cross", () => {
    const html = panel({ record: RECORD, canRecord: false, revokeOpen: true, revokeReason: "Skin changed" });

    expect(html).toContain("<dialog");
    expect(html).toContain("Revoke consultation eligibility");
    expect(html).toContain("The customer will need a new consultation before requesting treatments. A reason is required.");
    expect(html).toContain("Why, for your own records (required)");
    expect(html).toContain(">Skin changed</textarea>");
    expect(html).toMatch(/<button[^>]*bg-clay[^>]*>Revoke eligibility<\/button>/);
    expect(html).toMatch(/size-\[38px\][^"]*bg-clay/);
    expect(html).toContain(">Leave it<");
  });

  it("shows what is wrong with the reason, or why the API refused", () => {
    expect(panel({ record: RECORD, canRecord: false, revokeOpen: true, errors: { reason: "Give a reason." } })).toContain("Give a reason.");
    expect(panel({ record: RECORD, canRecord: false, revokeOpen: true, revokeError: "This outcome has already been revoked." })).toContain("This outcome has already been revoked.");
  });
});

function tree(overrides: Partial<Props> = {}) {
  return OutcomePanelView(props(overrides));
}

describe("OutcomePanelView handlers", () => {
  it("passes the chosen outcome, the notes, the save and the discard to the page", () => {
    const onChoose = vi.fn();
    const onNotes = vi.fn();
    const onSave = vi.fn();
    const onDiscard = vi.fn();
    const root = tree({ onChoose, onNotes, onSave, onDiscard });
    const radios = findAll(root, (element) => element.props.role === "radio");
    const notes = findAll(root, (element) => element.props.name === "notes")[0];
    const save = findAll(root, (element) => element.type === "button" && element.props.children === "Save the outcome")[0];
    const discard = findAll(root, (element) => element.type === "button" && element.props.children === "Discard")[0];

    for (const radio of radios) (radio.props.onClick as () => void)();
    (notes.props.onChange as (event: { target: { value: string } }) => void)({ target: { value: "Dry skin" } });
    (save.props.onClick as () => void)();
    (discard.props.onClick as () => void)();

    expect(onChoose.mock.calls.map((call) => call[0])).toEqual(["SUITABLE", "NOT_SUITABLE", "FOLLOW_UP"]);
    expect(onNotes).toHaveBeenCalledWith("Dry skin");
    expect(onSave).toHaveBeenCalledOnce();
    expect(onDiscard).toHaveBeenCalledOnce();
  });

  it("opens the revoke dialog from the clay link", () => {
    const onOpenRevoke = vi.fn();
    const root = tree({ record: RECORD, canRecord: false, onOpenRevoke });
    const link = findAll(root, (element) => element.type === "button" && element.props.children === "Revoke consultation eligibility")[0];

    (link.props.onClick as () => void)();

    expect(onOpenRevoke).toHaveBeenCalledOnce();
  });

  it("confirms and backs out of the revoke dialog", () => {
    const onConfirmRevoke = vi.fn();
    const onCloseRevoke = vi.fn();
    const dialog = findAll(tree({ record: RECORD, canRecord: false, revokeOpen: true, onConfirmRevoke, onCloseRevoke }), (element) => element.type === ActionDialog)[0];

    (dialog.props.onConfirm as () => void)();
    (dialog.props.onCancel as () => void)();

    expect(onConfirmRevoke).toHaveBeenCalledOnce();
    expect(onCloseRevoke).toHaveBeenCalledOnce();
  });
});
