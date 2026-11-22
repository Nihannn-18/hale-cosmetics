import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FormMessage, toneFor } from "@/components/ui/form-message";
import { PasswordField } from "@/components/ui/password-field";

// The password field and the message above a sign-in form (Public-v2-SignIn).
describe("PasswordField", () => {
  it("is a labelled password input with a line under it, as every field is", () => {
    const html = renderToStaticMarkup(<PasswordField label="Password" name="password" />);

    expect(html).toMatch(/<label for="password"[^>]*>Password<\/label>/);
    expect(html).toMatch(/<input id="password"[^>]*type="password"/);
    expect(html).toContain("field-line");
    expect(html).toContain("border-line-2");
  });

  it("has a show button that names what it will do, says it is off, and is 40 px (44 px on a touch screen)", () => {
    const html = renderToStaticMarkup(<PasswordField label="Password" name="password" />);

    expect(html).toMatch(/<button type="button" aria-label="Show the password" aria-pressed="false"/);
    expect(html).toContain("size-10");
    expect(html).toContain("pointer-coarse:size-11");
  });

  it("spaces the dots out while the password is hidden", () => {
    expect(renderToStaticMarkup(<PasswordField label="Password" name="password" />)).toContain("[letter-spacing:0.14em]");
  });

  it("shows a hint, and an error in clay that a screen reader hears with the field instead of it", () => {
    const hint = renderToStaticMarkup(<PasswordField label="Password" name="password" hint="At least 10 characters." />);
    const error = renderToStaticMarkup(<PasswordField label="Password" name="password" hint="At least 10 characters." error="Enter your password." />);

    expect(hint).toContain("At least 10 characters.");
    expect(hint).toContain('aria-describedby="password-message"');
    expect(hint).not.toContain('role="alert"');
    expect(error).toMatch(/<p id="password-message" role="alert"[^>]*>Enter your password\.<\/p>/);
    expect(error).not.toContain("At least 10 characters.");
    expect(error).toContain('aria-invalid="true"');
    expect(error).toContain("border-clay");
    expect(error).toContain("text-clay");
  });

  it("keeps the caller's own input props", () => {
    const html = renderToStaticMarkup(<PasswordField label="Password" name="password" autoComplete="new-password" />);

    expect(html).toContain('autoComplete="new-password"');
  });
});

describe("PasswordField on dark glass", () => {
  it("has the white label, line, text and eye, and a white focus line", () => {
    const html = renderToStaticMarkup(<PasswordField label="Password" name="password" onDark />);

    expect(html).toMatch(/<label[^>]*class="[^"]*text-paper\/80[^"]*"/);
    expect(html).toContain("border-b border-paper/34");
    expect(html).toContain("[--field-line-focus:var(--color-paper)]");
    expect(html).toMatch(/<input[^>]*class="[^"]*text-paper[^"]*"/);
    expect(html).toContain("text-paper/72");
    expect(html).not.toContain("text-ink");
  });

  it("says a problem in the pale clay with the soft clay line", () => {
    const html = renderToStaticMarkup(<PasswordField label="Password" name="password" onDark error="Enter your password." />);

    expect(html).toContain("text-clay-glass");
    expect(html).toContain("border-b-2 border-clay-soft");
  });
});

describe("FormMessage", () => {
  it("is an alert in clay by default, with an icon and its words", () => {
    const html = renderToStaticMarkup(<FormMessage>Email or password is incorrect.</FormMessage>);

    expect(html).toContain('role="alert"');
    expect(html).toContain("bg-clay-tint");
    expect(html).toContain("text-clay");
    expect(html).toContain("<svg");
    expect(html).toContain("Email or password is incorrect.");
  });

  it("is amber when it asks the person to wait", () => {
    const html = renderToStaticMarkup(<FormMessage tone="amber">Too many attempts. Try again in a few minutes.</FormMessage>);

    expect(html).toContain("bg-amber-tint");
    expect(html).toContain("text-amber");
    expect(html).not.toContain("clay");
  });

  it("is a wash over the glass on the owner's card: clay at 30 percent with pale text, amber at 34 with pale amber text", () => {
    const wrong = renderToStaticMarkup(<FormMessage onDark>Email or password is incorrect.</FormMessage>);
    const wait = renderToStaticMarkup(
      <FormMessage tone="amber" onDark>
        Too many attempts. Please wait 2 minutes and try again.
      </FormMessage>,
    );

    expect(wrong).toContain("bg-clay/30");
    expect(wrong).toContain("text-clay-wash-ink");
    expect(wrong).toContain("border-clay-glass-line/34");
    expect(wrong).toContain("text-clay-glass");
    expect(wait).toContain("bg-amber/34");
    expect(wait).toContain("text-amber-wash-ink");
    expect(wait).toContain("border-amber-glass-line/32");
    expect(wait).toContain("text-amber-glass");
    expect(wrong).not.toContain("bg-clay-tint");
  });

  it("is chosen by the words: too many attempts waits (amber), anything else stopped something (clay)", () => {
    expect(toneFor("Too many attempts. Try again in a few minutes.")).toBe("amber");
    expect(toneFor("too many requests")).toBe("amber");
    expect(toneFor("Email or password is incorrect.")).toBe("clay");
    expect(toneFor("That email is already registered.")).toBe("clay");
  });
});
