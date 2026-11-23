import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminProductList } from "@/components/admin-product-list";
import type { ProductShow } from "@/lib/admin-catalogue";
import { aProduct } from "@/lib/catalogue-fixtures";

// The rows hold client buttons, which ask the router for a refresh; there is no app router in a string render.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const products = [
  aProduct({ id: 1, name: "Vitamin C Serum", sizeLabel: "15 ml", categoryName: "Serums", price: "2400.00", imageUrl: "http://localhost:8080/media/products/a.png", imageAlt: "An amber bottle" }),
  aProduct({ id: 2, name: "Kojic Soap", sizeLabel: "100 g", categoryName: "Soaps", price: "850.00", packagingType: "SOAP" }),
  aProduct({ id: 3, name: "SPF Cream", sizeLabel: null, categoryName: "Sun care", price: "1900.00", packagingType: "TUBE", active: false }),
  aProduct({ id: 4, name: "Coconut Body Butter", sizeLabel: "200 g", categoryName: "Whitening", price: "2750.00", packagingType: "JAR", inStock: false }),
];

type Props = Parameters<typeof AdminProductList>[0];
const list = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AdminProductList products={products} show={undefined} whole {...overrides} />);

// The Products list of the dashboard (Admin-v2-Catalogue): four filter pills with counts, Add a product, then a card with the shared table where
// each row opens the product. Every word is the API's own (rule R7 for the price).
describe("AdminProductList, the pills", () => {
  it("has the board's four pills as the one filter pill, each a link to its own view", () => {
    const html = list();

    for (const [label, href] of [
      ["All", "/admin/products"],
      ["On the shop", "/admin/products?show=live"],
      ["Hidden", "/admin/products?show=hidden"],
      ["Out of stock", "/admin/products?show=out"],
    ]) {
      expect(html, label).toMatch(new RegExp(`<a [^>]*class="press inline-flex h-pill[^"]*"[^>]*href="${href.replace("?", "\\?")}"[^>]*>${label}<`));
    }
    expect(html).toContain('aria-label="Filter products"');
  });

  it("marks the chosen view, and only that one, and All when nothing is chosen", () => {
    for (const show of ["live", "hidden", "out"] as ProductShow[]) expect(list({ show }).match(/aria-current="true"/g), show).toHaveLength(1);
    expect(list({ show: "out" })).toMatch(/aria-current="true"[^>]*>Out of stock</);
    expect(list()).toMatch(/aria-current="true"[^>]*>All</);
  });

  it("counts each view from the list: 4 in all, 3 on the shop, 1 hidden, 1 out of stock", () => {
    const html = list();

    expect(html).toMatch(/>All<span class="font-medium opacity-60">4<\/span>/);
    expect(html).toMatch(/>On the shop<span class="font-medium text-ink-3">3<\/span>/);
    expect(html).toMatch(/>Hidden<span class="font-medium text-ink-3">1<\/span>/);
    expect(html).toMatch(/>Out of stock<span class="font-medium text-ink-3">1<\/span>/);
  });

  it("draws no counts when the list holds only part of the catalogue, rather than counts that are short", () => {
    const html = list({ whole: false });
    const pills = html.match(/<nav aria-label="Filter products"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect(pills).toContain("Out of stock");
    expect(pills).not.toContain("opacity-60");
    expect(html).not.toContain("text-ink-3\">4<");
  });

  it("has Add a product, an ink pill that goes to the new product form", () => {
    expect(list()).toMatch(/<a [^>]*class="[^"]*bg-ink[^"]*"[^>]*href="\/admin\/products\/new"[^>]*>Add a product</);
  });
});

describe("AdminProductList, the table", () => {
  it("has the board's columns in its order, and a hidden one for the way in", () => {
    const html = list();
    const headings = ["Product", "Category", "Price", "In stock", "On the shop", "Photo"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain('<span class="sr-only">Stock</span>');
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
  });

  it("makes the name the link to the product's form, stretched over its row, one for each product", () => {
    const html = list();

    for (const product of products) expect(html, product.name).toMatch(new RegExp(`<a [^>]*href="/admin/products/${product.id}"[^>]*>${product.name}</a>`));
    expect(html.match(/href="\/admin\/products\/\d+"/g)).toHaveLength(products.length);
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(products.length);
    expect(html).toContain("relative cursor-pointer");
  });

  it("keeps the order the API sent", () => {
    const html = list();

    expect(html.indexOf("Vitamin C Serum")).toBeLessThan(html.indexOf("Kojic Soap"));
    expect(html.indexOf("Kojic Soap")).toBeLessThan(html.indexOf("SPF Cream"));
  });

  it("shows the size under the name, small and grey, and nothing where there is none", () => {
    const html = list();

    expect(html).toContain('<div class="text-[12px] text-ink-3">15 ml</div>');
    expect(html.match(/<div class="text-\[12px\] text-ink-3">/g)).toHaveLength(3);
  });

  it("shows the category and the price from the API, formatted, at the right", () => {
    const html = list();

    expect(html).toContain(">Serums<");
    expect(html).toContain(">Sun care<");
    expect(html).toMatch(/text-right">Rs\. 2,400</);
    expect(html).toContain(">Rs. 850<");
    expect(html).toContain(">Rs. 2,750<");
  });

  it("draws the 40 px picture: the owner's photograph when there is one, otherwise the plate, and says nothing of it to a screen reader because the name is beside it", () => {
    const html = list();

    expect(html).toMatch(/<img [^>]*alt=""[^>]*src="http:\/\/localhost:8080\/media\/products\/a\.png"|<img [^>]*src="http:\/\/localhost:8080\/media\/products\/a\.png"[^>]*alt=""/);
    expect(html).not.toContain('alt="An amber bottle"');

    expect(html).toContain('src="http://localhost:8080/media/products/a.png"');
    for (const packaging of ["soap", "tube", "jar"]) expect(html, packaging).toContain(`data-packaging="${packaging}"`);
    expect(html.match(/size-10 rounded-thumb/g)).toHaveLength(products.length);
  });

  it("says each product's stock, shop and photograph as small chips in their own tones", () => {
    const html = list();
    const chip = (word: string) => [...html.matchAll(new RegExp(`<span class="([^"]*)">${word}</span>`, "g"))].map((match) => match[1]);

    expect(chip("In stock")).toHaveLength(3);
    expect(chip("Out of stock")).toHaveLength(1);
    expect(chip("Shown")).toHaveLength(3);
    expect(chip("Hidden")).toHaveLength(1);
    expect(chip("Yours")).toHaveLength(1);
    expect(chip("Missing")).toHaveLength(3);
    expect(chip("In stock")[0]).toContain("bg-green-tint text-green");
    expect(chip("Out of stock")[0]).toContain("bg-paper text-clay");
    expect(chip("Hidden")[0]).toContain("bg-paper-3");
    expect(chip("Missing")[0]).toContain("bg-amber-tint text-amber");
    for (const word of ["In stock", "Shown", "Missing"]) expect(chip(word)[0], word).toContain("h-6 px-2.5 text-[12px]");
  });

  it("draws no stock count: v1 keeps only whether a product is in stock", () => {
    expect(list()).not.toMatch(/>\d+ in stock</);
  });

  it("ends each row with a chevron a screen reader skips, hidden when the rows stack", () => {
    const html = list();

    expect(html.match(/<svg class="text-ink-off @max-\[900px\]\/page:hidden"[^>]*aria-hidden="true"/g)).toHaveLength(products.length);
    expect(html).toContain("@max-[900px]/page:hidden");
  });

  it("draws no note about the crop under the table, which is for the team", () => {
    expect(list()).not.toContain("product-group crop");
  });
});

describe("AdminProductList, a view", () => {
  it("shows only the products of the chosen pill", () => {
    const onTheShop = list({ show: "live" });
    expect(onTheShop).toContain("Kojic Soap");
    expect(onTheShop).not.toContain("SPF Cream");

    const hidden = list({ show: "hidden" });
    expect(hidden).toContain("SPF Cream");
    expect(hidden).not.toContain("Kojic Soap");

    const out = list({ show: "out" });
    expect(out).toContain("Coconut Body Butter");
    expect(out).not.toContain("Vitamin C Serum");
  });

  it("keeps every pill's count from the whole list, not from the view", () => {
    expect(list({ show: "hidden" })).toMatch(/>All<span class="font-medium text-ink-3">4<\/span>/);
  });
});

describe("AdminProductList, when there is nothing to show", () => {
  it("says there are no products yet, and to add the first", () => {
    const html = list({ products: [] });

    expect(html).toContain("No products yet");
    expect(html).toContain("Add the first one.");
    expect(html).not.toContain("<table");
  });

  it("says nothing is in the view, and to try another", () => {
    const html = list({ products: [aProduct()], show: "hidden" });

    expect(html).toContain("Nothing is hidden");
    expect(html).toContain("Try another filter.");
    expect(list({ products: [aProduct({ inStock: true })], show: "out" })).toContain("Nothing is out of stock");
    expect(list({ products: [aProduct({ active: false })], show: "live" })).toContain("Nothing is on the shop");
  });

  it("still has the pills and Add a product, so the view can be changed", () => {
    const html = list({ products: [] });

    expect(html).toContain('aria-label="Filter products"');
    expect(html).toContain("Add a product");
  });
});

describe("AdminProductList, escaping", () => {
  it("prints a name as text, never as markup", () => {
    const html = list({ products: [aProduct({ name: "<b>Bold</b> & Sons" })] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt; &amp; Sons");
  });
});

// The stock switch (decided with the developer on 2026-11-23): one button a row, from the product's own flag.
describe("AdminProductList, the stock switch", () => {
  const html = list();

  it("offers Mark out of stock on a product that is in stock and Back in stock on one that is not, each named with the product", () => {
    expect(html).toContain('aria-label="Mark out of stock, Vitamin C Serum"');
    expect(html).toContain('aria-label="Back in stock, Coconut Body Butter"');
    expect(html.match(/aria-label="(Mark out of stock|Back in stock), /g)).toHaveLength(products.length);
  });

  it("makes the step that needs the owner (Back in stock) the ink pill and the everyday change the quiet one", () => {
    expect(html).toMatch(/aria-label="Back in stock, Coconut Body Butter"[^>]*class="[^"]*bg-ink/);
    expect(html).toMatch(/aria-label="Mark out of stock, Vitamin C Serum"[^>]*class="[^"]*border border-line-1 bg-paper/);
  });

  it("tints a product that is on the shop but out of stock, as the Overview lists it, and no other", () => {
    expect(html.match(/<tr class="[^"]*bg-amber-tint/g)).toHaveLength(1);
    expect(list({ products: products.filter((product) => product.inStock || !product.active) })).not.toMatch(/<tr class="[^"]*bg-amber-tint/);
  });

  it("does not tint a product that is hidden from the shop, even when it is out of stock", () => {
    const hidden = [{ ...products[3], active: false, inStock: false }];

    expect(list({ products: hidden })).not.toMatch(/<tr class="[^"]*bg-amber-tint/);
  });

  it("shares one notice for the whole list", () => {
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });
});

