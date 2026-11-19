import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ProductForm } from "@/components/product-form";
import { ServiceForm } from "@/components/service-form";
import { SelectField, TextAreaField, Toggle } from "@/components/form-controls";
import type { AdminCategory, AdminProduct, AdminService } from "@/lib/admin-types";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
}));

const categories: AdminCategory[] = [
  { id: 1, name: "Serums", sortOrder: 1 },
  { id: 2, name: "Hair", sortOrder: 6 },
];

const product: AdminProduct = {
  id: 4, name: "Alpha Arbutin Serum", description: "A light serum.", howToUse: "Two drops.", sizeLabel: "15 ml",
  price: "2000.00", categoryId: 1, categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: null,
  inStock: true, active: false,
};

describe("ProductForm", () => {
  it("asks for the design's fields, plus packaging and how to use, with the category choices", () => {
    const html = renderToStaticMarkup(<ProductForm categories={categories} />);

    for (const label of ["Name", "Size", "Category", "Packaging", "Price (LKR)", "Description", "How to use", "Product photo"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain(">Serums<");
    expect(html).toContain(">Hair<");
    expect(html).toContain(">Dropper bottle (serums)<");
    expect(html).toContain(">Save product<");
    expect(html).toContain(">Cancel<");
  });

  it("starts a new product titled New product, in stock and active", () => {
    const html = renderToStaticMarkup(<ProductForm categories={categories} />);

    expect(html).toContain(">New product<");
    expect(html.match(/role="switch" aria-checked="true"/g)).toHaveLength(2);
  });

  // The dashboard's top bar already has the page's h1 ("Product"), so the form's own title is an h2: one h1 per page.
  it("titles the form with an h2, never a second h1", () => {
    const html = renderToStaticMarkup(<ProductForm categories={categories} />);

    expect(html).toMatch(/<h2 [^>]*>New product<\/h2>/);
    expect(html).not.toContain("<h1");
  });

  it("opens an existing product with its own values, switched off where it is", () => {
    const html = renderToStaticMarkup(<ProductForm categories={categories} product={product} />);

    expect(html).toContain(">Alpha Arbutin Serum<");
    expect(html).toContain('value="2000.00"');
    expect(html).toContain('value="15 ml"');
    expect(html).toContain('aria-checked="false"');
  });

  it("shows the photo guidance, the accepted types and the plate until a photo is uploaded", () => {
    const html = renderToStaticMarkup(<ProductForm categories={categories} />);

    expect(html).toContain("Drop a photo here, or browse");
    expect(html).toContain("Square, at least 1200 × 1200.");
    expect(html).toContain("JPG, PNG or WebP, up to 5 MB.");
    expect(html).toContain("Until");
    expect(html).toContain('data-packaging="jar"');
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toContain("Photo description");
  });

  it("shows the product's current photo, not the plate, when it has one", () => {
    const withPhoto = { ...product, imageUrl: "http://localhost:8080/media/products/a.png", imageAlt: "An amber bottle" };

    const html = renderToStaticMarkup(<ProductForm categories={categories} product={withPhoto} />);

    expect(html).toContain('src="http://localhost:8080/media/products/a.png"');
    expect(html).toContain('alt="An amber bottle"');
  });
});

describe("ServiceForm", () => {
  const service: AdminService = {
    id: 2, name: "Hydra Facial", description: "A treatment.", price: "15000.00", durationMinutes: 60, kind: "TREATMENT", active: true,
  };

  it("asks for name, description, price, minutes, kind and whether it is active", () => {
    const html = renderToStaticMarkup(<ServiceForm />);

    for (const label of ["Name", "Description", "Price (LKR)", "Duration (minutes)", "Kind"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain(">Treatment<");
    expect(html).toContain(">Consultation<");
    expect(html).toContain("Active on the website");
    expect(html).toContain(">New service<");
    expect(html).toMatch(/<h2 [^>]*>New service<\/h2>/);
    expect(html).not.toContain("<h1");
    expect(html).toContain(">Save service<");
  });

  it("opens an existing service with its values", () => {
    const html = renderToStaticMarkup(<ServiceForm service={service} />);

    expect(html).toContain(">Hydra Facial<");
    expect(html).toContain('value="60"');
    expect(html).toContain('value="15000.00"');
  });
});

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
