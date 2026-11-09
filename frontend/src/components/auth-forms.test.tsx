import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LoginForm, RegisterForm } from "@/components/auth-forms";

// The forms use the router, and there is none outside Next.js, so these tests give them a stand-in.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

describe("LoginForm", () => {
  it("asks for an email and a password, with the right autofill hints", () => {
    const html = renderToStaticMarkup(<LoginForm variant="owner" next="/admin" />);

    expect(html).toContain(">Email<");
    expect(html).toContain(">Password<");
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('type="password"');
    expect(html).toContain(">Sign in<");
  });

  it("offers a way to create an account on the shop's login, and not on the owner's", () => {
    const customer = renderToStaticMarkup(<LoginForm variant="customer" next="/shop/4" />);
    const owner = renderToStaticMarkup(<LoginForm variant="owner" next="/admin" />);

    expect(customer).toContain('href="/account/register?next=%2Fshop%2F4"');
    expect(owner).not.toContain("Create an account");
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
    expect(html).toContain(">Create account<");
  });

  it("links to the login page and keeps where the person was going", () => {
    const html = renderToStaticMarkup(<RegisterForm next="/shop/4" />);

    expect(html).toContain('href="/account/login?next=%2Fshop%2F4"');
  });
});
