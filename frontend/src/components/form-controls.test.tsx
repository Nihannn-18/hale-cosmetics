import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SelectField, TextAreaField, Toggle } from "@/components/form-controls";

// The first round's controls, which the Raw materials dialogs still use until their own step.
describe("form controls", () => {
  it("a switch says whether it is on to a screen reader", () => {
    const on = renderToStaticMarkup(<Toggle label="In stock" checked onChange={() => {}} />);
    const off = renderToStaticMarkup(<Toggle label="In stock" checked={false} onChange={() => {}} />);

    expect(on).toContain('role="switch"');
    expect(on).toContain('aria-checked="true"');
    expect(off).toContain('aria-checked="false"');
    expect(on).toContain("bg-forest-500");
    expect(off).not.toContain("bg-forest-500");
  });

  it("a select and a text area show a problem next to the field and tell a screen reader", () => {
    const select = renderToStaticMarkup(
      <SelectField label="Category" name="categoryId" error="Choose a category.">
        <option value="">Choose</option>
      </SelectField>,
    );
    const area = renderToStaticMarkup(<TextAreaField label="Description" name="description" error="Use 4000 characters or fewer." />);

    for (const html of [select, area]) {
      expect(html).toContain('aria-invalid="true"');
      expect(html).toContain('role="alert"');
    }
  });
});
