import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ApiError, apiGet, type QueryValue } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/session";

// GET /api/v1/admin/<path> for a dashboard page built on the server, speaking for the logged-in owner by passing
// the login cookie on. If the login ran out since the page was opened, the owner is sent to sign in again.
export async function adminGet<T>(path: string, query: Record<string, QueryValue> = {}): Promise<T> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    return await apiGet<T>(`/admin${path}`, query, { cookie: token ? `${SESSION_COOKIE}=${token}` : undefined });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) redirect("/admin/login");
    throw error;
  }
}
