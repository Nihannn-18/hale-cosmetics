import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppointmentActionsView } from "@/components/appointment-actions";
import { actionButtonLabel, orderedActions, type AppointmentAction } from "@/lib/admin-appointments";
import { ACTION_DIALOGS } from "@/lib/appointment-actions";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@/lib/booking";

// The owner's buttons on an appointment are exactly the moves the API allows, and the API gets them from one place: AppointmentStatus.actions()
// in the backend (docs/01, the appointment lifecycle). The page draws what the API's `actions` field says, so the two can only disagree
// if the buttons' order, their words or their dialogs fall out of step with the backend's own list. This reads the Java source and checks
// every status against it, so a change to the lifecycle that the screens do not follow fails here.
const BOOKING = join(__dirname, "..", "..", "..", "backend", "src", "main", "java", "lk", "halecosmetics", "backend", "booking");
const statusSource = readFileSync(join(BOOKING, "AppointmentStatus.java"), "utf8");
const actionSource = readFileSync(join(BOOKING, "AppointmentAction.java"), "utf8");

// `case REQUESTED -> List.of(AppointmentAction.CONFIRM, AppointmentAction.REJECT);` and `case COMPLETED, REJECTED -> List.of();`
function backendActions(): Record<string, AppointmentAction[]> {
  const found: Record<string, AppointmentAction[]> = {};
  for (const match of statusSource.matchAll(/case\s+([A-Z_,\s]+?)\s*->\s*List\.of\(([^)]*)\)/g)) {
    const actions = [...match[2].matchAll(/AppointmentAction\.([A-Z_]+)/g)].map((one) => one[1] as AppointmentAction);
    for (const status of match[1].split(",").map((word) => word.trim())) found[status] = actions;
  }
  return found;
}

const ACTIONS = backendActions();

function buttons(status: AppointmentStatus, actions: AppointmentAction[]): string[] {
  const html = renderToStaticMarkup(
    <AppointmentActionsView
      status={status}
      actions={actions}
      open={null}
      form={{ date: "", time: "", resourceId: "", reason: "" }}
      errors={{}}
      resources={[]}
      busy={false}
      clash={null}
      error={null}
      notice={{ message: "", visible: false }}
      onOpen={() => {}}
      onClose={() => {}}
      onField={() => {}}
      onConfirm={() => {}}
    />,
  );
  return [...html.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map((match) => match[1]);
}

describe("the owner's buttons and AppointmentStatus.actions()", () => {
  it("reads one list of moves for each of the five statuses from the backend", () => {
    expect(Object.keys(ACTIONS).sort()).toEqual([...APPOINTMENT_STATUSES].sort());
  });

  it("has the five actions the backend has, and a dialog and a button for each", () => {
    const names = [...actionSource.matchAll(/\b([A-Z]{4,})\("/g)].map((match) => match[1]).sort();

    expect(names).toEqual(["CANCEL", "COMPLETE", "CONFIRM", "REJECT", "RESCHEDULE"]);
    for (const action of names as AppointmentAction[]) {
      expect(ACTION_DIALOGS[action], action).toBeDefined();
      expect(actionButtonLabel(action), action).not.toBe("");
    }
  });

  it.each([...APPOINTMENT_STATUSES])("shows for %s exactly the backend's moves, in the backend's order and the board's words", (status) => {
    const expected = ACTIONS[status].map(actionButtonLabel);

    expect(buttons(status, ACTIONS[status])).toEqual(expected);
  });

  it.each([...APPOINTMENT_STATUSES])("keeps the page's order the same as the backend's for %s, so the buttons never reshuffle", (status) => {
    expect(orderedActions(ACTIONS[status])).toEqual(ACTIONS[status]);
  });

  it.each([...APPOINTMENT_STATUSES])("says %s is finished, and shows no button, exactly when the backend allows no move", (status) => {
    const html = renderToStaticMarkup(
      <AppointmentActionsView
        status={status}
        actions={ACTIONS[status]}
        open={null}
        form={{ date: "", time: "", resourceId: "", reason: "" }}
        errors={{}}
        resources={[]}
        busy={false}
        clash={null}
        error={null}
        notice={{ message: "", visible: false }}
        onOpen={() => {}}
        onClose={() => {}}
        onField={() => {}}
        onConfirm={() => {}}
      />,
    );

    expect(html.includes("Nothing more can be done to it from here"), status).toBe(ACTIONS[status].length === 0);
  });

  it("is the lifecycle of CLAUDE.md: a request can be confirmed, rejected or cancelled; a confirmed appointment rescheduled, completed or cancelled; a finished one nothing", () => {
    expect(ACTIONS.REQUESTED).toEqual(["CONFIRM", "REJECT", "CANCEL"]);
    expect(ACTIONS.CONFIRMED).toEqual(["RESCHEDULE", "COMPLETE", "CANCEL"]);
    expect(ACTIONS.COMPLETED).toEqual([]);
    expect(ACTIONS.REJECTED).toEqual([]);
    expect(ACTIONS.CANCELLED).toEqual([]);
  });

  it("never offers Reject once an appointment is confirmed, nor Confirm twice (rules R2 and R3 start from here)", () => {
    expect(ACTIONS.CONFIRMED).not.toContain("REJECT");
    expect(ACTIONS.CONFIRMED).not.toContain("CONFIRM");
    expect(ACTIONS.REQUESTED).not.toContain("RESCHEDULE");
  });
});
