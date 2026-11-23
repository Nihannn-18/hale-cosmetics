import AxeBuilder from "@axe-core/playwright";
import { appendFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { OWNER_STATE, SITE, ownerApi, placeGuestOrder, requestConsultationAsGuest, runTag } from "./support";

// The accessibility pass: every page of the public site and of the owner's dashboard is checked by axe against WCAG 2.0, 2.1 and
// 2.2 level A and AA (contrast, names for every button, link and field, headings, landmarks, tap target size and so on), at a
// desktop width and at a phone's 360 px, and the page must not scroll sideways at 360 px. A page with a problem fails with the
// rule, how serious it is and the elements, so the failure says what to fix. The pages are drawn with reduced motion asked for,
// so no fade is half done when the colours are measured (the pages have a reduced motion mode of their own, which this also
// exercises).
//
// What this cannot prove: axe finds about a third of the real problems. A screen reader, keyboard-only use and zoom still need a
// person (docs/04 has the checklist).

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const VIEWPORTS = [
  { name: "1280 px", width: 1280, height: 900 },
  { name: "360 px", width: 360, height: 780 },
];

type Found = { id: string; impact?: string | null; help: string; nodes: { target: unknown[]; html: string }[] };

async function violations(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  // A11Y_LOG=some/file.jsonl also writes one line per problem (page, rule, element), to see them all at once across the pages.
  if (process.env.A11Y_LOG) {
    const lines = (result.violations as Found[]).flatMap((violation) =>
      violation.nodes.map((node) => JSON.stringify({ url: page.url().replace(SITE, ""), width: page.viewportSize()?.width, rule: violation.id, impact: violation.impact, target: node.target, html: node.html.slice(0, 160) })),
    );
    if (lines.length > 0) appendFileSync(process.env.A11Y_LOG, lines.join("\n") + "\n");
  }
  return (result.violations as Found[]).map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help}\n` +
      violation.nodes.map((node) => `    ${JSON.stringify(node.target)}  ${node.html.slice(0, 140)}`).join("\n"),
  );
}

// The page has finished drawing: its fonts are in and nothing is still loading (a loading placeholder is marked aria-busy). The
// network is not waited on to go quiet, because a page may keep a connection open for good reasons.
async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), undefined, { timeout: 15_000 });
  await page.waitForTimeout(300);
}

// Every control that is pressed with a finger is at least 44 by 44 px on a touch screen (the pages ask for that with the
// pointer-coarse variant; a mouse keeps the designs' sizes). A link inside a sentence or a list item's text is exempt, as WCAG
// exempts it, and so is a radio button or checkbox that is hidden because its whole labelled card is the thing pressed.
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>("a[href], button, input:not([type=hidden]), select, textarea, [role=button], summary")) {
      if ((element as HTMLButtonElement).disabled) continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (element instanceof HTMLInputElement && (element.type === "radio" || element.type === "checkbox") && box.width <= 2) continue;
      const inText = element.tagName === "A" && element.closest("p") !== null && getComputedStyle(element).display === "inline";
      if (inText) continue;
      if (box.width < 43.5 || box.height < 43.5) {
        const name = (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 30);
        found.push(`${element.tagName.toLowerCase()} ${Math.round(box.width)}x${Math.round(box.height)} "${name}"`);
      }
    }
    return found;
  });
}

async function check(page: Page, path: string, ready: () => Promise<unknown>, viewport: { width: number }, touch = false) {
  await page.goto(path);
  await ready();
  await settled(page);
  expect(await violations(page), `accessibility problems on ${path} at ${viewport.width} px`).toEqual([]);
  if (touch) expect(await smallTargets(page), `${path} has controls smaller than 44 px on a touch screen`).toEqual([]);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(sideways, `${path} scrolls sideways at ${viewport.width} px`).toBe(false);
}

const ids: { order?: number; invoice?: number; appointment?: number; customer?: number; product?: number; service?: number } = {};

test.beforeAll(async () => {
  // The data the dashboard's detail pages need: an order with an invoice, a consultation request, their customer.
  const tag = runTag();
  const order = await placeGuestOrder(tag);
  const consultation = await requestConsultationAsGuest(tag);
  const { api, post } = await ownerApi();

  const orders = (await (await api.get(`/api/v1/admin/orders?q=${order.reference}`)).json()) as { items: { id: number }[] };
  ids.order = orders.items[0].id;
  const detail = (await (await api.get(`/api/v1/admin/orders/${ids.order}`)).json()) as { customer: { id: number } };
  ids.customer = detail.customer.id;
  const invoice = (await post("/admin/invoices", { orderId: ids.order, discount: "0.00" })) as { id: number };
  ids.invoice = invoice.id;

  const appointments = (await (await api.get(`/api/v1/admin/appointments?status=REQUESTED&size=100`)).json()) as { items: { id: number; refNo: string }[] };
  ids.appointment = appointments.items.find((item) => item.refNo === consultation.reference)?.id ?? appointments.items[0].id;

  const products = (await (await api.get(`/api/v1/products?size=1`)).json()) as { items: { id: number }[] };
  ids.product = products.items[0].id;
  const services = (await (await api.get(`/api/v1/services?kind=TREATMENT`)).json()) as { id: number }[];
  ids.service = services[0].id;
});

for (const viewport of VIEWPORTS) {
  test.describe(`the public site at ${viewport.name}`, () => {
    let context: BrowserContext;
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      // The phone-width run is also a touch screen (a finger, not a mouse), so the touch sizes apply and are checked.
      context = await browser.newContext({ baseURL: SITE, viewport, reducedMotion: "reduce", ...(viewport.width < 768 ? { hasTouch: true, isMobile: true } : {}) });
      page = await context.newPage();
      // Something in the cart, so the cart and the checkout have lines to draw.
      await page.goto(`/shop/${ids.product}`);
      await page.getByRole("button", { name: "Add to cart" }).click();
      await expect(page.getByText(/in your cart|added/i).first()).toBeVisible();
    });

    test.afterAll(async () => context.close());

    const pages: [string, string, () => Promise<unknown>][] = [
      ["the landing page", "/", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the shop", "/shop", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["a product", `/shop/${ids.product ?? 1}`, () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the cart", "/cart", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the checkout", "/checkout", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the track page", "/track", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the treatments", "/treatments", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["a treatment", `/treatments/${ids.service ?? 2}`, () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the consultation request", "/consultation", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the customer's log in", "/account/login", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["creating an account", "/account/register", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["the owner's sign in", "/admin/login", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
      ["a page that does not exist", "/no-such-page", () => expect(page.getByRole("heading", { level: 1 })).toBeVisible()],
    ];

    // The cart drawer, open over the landing page (the cart has a product in it, from beforeAll).
    test("the open cart drawer", async () => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.getByRole("link", { name: /^Cart, 1 item$/ }).click();
      await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
      await expect(page.getByRole("dialog").getByText("Rs. ").first()).toBeVisible();
      await settled(page);
      expect(await violations(page), `accessibility problems in the open cart drawer at ${viewport.width} px`).toEqual([]);
      if (viewport.width < 768) expect(await smallTargets(page), "the open cart drawer has controls smaller than 44 px on a touch screen").toEqual([]);
    });

    for (const [name, path, ready] of pages) {
      test(`${name} (${path})`, async () => {
        // The product and treatment ids are known only after beforeAll, so these two paths are built when the test runs.
        const resolved = path.replace("/shop/1", `/shop/${ids.product}`).replace("/treatments/2", `/treatments/${ids.service}`);
        await check(page, resolved, ready, viewport, viewport.width < 768);
      });
    }
  });

  test.describe(`the owner's dashboard at ${viewport.name}`, () => {
    let context: BrowserContext;
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      context = await browser.newContext({ storageState: OWNER_STATE, baseURL: SITE, viewport, reducedMotion: "reduce" });
      page = await context.newPage();
    });

    test.afterAll(async () => context.close());

    const heading = () => expect(page.getByRole("heading").first()).toBeVisible();
    const pages: [string, () => string][] = [
      ["the overview", () => "/admin"],
      ["the orders", () => "/admin/orders"],
      ["an order", () => `/admin/orders/${ids.order}`],
      ["the appointments", () => "/admin/appointments"],
      ["an appointment", () => `/admin/appointments/${ids.appointment}`],
      ["the calendar", () => "/admin/calendar"],
      ["the products", () => "/admin/products"],
      ["a new product", () => "/admin/products/new"],
      ["a product", () => `/admin/products/${ids.product}`],
      ["the services", () => "/admin/services"],
      ["a service", () => `/admin/services/${ids.service}`],
      ["raw materials", () => "/admin/materials"],
      ["the purchases", () => "/admin/materials?tab=purchases&month=all"],
      ["raw material movements", () => "/admin/materials?tab=movements"],
      ["the reports", () => "/admin/materials?tab=reports"],
      ["the suppliers", () => "/admin/materials?tab=suppliers"],
      ["the invoices", () => "/admin/invoices"],
      ["an invoice", () => `/admin/invoices/${ids.invoice}`],
      ["the customers", () => "/admin/customers"],
      ["a customer", () => `/admin/customers/${ids.customer}`],
    ];

    for (const [name, path] of pages) {
      test(`${name}`, async () => {
        await check(page, path(), heading, viewport);
      });
    }
  });
}
