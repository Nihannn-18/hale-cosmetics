import { expect, test, type Page } from "@playwright/test";

import { guestContext, phoneFor, runTag, signInAsOwner } from "./support";

// The customer's Log in and Create an account pages and the owner's sign in: the form beside the showcase, a slow slideshow of the shop's
// photographs with the shop's line at the top and three glass cards (components/auth-showcase.tsx, docs/04). This journey drives the real
// pages: the slideshow moves on by itself and holds when a mouse rests on it and when the keyboard is on a dot (there is no pause button);
// it does not move for reduced motion and is still all there without scripts; on a phone it is the banner above the form with one card; and
// the words are readable over every photograph. A person can still create an account and log in beside it, and the owner can still sign in.
//
// The contrast is measured here because axe cannot read it: text over a photograph is "incomplete" to axe, never a failure. The words
// are hidden, a picture is taken of the place where they sit, and the brightest pixel of it is compared with the colour of the words.

const ACTIVE = '[data-slide][data-active]';

async function activeSlide(page: Page): Promise<string | null> {
  return page.locator(ACTIVE).getAttribute("data-slide");
}

// The state of the progress line in the dot of the photograph on show.
async function progress(page: Page) {
  return page.locator(".showcase-progress").evaluate((line) => {
    const style = getComputedStyle(line);
    return { playState: style.animationPlayState, name: style.animationName, transform: style.transform };
  });
}

// The lowest contrast ratio found between a colour of words (white at `alpha`) and the pixels of a picture of the place where they sit.
async function lowestContrast(page: Page, box: { x: number; y: number; width: number; height: number }, alpha: number): Promise<number> {
  const shot = await page.screenshot({ clip: box });
  return page.evaluate(
    async ({ base64, alpha }) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      const linear = (value: number) => {
        const v = value / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      const luminance = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      let lowest = Infinity;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
        const back = luminance(r, g, b);
        const words = luminance(255 * alpha + r * (1 - alpha), 255 * alpha + g * (1 - alpha), 255 * alpha + b * (1 - alpha));
        lowest = Math.min(lowest, (Math.max(words, back) + 0.05) / (Math.min(words, back) + 0.05));
      }
      return lowest;
    },
    { base64: shot.toString("base64"), alpha },
  );
}

// Where the words and the dots' lines are, found by what they are: the paragraph, the cards' two lines each, the lines of the dots.
async function placesOfWords(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[style*="--showcase-ms"]')!;
    const around = (element: Element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 1);
      const left = Math.min(...rects.map((rect) => rect.left));
      const top = Math.min(...rects.map((rect) => rect.top));
      return { x: left, y: top, width: Math.max(...rects.map((rect) => rect.right)) - left, height: Math.max(...rects.map((rect) => rect.bottom)) - top };
    };
    const shown = (element: Element) => element.getBoundingClientRect().width > 0;
    const cards = [...root.querySelectorAll("ul > li, [data-phone-card]")].filter(shown);
    return {
      slogan: around(root.querySelector("p")!),
      title: cards.map((card) => around(card.querySelectorAll("span.block")[0])),
      line: cards.map((card) => around(card.querySelectorAll("span.block")[1])),
      dots: [...root.querySelectorAll('[role="group"] button')].map((button) => {
        const track = button.querySelector("span")!.getBoundingClientRect();
        return { x: track.left, y: track.top, width: track.width, height: track.height };
      }),
    };
  });
}

test("the log in shows the shop's line and three cards, and the slideshow moves on by itself", async ({ browser }) => {
  const context = await guestContext(browser);
  const page = await context.newPage();
  await page.goto("/account/login");

  await expect(page.getByText("Elevating your natural beauty with expert care")).toBeVisible();
  const cards = page.getByRole("list", { name: "What an account gives you" }).getByRole("listitem");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("Track your orders");
  await expect(cards.nth(1)).toContainText("Request treatments");
  await expect(cards.nth(2)).toContainText("See every booking");
  // The consultation note the board gave this page is under the form now.
  await expect(page.getByText("A treatment request needs an account. A consultation does not.")).toBeVisible();

  // The page opens on one photograph; the others come once it has settled.
  expect(await activeSlide(page)).toBe("0");
  await expect(page.locator("[data-slide]")).toHaveCount(4);

  // Seven seconds later the line has filled and the slideshow has moved on, and the dot of the new photograph is the current one.
  await expect(page.locator(ACTIVE)).toHaveAttribute("data-slide", "1", { timeout: 12_000 });
  await expect(page.getByRole("button", { name: "Show photograph 2 of 4" })).toHaveAttribute("aria-current", "true");
  await context.close();
});

