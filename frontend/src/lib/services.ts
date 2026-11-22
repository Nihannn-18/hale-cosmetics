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

const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

// "Four": the count in the treatments page's own words, which the page says out loud ("Four treatments, by appointment."). Past ten, or for
// a number that is not a whole count, it is the digits.
export function countWord(count: number): string {
  return Number.isInteger(count) && count >= 0 && count < WORDS.length ? WORDS[count] : String(count);
}

// The treatments page's first sentence. The number is how many the API sent, so it is never a figure the page made up; with none (the API
// could not be reached) it does not count.
export function treatmentsLead(count: number): string {
  const how = count > 0 ? `${countWord(count)} ${count === 1 ? "treatment" : "treatments"}, by appointment.` : "Treatments, by appointment.";
  return `${how} Every one of them starts the same way: a consultation comes first, so we can see your skin before we book anything.`;
}
