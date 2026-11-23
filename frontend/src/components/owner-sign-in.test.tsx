import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OwnerSignIn } from "@/components/owner-sign-in";
import { OWNER_CARDS, SLOGAN } from "@/lib/auth-showcase";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

// The owner's sign in: the customer pages' frame with the form on the dashboard's dark, a slideshow of the ferns, the leaf-shadow wall and
// the facial (darkened) with the shop's line and three cards about what the dashboard is for. (Redesigned from Admin-v2-SignIn's one card.)
describe("OwnerSignIn", () => {
  const html = renderToStaticMarkup(<OwnerSignIn next="/admin/orders" />);

  it("puts the form on the dashboard's dark, with the white logo, and the page itself is that dark under it", () => {
    expect(html.slice(html.indexOf('<div class="@container/page'))).toMatch(/^<div class="@container\/page min-h-dvh bg-menu font-ui text-paper">/);
    expect(html).toContain("bg-menu text-paper");
    expect(html).toContain("logo-white.png");
    expect(html).not.toContain("%2Flogo.png");
    expect(html).toContain('alt="Hale Cosmetics"');
  });

  it("has the title as the page's one heading, then the board's sentence, the form and the foot note", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Owner sign in<\/h1>/);
    expect(html).toContain("This area is for the owner and staff.");
    expect(html).toContain("Customers do not sign in here. The shop and the booking pages have their own log in.");
    expect(html.indexOf("This area is for the owner and staff.")).toBeLessThan(html.indexOf("<form"));
    expect(html.indexOf("</form>")).toBeLessThan(html.indexOf("Customers do not sign in here."));
  });

  it("gives a way back to the shop under the note, as a quiet link home", () => {
    const link = html.match(/<a[^>]*>Back to the shop<\/a>/)![0];

    expect(link).toContain('href="/"');
    expect(link).toContain("link-draw");
    expect(html.indexOf("Customers do not sign in here.")).toBeLessThan(html.indexOf("Back to the shop"));
  });

  it("asks for an email and a password on the dark: white labels, white lines, and a white button", () => {
    expect(html).toContain(">Email<");
    expect(html).toContain(">Password<");
    expect(html.match(/text-paper\/80/g)).toHaveLength(2);
    expect(html.match(/border-paper\/34/g)).toHaveLength(2);
    expect(html.match(/\[--field-line-focus:var\(--color-paper\)\]/g)).toHaveLength(2);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*class="[^"]*bg-paper text-ink[^"]*"[^>]*>[\s\S]*?Sign in/);
  });

  it("offers no way to create an account: customers have their own log in", () => {
    expect(html).not.toContain("Create an account");
    expect(html).not.toContain("/account/register");
  });

  it("shows the shop's line and the owner's three cards, over the ferns first", () => {
    expect(html).toContain(SLOGAN);
    for (const card of OWNER_CARDS) expect(html).toContain(card.title);
    expect(html).toContain("cta-ferns.jpg");
    expect(html).toContain('data-darken=""');
    expect(html).not.toContain("Track your orders");
  });

  it("shows no live figure, name or count before the owner has signed in", () => {
    const text = html.replace(/<[^>]*>/g, " ");

    expect(text).not.toMatch(/\bRs\.?\s?\d|\b\d+\s+(orders|requests|appointments|invoices)\b/i);
  });

  it("puts the form before the showcase in the page, and brings the showcase above it on a phone", () => {
    expect(html.indexOf("<form")).toBeLessThan(html.indexOf(SLOGAN));
    expect(html).toContain("@max-[900px]/page:order-first");
  });

  it("uses only the v2 look, and no plates or lotus of the first round", () => {
    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "drift", "<canvas"]) expect(html, old).not.toContain(old);
  });
});