test("Create an account opens on another photograph than Log in, and keeps the cards", async ({ browser }) => {
  const context = await guestContext(browser);
  const page = await context.newPage();
  await page.goto("/account/register");

  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("list", { name: "What an account gives you" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.locator(`${ACTIVE} img`)).toHaveAttribute("src", /intro-mask/);
  await context.close();
});

test("the slideshow holds while a mouse rests on it and while the keyboard is on a dot, and there is no pause button", async ({ browser }) => {
  const context = await guestContext(browser);
  const page = await context.newPage();
  await page.goto("/account/login");
  await expect(page.locator("[data-slide]")).toHaveCount(4);

  // Running: the progress line's animation runs, and nothing on the page says pause.
  expect((await progress(page)).playState).toBe("running");
  await expect(page.getByRole("button", { name: /pause|play the slideshow/i })).toHaveCount(0);

  // Held while the mouse rests on the panel, and running again when it leaves.
  await page.locator('[style*="--showcase-ms"]').hover();
  await expect.poll(async () => (await progress(page)).playState).toBe("paused");
  // A moment for the last frame before the pause to be drawn, then the line must stand still.
  await page.waitForTimeout(300);
  const held = await progress(page);
  await page.waitForTimeout(1200);
  expect((await progress(page)).transform).toBe(held.transform);
  await page.mouse.move(5, 5);
  await expect.poll(async () => (await progress(page)).playState).toBe("running");

  // Held while the keyboard is on one of the dots, and running again when it leaves them.
  await page.getByLabel("Email").focus();
  for (let press = 0; press < 20; press++) {
    await page.keyboard.press("Tab");
    if (((await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) ?? "").startsWith("Show photograph")) break;
  }
  await expect(page.getByRole("button", { name: "Show photograph 1 of 4" })).toBeFocused();
  await expect.poll(async () => (await progress(page)).playState).toBe("paused");
  await page.getByLabel("Email").focus();
  await expect.poll(async () => (await progress(page)).playState).toBe("running");
  await context.close();
});

test("a dot shows its photograph and its line moves to that dot", async ({ browser }) => {
  const context = await guestContext(browser);
  const page = await context.newPage();
  await page.goto("/account/login");
  await expect(page.locator("[data-slide]")).toHaveCount(4);

  await page.getByRole("button", { name: "Show photograph 3 of 4" }).click();
  expect(await activeSlide(page)).toBe("2");
  await expect(page.getByRole("button", { name: "Show photograph 3 of 4" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("button", { name: "Show photograph 3 of 4" }).locator(".showcase-progress")).toHaveCount(1);
  await context.close();
});

test("with reduced motion nothing moves by itself, and everything is there at once", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: process.env.E2E_SITE_URL ?? "http://localhost:3200", reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto("/account/login");

  // The words are not waiting to come in.
  const opacities = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".enter-in")].map((element) => getComputedStyle(element).opacity));
  expect(opacities.length).toBeGreaterThanOrEqual(7);
  for (const opacity of opacities) expect(opacity).toBe("1");
  // The line runs no animation, so the slideshow never moves on by itself, and the picture does not drift.
  expect((await progress(page)).name).toBe("none");
  expect(await page.locator(ACTIVE).evaluate((slide) => getComputedStyle(slide).scale)).toBe("1");
  await page.waitForTimeout(2200);
  expect(await activeSlide(page)).toBe("0");
  // A dot still shows its photograph, in a quick fade.
  await page.getByRole("button", { name: "Show photograph 4 of 4" }).click();
  expect(await activeSlide(page)).toBe("3");
  await context.close();
});

test("without scripts the first photograph, the line, the cards and the form are all there", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: process.env.E2E_SITE_URL ?? "http://localhost:3200", javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto("/account/login");

  await expect(page.getByText("Elevating your natural beauty with expert care")).toBeVisible();
  await expect(page.getByRole("list", { name: "What an account gives you" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.locator("[data-slide]")).toHaveCount(1);
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await context.close();
});

// The three pages that carry the showcase, with how many photographs each has.
const PAGES = [
  { name: "the customer's log in", path: "/account/login", photographs: 4 },
  { name: "the owner's sign in", path: "/admin/login", photographs: 3 },
];

for (const { name, path, photographs } of PAGES) {
  test(`the words stay readable over every photograph of ${name}, on a desktop and on a phone`, async ({ browser }) => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 1024, height: 800 },
      { width: 390, height: 844 },
    ]) {
      const context = await browser.newContext({ baseURL: process.env.E2E_SITE_URL ?? "http://localhost:3200", reducedMotion: "reduce", viewport });
      const page = await context.newPage();
      await page.goto(path);
      await expect(page.locator("[data-slide]")).toHaveCount(photographs);
      // The words and the dots' lines are taken away, to see only the picture and the glass behind them.
      await page.addStyleTag({
        content:
          '[style*="--showcase-ms"] p, [style*="--showcase-ms"] li *, [style*="--showcase-ms"] [data-phone-card] * { color: transparent !important; } [style*="--showcase-ms"] [role="group"] button span { background: transparent !important; }',
      });

      for (let slide = 0; slide < photographs; slide++) {
        await page.getByRole("button", { name: `Show photograph ${slide + 1} of ${photographs}` }).click();
        await page.mouse.move(2, 2);
        await page.waitForTimeout(450);
        const places = await placesOfWords(page);
        const where = `${name} at ${viewport.width} px on photograph ${slide + 1}`;

        expect(await lowestContrast(page, places.slogan, 1), `the shop's line on ${where}`).toBeGreaterThanOrEqual(4.5);
        for (const title of places.title) expect(await lowestContrast(page, title, 1), `a card's title on ${where}`).toBeGreaterThanOrEqual(4.5);
        for (const line of places.line) expect(await lowestContrast(page, line, 0.86), `a card's second line on ${where}`).toBeGreaterThanOrEqual(4.5);
        for (const dot of places.dots) expect(await lowestContrast(page, dot, 0.7), `a dot's line on ${where}`).toBeGreaterThanOrEqual(3);
      }
      await context.close();
    }
  });
}

