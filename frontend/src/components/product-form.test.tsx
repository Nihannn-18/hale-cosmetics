import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ProductForm } from "@/components/product-form";
import type { AdminCategory } from "@/lib/admin-types";
import { aProduct } from "@/lib/catalogue-fixtures";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
}));

const categories: AdminCategory[] = [
  { id: 1, name: "Serums", sortOrder: 1 },
  { id: 2, name: "Hair", sortOrder: 6 },
];

const form = (product?: Parameters<typeof aProduct>[0] | null) =>
  renderToStaticMarkup(<ProductForm categories={categories} product={product === undefined || product === null ? undefined : aProduct(product)} />);

// The owner's product form (Admin-v2-Catalogue): what it is and the photograph on the left, stock and the shop, the shooting guide and the buttons on
// the right.
describe("ProductForm, the page", () => {
  it("has a way back to the list", () => {
    expect(form()).toMatch(/<a [^>]*href="\/admin\/products"[^>]*><svg[^>]*aria-hidden="true"[^>]*><path[^>]*><\/path><\/svg>Products<\/a>/);
  });

  // The dashboard's top bar already has the page's h1, so the record's name is an h2 and the cards' titles h3: one h1 per page.
  it("titles a new product A new product with an h2, never a second h1", () => {
    const html = form();

    expect(html).toMatch(/<h2 class="[^"]*text-\[26px\][^"]*font-semibold[^"]*">A new product<\/h2>/);
    expect(html).not.toContain("<h1");
  });

  it("titles an existing product by its name", () => {
    expect(form({ name: "Alpha Arbutin Serum" })).toMatch(/<h2 [^>]*>Alpha Arbutin Serum<\/h2>/);
  });

  it("has the four cards in the board's order, each titled with an h3", () => {
    const html = form();
    const titles = ["What it is", "The photograph", "Stock and the shop", "Shooting the photograph"].map((title) => html.indexOf(`<h3 class="text-[15px] font-semibold">${title}</h3>`));

    expect(titles.every((position) => position > -1)).toBe(true);
    expect([...titles].sort((a, b) => a - b)).toEqual(titles);
  });

  it("has two columns that become one below 1100 px of the page", () => {
    const html = form();

    expect(html).toContain("grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]");
    expect(html).toContain("@max-[1100px]/page:grid-cols-1");
  });
});

describe("ProductForm, What it is", () => {
  it("asks for the board's fields, plus the packaging the API needs, in boxed 42 px fields", () => {
    const html = form();

    for (const label of ["Name", "Category", "Size", "Price (Rs.)", "Packaging", "Benefit line", "How to use"]) expect(html, label).toContain(`>${label}</label>`);
    expect(html).toContain('placeholder="As it appears on the shop"');
    expect(html).toContain('placeholder="15 ml, 50 g"');
    expect(html).toContain('placeholder="One plain sentence. No result and no medical claim."');
    expect(html).toContain('placeholder="Two or three short lines."');
    expect(html).toContain("h-[42px]");
    expect(html).not.toContain(">Description</label>");
  });

  it("explains the benefit line, the price and the packaging", () => {
    const html = form();

    expect(html).toContain("This is the line under the price on the product page. Keep it factual: what it is, not what it will do.");
    expect(html).toContain("In rupees, for example 2000 or 1750.50.");
    expect(html).toContain("Draws the product plate until a photograph is added.");
  });

  it("offers the categories and the packaging types", () => {
    const html = form();

    expect(html).toContain(">Serums<");
    expect(html).toContain(">Hair<");
    expect(html).toContain(">Choose a category<");
    expect(html).toContain(">Dropper bottle (serums)<");
    expect(html).toContain(">Choose how it is packaged<");
  });

  it("opens an existing product with its own values", () => {
    const html = form({ name: "Alpha Arbutin Serum", price: "2000.00", sizeLabel: "15 ml", description: "A light serum.", howToUse: "Two drops." });

    expect(html).toContain('value="Alpha Arbutin Serum"');
    expect(html).toContain('value="2000.00"');
    expect(html).toContain('value="15 ml"');
    expect(html).toContain('value="A light serum."');
    expect(html).toContain(">Two drops.</textarea>");
  });
});

