import { ApiError, apiGet } from "@/lib/api";

// The name of the login cookie the API sets (httpOnly, so only the server side of the site can read it).
export const SESSION_COOKIE = "hale_session";

// Who is logged in, as GET /auth/me describes them. customerId and fullName are null for the owner.
export type Session = {
  userId: number;
  role: "OWNER" | "CUSTOMER";
  email: string;
  customerId: number | null;
  fullName: string | null;
};

// Pages are built on the server, where the browser's cookie is not sent to the API by itself, so the login cookie
// is passed on by hand. null means nobody is logged in (or the login ran out, or was tampered with). Any other
// failure is an outage and goes up to the page, because "the API is down" is not the same as "logged out".
export async function fetchSession(loginCookie: string | undefined): Promise<Session | null> {
  if (!loginCookie) return null;
  try {
    return await apiGet<Session>("/auth/me", {}, { cookie: loginCookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
