import { unstable_rethrow } from "next/navigation";

const DEFAULT_API_BASE_URL = "http://localhost:8080";
const TIMEOUT_MS = 3000;

export type QueryValue = string | number | undefined;

// Everything that can go wrong when asking the API for something. `status` is the HTTP status when the
// API answered, and `code` is its error code ("NOT_FOUND"). Both are undefined when it could not be reached.
export class ApiError extends Error {
  readonly status: number | undefined;
  readonly code: string | undefined;

  constructor(message: string, options: { status?: number; code?: string; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
  }
}

// Server-side only: the browser never calls the API. API_BASE_URL is read from the frontend's own
// environment (frontend/.env*), not from the repo-root .env.
export function apiBaseUrl(): string {
  return (process.env.API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/+$/, "");
}

function errorCode(body: unknown): string | undefined {
  if (typeof body === "object" && body !== null && "code" in body && typeof body.code === "string") {
    return body.code;
  }
  return undefined;
}

// GET /api/v1<path>. Never cached (the owner's changes show at once) and never waits forever.
// options.cookie is passed on as the Cookie header: a page built on the server uses it to speak for the logged-in
// visitor, whose browser cookie the API would otherwise never see.
export async function apiGet<T>(
  path: string,
  query: Record<string, QueryValue> = {},
  options: { cookie?: string } = {},
): Promise<T> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) search.set(key, String(value));
  }
  const queryString = search.toString();
  const url = `${apiBaseUrl()}/api/v1${path}${queryString ? `?${queryString}` : ""}`;

  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      headers: options.cookie ? { Accept: "application/json", Cookie: options.cookie } : { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    // A no-store fetch throws a Next.js error while Next decides if a page can be built ahead of time.
    // That is not a network failure, so it goes back to Next.js untouched.
    unstable_rethrow(cause);
    throw new ApiError("The API could not be reached.", { cause });
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    throw new ApiError(`The API sent an answer that is not JSON (HTTP ${response.status}).`, {
      status: response.status,
      cause,
    });
  }

  if (!response.ok) {
    throw new ApiError(`The API answered HTTP ${response.status}.`, {
      status: response.status,
      code: errorCode(body),
    });
  }

  return body as T;
}
