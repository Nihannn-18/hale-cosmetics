import { unstable_rethrow } from "next/navigation";

import { currentSession } from "@/lib/current-session";
import { customerGet } from "@/lib/customer-api";
import type { Session } from "@/lib/session";

// What the API says about whether the logged-in customer may request a treatment (GET /me/eligibility, docs/02-api-design.md,
// section 7). The API enforces rule R1; this only shows its answer. reason is the category of the owner's decision, never
// the owner's notes, and decidedAt is when the owner recorded the suitable outcome (only when eligible).
export type EligibilityReason = "NO_CONSULTATION" | "NOT_SUITABLE" | "FOLLOW_UP_NEEDED" | "REVOKED";
export type Eligibility = { eligible: boolean; reason: EligibilityReason | null; decidedAt?: string };

const REASONS: readonly string[] = ["NO_CONSULTATION", "NOT_SUITABLE", "FOLLOW_UP_NEEDED", "REVOKED"];

// A cheap check that an answer has the shape of an eligibility, and agrees with itself: an eligible customer has no reason
// and a refused one has exactly one of the four, so a page never draws a gate from something that is not one.
export function looksLikeEligibility(data: unknown): data is Eligibility {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return false;
  const answer = data as Record<string, unknown>;
  if (answer.decidedAt !== undefined && typeof answer.decidedAt !== "string") return false;
  if (answer.eligible === true) return answer.reason === null;
  if (answer.eligible === false) return typeof answer.reason === "string" && REASONS.includes(answer.reason);
  return false;
}

export type MyEligibility = { status: "ready"; eligibility: Eligibility } | { status: "error" };

// The page asks on the server, speaking for the logged-in customer. A lapsed login is not a failure: customerGet redirects,
// and unstable_rethrow lets that redirect through. Any other failure is "error", so an outage is never shown as a locked or
// an open gate.
export async function loadMyEligibility(): Promise<MyEligibility> {
  try {
    const data = await customerGet<unknown>("/eligibility");
    if (looksLikeEligibility(data)) return { status: "ready", eligibility: data };
    console.error("The treatment page got something that is not an eligibility.");
    return { status: "error" };
  } catch (error) {
    unstable_rethrow(error);
    console.error("The treatment page could not load the customer's eligibility.", error);
    return { status: "error" };
  }
}

// What the treatment page shows in place of the design's two states (locked, open). A guest is never eligible (a treatment
// request needs a logged-in customer), "unknown" is for when the API could not be asked.
export type GateView =
  | { kind: "open"; decidedAt?: string }
  | { kind: "locked"; reason: EligibilityReason }
  | { kind: "guest" }
  | { kind: "unknown" };

export function gateFor(who: { loggedIn: false } | { loggedIn: true; result: MyEligibility }): GateView {
  if (!who.loggedIn) return { kind: "guest" };
  if (who.result.status === "error") return { kind: "unknown" };

  const { eligibility } = who.result;
  if (eligibility.eligible) return { kind: "open", ...(eligibility.decidedAt ? { decidedAt: eligibility.decidedAt } : {}) };
  return { kind: "locked", reason: eligibility.reason as EligibilityReason };
}

// Who is looking, and so which gate the treatment page draws. Someone who is not logged in, and the owner, get the guest's gate
// without the API being asked; a customer gets the API's answer. If who is logged in cannot be found out (the API is down),
// the gate is "unknown", never locked or open. The two lookups are parameters so a test can hand in its own.
export async function loadGate(
  deps: { session: () => Promise<Session | null>; eligibility: () => Promise<MyEligibility> } = {
    session: currentSession,
    eligibility: loadMyEligibility,
  },
): Promise<GateView> {
  let session: Session | null;
  try {
    session = await deps.session();
  } catch (error) {
    unstable_rethrow(error);
    console.error("The treatment page could not find out who is logged in.", error);
    return { kind: "unknown" };
  }

  if (session?.role !== "CUSTOMER") return gateFor({ loggedIn: false });
  return gateFor({ loggedIn: true, result: await deps.eligibility() });
}
