import { publicApiBaseUrl } from "@/lib/public-config";

// Calls from the browser to the API. The login cookie rides along on its own (credentials: "include"), and every
// state-changing request also needs the CSRF token: the API sets it as the XSRF-TOKEN cookie, and the page sends
// the same value back in the X-XSRF-TOKEN header. The login token itself is httpOnly, so no script can read it.

export type ApiErrorBody = { code: string; message: string; fieldErrors: { field: string; message: string }[] };

export type PostResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: ApiErrorBody; retryAfterSeconds?: number };

// What the calls need from the browser, so tests can hand in a stand-in.
export type BrowserEnv = {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  cookies: () => string;
  apiBaseUrl: string;
};

export function readCookie(name: string, cookieString: string): string | null {
  for (const part of cookieString.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return null;
}

function browserEnv(): BrowserEnv {
  return { fetch: (url, init) => fetch(url, init), cookies: () => document.cookie, apiBaseUrl: publicApiBaseUrl };
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "message" in value &&
    typeof value.message === "string" &&
    "fieldErrors" in value &&
    Array.isArray(value.fieldErrors)
  );
}

const UNKNOWN: ApiErrorBody = { code: "UNKNOWN", message: "Something went wrong at our end. Nothing was saved. Try again in a moment.", fieldErrors: [] };
const NETWORK: ApiErrorBody = {
  code: "NETWORK_ERROR",
  message: "We could not reach the server. Check your connection and try again.",
  fieldErrors: [],
};

async function csrfToken(env: BrowserEnv): Promise<string | null> {
  const existing = readCookie("XSRF-TOKEN", env.cookies());
  if (existing) return existing;
  // The API sets the cookie on every response, so any request gets one. /auth/me is the cheapest.
  await env.fetch(`${env.apiBaseUrl}/api/v1/auth/me`, { credentials: "include" });
  return readCookie("XSRF-TOKEN", env.cookies());
}

// What the API answered, as a value: the data, or the error shape (and how long to wait if it is rate limiting).
async function toResult<T>(response: Response): Promise<PostResult<T>> {
  if (response.ok) {
    const data = response.status === 204 ? undefined : await response.json();
    return { ok: true, status: response.status, data: data as T };
  }

  const parsed: unknown = await response.json().catch(() => null);
  const error = isErrorBody(parsed) ? parsed : UNKNOWN;
  const retryAfter = Number(response.headers.get("Retry-After"));
  return response.status === 429 && retryAfter > 0
    ? { ok: false, status: response.status, error, retryAfterSeconds: retryAfter }
    : { ok: false, status: response.status, error };
}

type SendOptions = { json: unknown } | { form: FormData };

async function send<T>(method: string, path: string, options: SendOptions, env: BrowserEnv): Promise<PostResult<T>> {
  try {
    const token = await csrfToken(env);
    const headers: Record<string, string> = {};
    if (token) headers["X-XSRF-TOKEN"] = token;
    // A JSON body names its type. A form (a file upload) must not: the browser adds "multipart/form-data" together
    // with the boundary that separates the parts, and a Content-Type written by hand would leave the boundary out.
    if ("json" in options) headers["Content-Type"] = "application/json";

    const response = await env.fetch(`${env.apiBaseUrl}/api/v1${path}`, {
      method,
      credentials: "include",
      headers,
      body: "json" in options ? JSON.stringify(options.json) : options.form,
    });

    return await toResult<T>(response);
  } catch {
    return { ok: false, status: 0, error: NETWORK };
  }
}

export function sendJson<T = unknown>(
  method: "POST" | "PUT" | "PATCH",
  path: string,
  body: unknown,
  env: BrowserEnv = browserEnv(),
): Promise<PostResult<T>> {
  return send<T>(method, path, { json: body }, env);
}

export function postJson<T = unknown>(path: string, body: unknown, env: BrowserEnv = browserEnv()): Promise<PostResult<T>> {
  return sendJson<T>("POST", path, body, env);
}

// A multipart/form-data POST, for uploading a file together with its text fields.
export function postForm<T = unknown>(path: string, form: FormData, env: BrowserEnv = browserEnv()): Promise<PostResult<T>> {
  return send<T>("POST", path, { form }, env);
}

// A GET. It changes nothing on the server, so it needs no CSRF token. The query is encoded here, and a value that is
// undefined is left out. (The guest order lookup asks this way, with the phone in the query: that is the API's own
// request, not the address of the page.)
export async function getJson<T = unknown>(
  path: string,
  query: Record<string, string | undefined> = {},
  env: BrowserEnv = browserEnv(),
): Promise<PostResult<T>> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) search.set(key, value);
  }
  const queryString = search.toString();

  try {
    const response = await env.fetch(`${env.apiBaseUrl}/api/v1${path}${queryString ? `?${queryString}` : ""}`, {
      method: "GET",
      credentials: "include",
    });
    return await toResult<T>(response);
  } catch {
    return { ok: false, status: 0, error: NETWORK };
  }
}
