import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ApiError, apiGet, type QueryValue } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/session";

// GET /api/v1/me/<path> for an account page built on the server, speaking for the logged-in customer by passing the
// login cookie on. A login that ran out (or an account switched off) sends them to the login page; the owner, who has no
// orders of their own, is sent to the dashboard.
export async function customerGet<T>(path: string, query: Record<string, QueryValue> = {}): Promise<T> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    return await apiGet<T>(`/me${path}`, query, { cookie: token ? `${SESSION_COOKIE}=${token}` : undefined });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/account/login");
    if (error instanceof ApiError && error.status === 403) redirect("/admin");
    throw error;
  }
}
