import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SearchField, SelectField, TextAreaField, TextField } from "@/components/ui/fields";

// The form controls of the v2 design (DS-v2-Components.dc.html, "Form controls"). Every field has a visible label, a field is never
// glass, a line grows from the centre of the underline on focus, and an error fades in beneath it and never shakes.
describe("TextField", () => {
  it("has a visible label tied to the input, a 48 px input and a single line under it", () => {
    const html = renderToStaticMarkup(<TextField label="Full name" name="name" placeholder="Your name" />);

    expect(html).toMatch(/<label for="name"[^>]*>Full name<\/label>/);
    expect(html).toContain('id="name"');
    expect(html).toContain("h-12");
    expect(html).toContain("border-b border-line-2");
    expect(html).toContain("field-line");
  });

  it("has a 13 px label in the second ink and a 16 px value", () => {
    const html = renderToStaticMarkup(<TextField label="Full name" name="name" />);

    expect(html).toMatch(/<label[^>]*t-label[^>]*text-ink-2/);
    expect(html).toContain("text-ink");
    expect(html).not.toContain("uppercase");
  });

  it("shows a problem in clay: the label, a 2 px line and the message, which a screen reader hears with the field", () => {
    const html = renderToStaticMarkup(<TextField label="Phone number" name="phone" error="Enter a 10 digit phone number." />);

    expect(html).toMatch(/<label[^>]*text-clay/);
    expect(html).toContain("border-b-2 border-clay");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="phone-message"');
    expect(html).toMatch(/<p id="phone-message" role="alert"[^>]*text-clay[^>]*>Enter a 10 digit phone number\.</);
  });

  it("fades the message in and lifts it 4 px, never a shake", () => {
    const html = renderToStaticMarkup(<TextField label="Phone number" name="phone" error="Enter a 10 digit phone number." />);

    expect(html).toContain("animate-rise");
    expect(html).not.toMatch(/shake|wiggle/);
  });

  it("can be flagged without a message of its own", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" flagged />);

    expect(html).toContain('aria-invalid="true"');
    expect(html).not.toContain("role=\"alert\"");
  });

  it("shows a hint in the quiet ink", () => {
    const html = renderToStaticMarkup(<TextField label="Password" name="password" hint="At least 10 characters." />);

    expect(html).toMatch(/<p id="password-message"[^>]*text-ink-3[^>]*>At least 10 characters\./);
  });

  it("greys out when it is disabled", () => {
    const html = renderToStaticMarkup(<TextField label="Practitioner" name="practitioner" disabled defaultValue="Assigned on confirmation" />);

    expect(html).toContain("disabled");
    expect(html).toContain("disabled:text-ink-disabled");
  });
});

describe("TextAreaField", () => {
  it("is a box with a line, an 8 px corner and a 16 px value", () => {
    const html = renderToStaticMarkup(<TextAreaField label="What would you like help with?" name="note" />);

    expect(html).toMatch(/<label for="note"[^>]*>What would you like help with\?<\/label>/);
    expect(html).toContain("border border-line-2");
    expect(html).toContain("rounded-card");
    expect(html).toContain("<textarea");
  });

  it("can show a counter beside its hint", () => {
    const html = renderToStaticMarkup(<TextAreaField label="Note" name="note" hint="Optional" counter={{ length: 12, max: 1000 }} />);

    expect(html).toContain("Optional");
    expect(html).toContain("12 / 1000");
  });

  it("shows a problem in clay", () => {
    const html = renderToStaticMarkup(<TextAreaField label="Note" name="note" error="Keep it under 1000 characters." />);

    expect(html).toContain("border-clay");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');
  });
});

describe("SelectField", () => {
  it("is a 48 px box with a chevron, and a real select underneath so the keyboard and a screen reader work", () => {
    const html = renderToStaticMarkup(
      <SelectField label="Category" name="category">
        <option value="1">Serums</option>
      </SelectField>,
    );

    expect(html).toMatch(/<label for="category"[^>]*>Category<\/label>/);
    expect(html).toContain("<select");
    expect(html).toContain("appearance-none");
    expect(html).toContain("h-12");
    expect(html).toContain("rounded-card");
    expect(html).toContain("M6 9.5 12 15.5 18 9.5");
    expect(html).toContain('aria-hidden="true"');
  });
});

