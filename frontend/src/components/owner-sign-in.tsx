import { AuthSplit } from "@/components/auth-split";
import { LoginForm } from "@/components/auth-forms";

// The owner's sign in: the same frame as the customer's pages (components/auth-split.tsx), so the whole site speaks one language, but with the
// form on the dashboard's dark and the showcase's own photographs (the ferns, the leaf-shadow wall and the facial, darkened) and words
// (what the dashboard is for). Redesigned on 2026-11-23 at the developer's wish; the approved board (Admin-v2-SignIn) drew one dark glass card
// over the ferns, and docs/04 records the change. Customers do not sign in here, and the page says so, with a way back to the shop. The page's one
// h1 is its title. No live figure is shown before sign in.
export function OwnerSignIn({ next }: { next: string }) {
  return (
    <div className="@container/page min-h-dvh bg-menu font-ui text-paper">
      <AuthSplit
        tone="dark"
        kind="owner"
        title="Owner sign in"
        sub="This area is for the owner and staff."
        note="Customers do not sign in here. The shop and the booking pages have their own log in."
        backLink={{ href: "/", label: "Back to the shop" }}
      >
        <LoginForm variant="owner" next={next} />
      </AuthSplit>
    </div>
  );
}
