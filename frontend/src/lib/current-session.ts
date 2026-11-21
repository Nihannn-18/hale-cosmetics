import { cookies } from "next/headers";
import { cache } from "react";

import { fetchSession, SESSION_COOKIE } from "@/lib/session";

// The logged-in visitor for the page being built, or null. Asked once per request however many parts need it.
export const currentSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return fetchSession(token ? `${SESSION_COOKIE}=${token}` : undefined);
});
