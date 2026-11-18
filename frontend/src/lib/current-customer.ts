import { unstable_rethrow } from "next/navigation";

import { currentSession } from "@/lib/current-session";

// Who is logged in, as far as a form that can be sent by a guest or a customer cares: the customer's name and email, or null
// for a guest (and for the owner, who is not a customer). If the API cannot be asked, the page still works as a guest's: a
// customer who is really logged in is treated as their account by the API whatever the form shows, and nothing can be sent
// while the API is down anyway.
export async function currentCustomerOrNull(): Promise<{ fullName: string; email: string } | null> {
  try {
    const session = await currentSession();
    return session?.role === "CUSTOMER" && session.fullName ? { fullName: session.fullName, email: session.email } : null;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