test("on a phone the showcase is the banner above the form, with one card that changes with the photograph", async ({ browser }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
  ]) {
    const context = await browser.newContext({ baseURL: process.env.E2E_SITE_URL ?? "http://localhost:3200", reducedMotion: "reduce", viewport });
    const page = await context.newPage();
    await page.goto("/account/login");
    await expect(page.locator("[data-slide]")).toHaveCount(4);

    const slogan = await page.getByText("Elevating your natural beauty with expert care").boundingBox();
    const heading = await page.getByRole("heading", { level: 1, name: "Log in" }).boundingBox();
    expect(slogan!.y, `the line is above the title at ${viewport.width} px`).toBeLessThan(heading!.y);
    // The three wide cards are not drawn; the one card is, and it changes with the photograph.
    await expect(page.getByRole("list", { name: "What an account gives you" })).toBeHidden();
    const card = page.locator("[data-phone-card]");
    await expect(card).toBeVisible();
    await expect(card).toContainText("Track your orders");
    await page.getByRole("button", { name: "Show photograph 2 of 4" }).click();
    await expect(card).toContainText("Request treatments");
    await page.getByRole("button", { name: "Show photograph 3 of 4" }).click();
    await expect(card).toContainText("See every booking");
    // No sideways scroll.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await context.close();
  }
});

test("the owner's sign in is the dark half of the same frame: three photographs, three cards about the dashboard, a way back to the shop", async ({ browser }) => {
  const context = await guestContext(browser);
  const page = await context.newPage();
  await page.goto("/admin/login");

  await expect(page.getByRole("heading", { level: 1, name: "Owner sign in" })).toBeVisible();
  await expect(page.getByText("Elevating your natural beauty with expert care")).toBeVisible();
  const cards = page.getByRole("list", { name: "What the dashboard is for" }).getByRole("listitem");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("Confirm appointments");
  await expect(cards.nth(1)).toContainText("Handle orders and invoices");
  await expect(cards.nth(2)).toContainText("Watch your raw materials");
  await expect(page.locator("[data-slide]")).toHaveCount(3);
  await expect(page.locator(`${ACTIVE} img`)).toHaveAttribute("src", /cta-ferns/);
  await expect(page.getByRole("button", { name: /pause|play the slideshow/i })).toHaveCount(0);
  // The form side is the dashboard's dark.
  const ground = await page.getByRole("heading", { level: 1, name: "Owner sign in" }).evaluate((heading) => getComputedStyle(heading.closest("div.flex")!).backgroundColor);
  expect(ground).toBe("rgb(26, 26, 26)");
  // A way back to the shop, for someone who landed here by mistake.
  await page.getByRole("link", { name: "Back to the shop" }).click();
  await expect(page).toHaveURL(/\/$/);
  await context.close();
});

test("the owner can still sign in beside the showcase, and a customer's login is refused with the same words as a wrong password", async ({ browser }) => {
  const tag = runTag();
  const email = `refused-${tag}@example.test`;
  const password = `Refused-${tag}-pass`;

  // A customer makes an account, then tries the owner's form with it.
  const customer = await guestContext(browser);
  const page = await customer.newPage();
  await page.goto("/account/register");
  await page.getByLabel("Full name").fill(`Refused Customer ${tag}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill(phoneFor(tag));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
  await customer.close();

  // The owner signs in through the same form and lands on the dashboard.
  const owner = await guestContext(browser);
  const ownerPage = await owner.newPage();
  await signInAsOwner(ownerPage);
  await expect(ownerPage).toHaveURL(/\/admin/);
  await owner.close();
});

test("a customer can still create an account and log in beside the showcase", async ({ browser }) => {
  const tag = runTag();
  const email = `showcase-${tag}@example.test`;
  const password = `Showcase-${tag}-pass`;
  const context = await guestContext(browser);
  const page = await context.newPage();

  await page.goto("/account/register");
  await page.getByLabel("Full name").fill(`Showcase Customer ${tag}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill(phoneFor(tag));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/account/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await context.close();
});
