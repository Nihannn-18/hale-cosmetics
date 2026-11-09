"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { sendJson } from "@/lib/browser-api";

// The small switches in a list row. Clicking one sends a PATCH and then asks the server for the fresh list, so
// what is shown is always what the API says. While it runs the switch is disabled, and a refusal is announced.
export function SwitchButton({
  label,
  checked,
  path,
  field,
}: {
  label: string;
  checked: boolean;
  path: string;
  field: "active" | "inStock";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    setPending(true);
    setFailed(false);
    const result = await sendJson("PATCH", path, { [field]: !checked });
    setPending(false);
    if (!result.ok) {
      setFailed(true);
      return;
    }
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={pending}
        onClick={toggle}
        className="grid min-h-11 min-w-11 place-items-center disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`relative inline-block h-5 w-9 rounded-[10px] transition-colors duration-(--motion-micro) ease-hale ${checked ? "bg-forest-500" : "bg-espresso-900/25"}`}
        >
          <span
            className={`absolute left-[3px] top-[3px] size-3.5 rounded-full bg-ivory transition-transform duration-(--motion-micro) ease-hale ${checked ? "translate-x-4" : ""}`}
          />
        </span>
      </button>
      {failed ? (
        <span role="alert" className="sr-only">
          Could not change {label}. Try again.
        </span>
      ) : null}
    </>
  );
}
