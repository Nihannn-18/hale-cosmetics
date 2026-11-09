import Link from "next/link";

import { primaryButton, textLink } from "@/components/button-styles";
import { business } from "@/lib/business";

// The designed 404 screen.
export function NotFoundContent() {
  return (
    <div className="max-w-[560px] py-[clamp(40px,8vw,110px)]">
      <p className="font-display text-[length:clamp(64px,11vw,140px)] font-light leading-none text-champagne-500">404</p>
      <h1 className="mt-5 font-display text-[length:clamp(28px,3.6vw,44px)] font-light">This page is not here</h1>
      <p className="mt-[14px] text-[16px] font-light leading-[1.8] text-espresso-900/74">
        The link may be old, or the product may have been retired. Everything we sell is on the shop page.
      </p>
      <div className="mt-7 flex flex-wrap gap-4">
        <Link href="/shop" className={primaryButton}>
          Go to the shop
        </Link>
        <a href={business.whatsappUrl} className={textLink}>
          Ask on WhatsApp
        </a>
      </div>
    </div>
  );
}
