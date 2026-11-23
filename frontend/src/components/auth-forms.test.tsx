import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LoginForm, LogoutButton, RegisterForm } from "@/components/auth-forms";

// The forms use the router, and there is none outside Next.js, so these tests give them a stand-in.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

describe("LoginForm", () => {
  it("asks for an email and a password, with the right autofill hints, and one full-width button", () => {
    const html = renderToStaticMarkup(<LoginForm variant="owner" next="/admin" />);

    expect(html).toContain(">Email<");
    expect(html).toContain(">Password<");
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('type="password"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>[\s\S]*?Sign in/);
    expect(html.match(/type="submit"/g)).toHaveLength(1);
  });

  it("lets the person show what they typed, with a button that says what it will do", () => {
    const html = renderToStaticMarkup(<LoginForm variant="customer" next="/account" />);

    expect(html).toContain('aria-label="Show the password"');
    expect(html).toContain('aria-pressed="false"');
  });

  it("offers a way to create an account on the shop's login, and not on the owner's", () => {
    const customer = renderToStaticMarkup(<LoginForm variant="customer" next="/shop/4" />);
    const owner = renderToStaticMarkup(<LoginForm variant="owner" next="/admin" />);

    expect(customer).toContain("New here?");
    expect(customer).toContain('href="/account/register?next=%2Fshop%2F4"');
    expect(owner).not.toContain("Create an account");
    expect(owner).not.toContain("/account/register");
  });

  it("draws the owner's form on dark glass (white fields, a white button) and the customer's on white", () => {
    const owner = renderToStaticMarkup(<LoginForm variant="owner" next="/admin" />);
    const customer = renderToStaticMarkup(<LoginForm variant="customer" next="/account" />);

    expect(owner.match(/text-paper\/80/g)).toHaveLength(2);
    expect(owner).toMatch(/<button[^>]*type="submit"[^>]*class="[^"]*bg-paper text-ink/);
    expect(customer).not.toContain("text-paper/80");
    expect(customer).toMatch(/<button[^>]*type="submit"[^>]*class="[^"]*bg-ink text-paper/);
  });

  it("has a quiet status line for a screen reader, empty until the sign in has worked, on the owner's form as on the customer's", () => {
    for (const variant of ["customer", "owner"] as const) {
      const html = renderToStaticMarkup(<LoginForm variant={variant} next="/account" />);

      expect(html, variant).toMatch(/<p role="status" class="sr-only"><\/p>/);
    }
  });

  it("shows no message above the form until something goes wrong", () => {
    expect(renderToStaticMarkup(<LoginForm variant="customer" next="/account" />)).not.toContain('role="alert"');
  });

  it("uses only the v2 look: no first-round tokens in the markup", () => {
    const html = renderToStaticMarkup(<LoginForm variant="customer" next="/account" />) + renderToStaticMarkup(<RegisterForm next="/account" />);

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase"]) expect(html).not.toContain(old);
  });
});

describe("RegisterForm", () => {
  it("asks for name, email, phone and a new password, with a hint about the length", () => {
    const html = renderToStaticMarkup(<RegisterForm next="/account" />);

    for (const label of ["Full name", "Email", "Phone number", "Password"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain('autoComplete="new-password"');
    expect(html).toContain("At least 10 characters.");
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>[\s\S]*?Create account/);
  });

  it("links to the login page and keeps where the person was going", () => {
    const html = renderToStaticMarkup(<RegisterForm next="/shop/4" />);

    expect(html).toContain("Already have an account?");
    expect(html).toContain('href="/account/login?next=%2Fshop%2F4"');
  });
});

describe("LogoutButton", () => {
  it("is a button, and wears whatever look the page gives it", () => {
    const html = renderToStaticMarkup(
      <LogoutButton redirectTo="/shop" className="link-draw">
        Sign out
      </LogoutButton>,
    );

    expect(html).toMatch(/<button[^>]*type="button"[^>]*class="link-draw"[^>]*>Sign out<\/button>/);
  });
});
