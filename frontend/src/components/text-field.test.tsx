import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TextField } from "@/components/text-field";

describe("TextField", () => {
  it("ties the label to the input", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" />);

    expect(html).toContain('<label for="email"');
    expect(html).toContain('id="email"');
  });

  it("shows a problem under the field and tells a screen reader about it with the field", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" error="Please enter a full email address." />);

    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="email-message"');
    expect(html).toMatch(/id="email-message"[^>]*role="alert"|role="alert"[^>]*id="email-message"/);
    expect(html).toContain("Please enter a full email address.");
    expect(html).toContain("border-clay-500");
  });

  it("shows a hint when there is no problem, and the problem instead of the hint when there is one", () => {
    expect(renderToStaticMarkup(<TextField label="Password" name="password" hint="At least 10 characters." />)).toContain(
      "At least 10 characters.",
    );
    const withError = renderToStaticMarkup(
      <TextField label="Password" name="password" hint="At least 10 characters." error="Use at least 10 characters." />,
    );
    expect(withError).toContain("Use at least 10 characters.");
    expect(withError).not.toContain("At least 10 characters.");
  });

  it("is quiet when everything is fine", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" />);

    expect(html).not.toContain("aria-invalid");
    expect(html).not.toContain("role=\"alert\"");
  });
});

// A field can be flagged without a message of its own: only the line turns clay and the field is marked invalid, because
// the explanation is somewhere else (the Track page's "no order matches" box).
describe("TextField flagged", () => {
  it("turns only the line clay and marks the field invalid, with no message", () => {
    const html = renderToStaticMarkup(<TextField label="Reference number" name="reference" flagged />);

    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("border-clay-500");
    expect(html).not.toContain("text-clay-500");
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain("aria-describedby");
  });

  it("is not flagged by default", () => {
    const html = renderToStaticMarkup(<TextField label="Reference number" name="reference" />);

    expect(html).not.toContain("border-clay-500");
    expect(html).not.toContain("aria-invalid");
  });

  it("lets a message win: label and line clay and the message shown", () => {
    const html = renderToStaticMarkup(<TextField label="Phone" name="phone" flagged error="Enter a phone." />);

    expect(html).toContain("text-clay-500");
    expect(html).toContain("Enter a phone.");
    expect(html).toContain('role="alert"');
  });
});
