import { deflateSync } from "node:zlib";
import { type APIRequestContext, type Browser, type BrowserContext, type Page, request } from "@playwright/test";

// What the journeys share: where the throwaway system listens, the test owner it was started with, and small helpers.
// These are test values for the throwaway stack that scripts/e2e-stack.sh starts; nothing here is a real login.
export const SITE = process.env.E2E_SITE_URL ?? "http://localhost:3200";
export const API = process.env.E2E_API_URL ?? "http://localhost:8200";
export const OWNER = { email: "owner@e2e.test", password: process.env.E2E_OWNER_PASSWORD ?? "e2e-owner-pass-123" };
export const OWNER_STATE = "e2e/.auth/owner.json";

// A short, unique tag for the data one run makes (names, emails, phones), so reruns on the same database never collide.
export function runTag(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(-7);
}

// A Sri Lankan mobile number that is unique to this run: 077 followed by seven digits taken from the clock.
export function phoneFor(tag: string): string {
  const digits = (parseInt(tag, 36) % 10_000_000).toString().padStart(7, "0");
  return `077${digits}`;
}

// A browser that is logged in as the owner (the dashboard), and one that is nobody (a guest).
export async function ownerContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({ storageState: OWNER_STATE, baseURL: SITE, viewport: { width: 1280, height: 900 } });
}

export async function guestContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 } });
  await skipSplash(context);
  return context;
}

// Logs the owner in through the real sign in page.
export async function signInAsOwner(page: Page): Promise<void> {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password", { exact: true }).fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/admin");
}

// A request context for the API that is logged in as the owner, for setting up the data a journey starts from (the
// journey itself still drives the page it is about). It signs in with the API's own login and sends the CSRF header the
// API asks of every write.
export async function ownerApi(): Promise<{ api: APIRequestContext; post: (path: string, data: unknown) => Promise<unknown>; patch: (path: string, data: unknown) => Promise<unknown> }> {
  const api = await request.newContext({ baseURL: API });
  const csrf = async () => {
    const state = await api.storageState();
    return state.cookies.find((cookie) => cookie.name === "XSRF-TOKEN")?.value ?? "";
  };
  await api.get("/api/v1/categories");
  const login = await api.post("/api/v1/auth/login", {
    data: { email: OWNER.email, password: OWNER.password },
    headers: { "X-XSRF-TOKEN": await csrf() },
  });
  if (!login.ok()) throw new Error(`The owner could not sign in to the API: ${login.status()} ${await login.text()}`);

  return {
    api,
    post: async (path, data) => {
      const response = await api.post(`/api/v1${path}`, { data: data as object, headers: { "X-XSRF-TOKEN": await csrf() } });
      if (!response.ok()) throw new Error(`POST ${path} answered ${response.status()}: ${await response.text()}`);
      return response.status() === 204 ? null : response.json();
    },
    patch: async (path, data) => {
      const response = await api.patch(`/api/v1${path}`, { data: data as object, headers: { "X-XSRF-TOKEN": await csrf() } });
      if (!response.ok()) throw new Error(`PATCH ${path} answered ${response.status()}: ${await response.text()}`);
      return response.status() === 204 ? null : response.json();
    },
  };
}

// Places an order the way the website does (POST /orders as a guest, with the CSRF header), for the journeys that start from
// an order that already exists. Returns the reference and the phone to look it up with.
export async function placeGuestOrder(tag: string): Promise<{ reference: string; phone: string; body: unknown }> {
  const api = await request.newContext({ baseURL: API });
  await api.get("/api/v1/categories");
  const csrf = (await api.storageState()).cookies.find((cookie) => cookie.name === "XSRF-TOKEN")?.value ?? "";
  const products = (await (await api.get("/api/v1/products?size=100")).json()) as { items: { id: number; name: string }[] };
  const serum = products.items.find((product) => product.name === "Alpha Arbutin Serum");
  if (!serum) throw new Error("The demo catalogue has no Alpha Arbutin Serum");

  const phone = phoneFor(tag);
  const response = await api.post("/api/v1/orders", {
    headers: { "X-XSRF-TOKEN": csrf },
    data: {
      customer: { fullName: `Journey Customer ${tag}`, phone, email: `customer-${tag}@example.test` },
      fulfilmentType: "DELIVERY",
      deliveryAddress: "12 Galle Road, Panadura",
      paymentPreference: "CASH",
      items: [{ productId: serum.id, quantity: 1 }],
    },
  });
  if (!response.ok()) throw new Error(`POST /orders answered ${response.status()}: ${await response.text()}`);
  const order = (await response.json()) as { orderNo: string };
  return { reference: order.orderNo, phone, body: order };
}

// A day far enough ahead (a month to a year) and different on every run, so the appointments one run confirms never meet the ones
// an earlier run left on the same database (the same staff member cannot be double booked, rule R3).
export function uniqueDay(tag: string): string {
  return daysAhead(30 + (parseInt(tag, 36) % 330));
}

export function daysAhead(days: number): string {
  const day = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return day.toISOString().slice(0, 10);
}

// Asks for a consultation the way the website does (POST /appointments/consultation as a guest), for the journeys that need
// a second request to exist. Returns the reference to find it by.
export async function requestConsultationAsGuest(tag: string): Promise<{ reference: string; phone: string; body: unknown }> {
  const api = await request.newContext({ baseURL: API });
  await api.get("/api/v1/categories");
  const csrf = (await api.storageState()).cookies.find((cookie) => cookie.name === "XSRF-TOKEN")?.value ?? "";
  const phone = phoneFor(tag);
  const response = await api.post("/api/v1/appointments/consultation", {
    headers: { "X-XSRF-TOKEN": csrf },
    data: {
      customer: { fullName: `Journey Second ${tag}`, phone, email: `second-${tag}@example.test` },
      serviceId: null,
      requestedStart: `${daysAhead(45)}T10:00:00+05:30`,
      notes: "A second request, to test that the owner cannot double book",
    },
  });
  if (!response.ok()) throw new Error(`POST /appointments/consultation answered ${response.status()}: ${await response.text()}`);
  const booking = (await response.json()) as { refNo: string };
  return { reference: booking.refNo, phone, body: booking };
}

// The landing page's splash covers the page for four seconds on a visitor's first visit of the session, and a click anywhere under it
// waits until it is gone. The journeys that are not about the splash mark it as already seen (the cookie it leaves), as a returning
// visitor would be.
export async function skipSplash(context: BrowserContext): Promise<void> {
  await context.addCookies([{ name: "hale-splash-seen", value: "1", url: SITE }]);
}

// A real PNG of the given size, made in memory, for a journey that uploads a photograph (the API reads the file's own bytes, so a name or a
// content type alone would not do). It is a flat grey picture: only its shape matters to the form's 3:4 check.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Buffer): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

export function pngFile(width: number, height: number): { name: string; mimeType: string; buffer: Buffer } {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits a channel
  header[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x9a)]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  return { name: `photo-${width}x${height}.png`, mimeType: "image/png", buffer };
}