describe("ProductForm, Stock and the shop", () => {
  it("has two switches, In stock and Show on the shop, both on for a new product", () => {
    const html = form();

    expect(html.match(/role="switch" aria-checked="true"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="In stock"');
    expect(html).toContain('aria-label="Show on the shop"');
  });

  it("keeps the two switches apart: In stock off with the product still on the shop, and the other way round", () => {
    const state = (html: string, label: string) => html.match(new RegExp(`aria-checked="(true|false)"[^>]*aria-label="${label}"`))?.[1];
    const soldOut = form({ inStock: false, active: true });
    const hiddenButInStock = form({ inStock: true, active: false });

    expect([state(soldOut, "In stock"), state(soldOut, "Show on the shop")]).toEqual(["false", "true"]);
    expect([state(hiddenButInStock, "In stock"), state(hiddenButInStock, "Show on the shop")]).toEqual(["true", "false"]);
  });

  it("shows a switch off where the product is", () => {
    const html = form({ inStock: false, active: false });

    expect(html.match(/role="switch" aria-checked="false"/g)).toHaveLength(2);
  });

  it("says what each switch does, and what the shop does with a product that is not in stock", () => {
    const html = form();

    expect(html).toContain("On when you can sell it. Off shows it with an Out of stock chip.");
    expect(html).toContain("Off hides it from customers without deleting it.");
    expect(html).toContain("When a product is not in stock the shop shows it with an Out of stock chip rather than hiding it, so customers can still see it exists.");
  });

  it("asks for no stock count: v1 keeps only whether a product is in stock", () => {
    const html = form();

    expect(html).not.toContain("In stock</label>");
    expect(html).not.toMatch(/name="stock/);
  });
});

describe("ProductForm, the photograph", () => {
  it("is the drop box for a product with no photograph, and Missing", () => {
    const html = form();

    expect(html).toContain("Drop a photograph here, or choose a file");
    expect(html).toContain(">Missing<");
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
  });

  it("shows the product's own photograph in the shop's crops, with its description locked until it is replaced", () => {
    const html = form({ imageUrl: "http://localhost:8080/media/products/a.png", imageAlt: "An amber bottle" });

    expect(html).toContain('src="http://localhost:8080/media/products/a.png"');
    expect(html).toContain("3:4 — the shop frame");
    expect(html).toContain('value="An amber bottle"');
    expect(html).toMatch(/<input [^>]*readOnly=""/);
    expect(html).toContain("Replace the photograph");
    expect(html).not.toContain("Drop a photograph here");
  });
});

describe("ProductForm, Shooting the photograph", () => {
  it("has the board's five lines and its note about stock photographs", () => {
    const html = form();

    for (const line of [
      "Portrait, 3 wide to 4 tall. Turn the phone upright.",
      "Daylight from one side. No flash, no ring light.",
      "The cream set, with the bottle left and the box right.",
      "Leave a hand’s width of space above and below the product.",
      "Do not add text, borders, stickers or a logo in the picture.",
    ]) {
      expect(html, line).toContain(`<li>${line}</li>`);
    }
    expect(html).toContain("The shop grades every stock photograph it holds, but never yours. What you shoot is what customers see.");
  });
});

describe("ProductForm, the buttons", () => {
  it("says Add the product for a new one and Save changes for an existing one, both beside Cancel", () => {
    const fresh = form();
    const existing = form({ id: 9 });

    expect(fresh).toMatch(/<button [^>]*type="submit"[^>]*>Add the product<\/button>/);
    expect(existing).toMatch(/<button [^>]*type="submit"[^>]*>Save changes<\/button>/);
    for (const html of [fresh, existing]) expect(html).toMatch(/<a [^>]*href="\/admin\/products"[^>]*>Cancel<\/a>/);
  });

  it("draws Save as the ink pill that fills the row and Cancel white with a hairline, both 44 px", () => {
    const html = form();

    const save = html.match(/<button [^>]*>Add the product<\/button>/)?.[0] ?? "";
    const cancel = html.match(/<a [^>]*>Cancel<\/a>/)?.[0] ?? "";

    for (const classes of ["h-action", "flex-1", "bg-ink", "text-paper"]) expect(save, classes).toContain(classes);
    for (const classes of ["h-action", "border border-line-1", "bg-paper"]) expect(cancel, classes).toContain(classes);
  });

  it("shows no problem until the API or the form has one", () => {
    expect(form()).not.toContain('role="alert"');
  });
});
