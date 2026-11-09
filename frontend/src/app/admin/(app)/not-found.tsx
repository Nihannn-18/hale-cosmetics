import Link from "next/link";

import { outlineButton } from "@/components/button-styles";

// Inside the dashboard: a product or service that does not exist (an old link, or a mistyped number).
export default function DashboardNotFound() {
  return (
    <div className="max-w-[52ch]">
      <h1 className="font-display text-[length:clamp(26px,3vw,36px)] font-light">That page is not here</h1>
      <p className="mt-3 text-[15px] leading-[1.7] text-espresso-900/68">
        The link may be old, or the product or service may not exist. Go back to a list and choose from there.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/admin/products" className={outlineButton}>
          Products
        </Link>
        <Link href="/admin/services" className={outlineButton}>
          Services
        </Link>
      </div>
    </div>
  );
}
