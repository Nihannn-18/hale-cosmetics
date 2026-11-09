import type { ServiceKind } from "@/lib/catalogue";

export function formatDuration(minutes: number): string {
  return `${minutes} min`;
}

// What the customer should expect before they can request it. Rule R1 itself is enforced by the API;
// this label only says so in the design's words.
export function serviceGate(kind: ServiceKind): { label: string; locked: boolean } {
  return kind === "CONSULTATION"
    ? { label: "No gate", locked: false }
    : { label: "Consultation first", locked: true };
}
