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

const UNKNOWN: ApiErrorBody = { code: "UNKNOWN", message: "Something went wrong. Please try again.", fieldErrors: [] };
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

export async function postJson<T = unknown>(
  path: string,
  body: unknown,
  env: BrowserEnv = browserEnv(),
): Promise<PostResult<T>> {
  try {
    const token = await csrfToken(env);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["X-XSRF-TOKEN"] = token;

    const response = await env.fetch(`${env.apiBaseUrl}/api/v1${path}`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify(body),
    });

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
  } catch {
    return { ok: false, status: 0, error: NETWORK };
  }
}
