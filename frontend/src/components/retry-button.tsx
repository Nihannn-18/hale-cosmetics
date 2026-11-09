"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { outlineButton } from "@/components/button-styles";

// "Try again" on an error state. router.refresh() asks the server to render the page again, which
// asks the API again; the rest of the page (header, filters) stays where it is.
export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className={outlineButton}
      disabled={pending}
      aria-busy={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      Try again
    </button>
  );
}