describe("TextField for a reference", () => {
  it("sets what is typed in the reference face when it is told it is a reference, and in the ordinary face when not", () => {
    const mono = renderToStaticMarkup(<TextField label="Reference" name="reference" mono />);
    const plain = renderToStaticMarkup(<TextField label="Full name" name="name" />);

    expect(mono).toContain("font-ref [letter-spacing:0.02em]");
    expect(plain).not.toContain("font-ref");
  });
});

describe("SearchField", () => {
  it("is a fully round 48 px field with a search icon, and a visible label", () => {
    const html = renderToStaticMarkup(<SearchField label="Search the shop" name="q" placeholder="Serum, soap, sun care" />);

    expect(html).toMatch(/<label for="q"[^>]*>Search the shop<\/label>/);
    expect(html).toContain('type="search"');
    expect(html).toContain("rounded-pill");
    expect(html).toContain("h-12");
    expect(html).toContain("M15.4 15.4 20 20");
  });

  it("is the whole 48 px field that is typed in, so a finger has the full height to hit", () => {
    expect(renderToStaticMarkup(<SearchField label="Search the shop" name="q" />)).toMatch(/<input [^>]*class="h-full min-w-0 flex-1/);
  });

  it("can keep its label for a screen reader only, when the page's own words say what the field is", () => {
    const hidden = renderToStaticMarkup(<SearchField label="Search the shop" name="q" hideLabel />);

    expect(hidden).toMatch(/<label for="q" class="sr-only">Search the shop<\/label>/);
    expect(hidden).not.toContain("mt-1.5");
    expect(renderToStaticMarkup(<SearchField label="Search the shop" name="q" />)).not.toContain("sr-only");
  });
});

describe("every field", () => {
  it.each([
    ["TextField", <TextField key="a" label="L" name="a" />],
    ["TextAreaField", <TextAreaField key="b" label="L" name="b" />],
    ["SelectField", <SelectField key="c" label="L" name="c"><option>x</option></SelectField>],
    ["SearchField", <SearchField key="d" label="L" name="d" />],
  ])("%s is never glass and draws the line that grows on focus", (_name, element) => {
    const html = renderToStaticMarkup(element);

    expect(html).not.toContain("glass-");
    expect(html).not.toContain("backdrop");
    expect(html).toContain("field-line");
  });
});

// A field on dark glass (the owner's sign in card, Admin-v2-SignIn): white label, line and text, the pale clay for a problem, and a white
// line that grows on focus.
describe("TextField on dark glass", () => {
  it("has a white label at 80 percent, a white line at 34 percent, white text, and a white focus line", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" onDark />);

    expect(html).toMatch(/<label[^>]*class="[^"]*text-paper\/80[^"]*"/);
    expect(html).toContain("border-b border-paper/34");
    expect(html).toContain("[--field-line-focus:var(--color-paper)]");
    expect(html).toMatch(/<input[^>]*class="[^"]*text-paper[^"]*"/);
    expect(html).not.toMatch(/ text-ink[ "]/);
  });

  it("turns the label and the message the pale clay, and the line the soft clay at 2 px, for a problem", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" onDark error="Enter an email address." />);

    expect(html).toMatch(/<label[^>]*class="[^"]*text-clay-glass[^"]*"/);
    expect(html).toMatch(/<p id="email-message" role="alert"[^>]*text-clay-glass[^>]*>Enter an email address\.<\/p>/);
    expect(html).toContain("border-b-2 border-clay-soft");
    expect(html).toContain('aria-invalid="true"');
  });

  it("is the ink-on-white field it always was when it is not asked to be dark", () => {
    const html = renderToStaticMarkup(<TextField label="Email" name="email" />);

    expect(html).toMatch(/ text-ink[ "]/);
    expect(html).not.toContain("text-paper");
    expect(html).not.toContain("field-line-focus");
  });
});
