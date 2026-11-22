import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OwnerSignIn } from "@/components/owner-sign-in";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

// The owner's sign in (Admin-v2-SignIn): a card of dark glass over a photograph of ferns, with the owner's form on it.
describe("OwnerSignIn", () => {
  const html = renderToStaticMarkup(<OwnerSignIn next="/admin/orders" />);

  it("is a card of dark glass, centred over the fern photograph under a scrim, with the white logo", () => {
    expect(html).toMatch(/<section class="glass-photo relative w-full max-w-\[424px\] rounded-glass/);
    expect(html).toContain("cta-ferns.jpg");
    expect(html).toContain("bg-(--scrim)");
    expect(html).toContain("logo-white.png");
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

  it("asks for an email and a password on the glass: white labels, white lines, and a white button", () => {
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

  it("stands on white, so that the page is not cream under a card that is shorter than the screen (a phone)", () => {
    expect(html).toMatch(/<main class="[^"]*min-h-dvh bg-paper[^"]*"/);
  });

  it("goes full width with square corners below 560 px of the page, and keeps the photograph above and below", () => {
    expect(html).toContain("@max-[560px]/page:rounded-none");
    expect(html).toContain("@max-[560px]/page:max-w-none");
    expect(html).toContain("@max-[560px]/page:py-6");
  });

  it("uses only the v2 look, and no plates or lotus of the first round", () => {
    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "drift", "<canvas"]) expect(html, old).not.toContain(old);
  });
});
