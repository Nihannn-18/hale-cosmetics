import { Suspense, type ReactNode } from "react";

import { CartDrawer } from "@/components/cart-drawer";
import { CartToast } from "@/components/cart-toast";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { loadCategories } from "@/lib/shop";

// The footer's Shop links come from the API. This fetches them inside its own Suspense boundary, so a slow
// API never holds up the header or the page: a layout that waits for data blocks every page under it.
async function FooterWithCategories({ year }: { year: number }) {
  return <SiteFooter categories={await loadCategories()} year={year} />;
}

// The public site's frame: header, page, footer. The (site) layout wraps every public page in it, and
// the app-wide 404 page uses it too, because an unknown address is not inside any route group.
//
// An ordinary page sits in a padded, centred column. A "bare" page (the landing page) gets the whole width and sets its own
// padding, because its dark WhatsApp band runs from edge to edge.
export function SiteChrome({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const year = new Date().getFullYear();

  // The screens only set a line height where they mean one (paragraphs, headings). Everything else uses the
  // browser's normal line height, so this wrapper does too, instead of the page-wide 1.75.
  return (
    <div className="flex flex-1 flex-col leading-[normal]">
      <SiteHeader />
      {bare ? (
        <main className="flex-1">{children}</main>
      ) : (
        <main className="flex-1 px-[clamp(18px,4vw,56px)] pb-30 pt-[clamp(28px,5vw,64px)]">
          <div className="mx-auto max-w-content">{children}</div>
        </main>
      )}
      <Suspense fallback={<SiteFooter categories={[]} year={year} />}>
        <FooterWithCategories year={year} />
      </Suspense>
      {/* The cart drawer and the "Added to cart" notice are drawn once for every public page. */}
      <CartDrawer />
      <CartToast />
    </div>
  );
}
