import { Suspense, type ReactNode } from "react";

import { CartDrawer } from "@/components/cart-drawer";
import { CartToast } from "@/components/cart-toast";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { loadBusinessDetails } from "@/lib/business-details";
import { loadCategories } from "@/lib/shop";

// The footer's Shop links and the owner's email and address come from the API. This fetches them inside its own Suspense boundary, so a
// slow API never holds up the header or the page: a layout that waits for data blocks every page under it. Neither loader ever throws.
async function FooterWithCategories({ year }: { year: number }) {
  const [categories, details] = await Promise.all([loadCategories(), loadBusinessDetails()]);
  return <SiteFooter categories={categories} year={year} details={details} />;
}

const NO_DETAILS = { email: null, addressLines: [], openingHours: [] };

// The public site's frame: header, page, footer. The (site) layout wraps every public page in it, and
// the app-wide 404 page uses it too, because an unknown address is not inside any route group.
//
// An ordinary page sits in a padded, centred column, clear of the floating navigation pill above it, on the v2 white (the boards' pages are
// white, not the first round's ivory, which the body keeps until the redesign's last step). A "bare" page (the landing page)
// gets the whole width and sets its own padding, because its hero runs up behind the pill and its dark WhatsApp band runs from edge to
// edge. overPhoto says there is a photograph behind the pill at the top of the page (the landing page, once it has its photograph hero), so
// the pill is the hero's lighter glass there and the denser glass everywhere else. The whole frame is the "page" container the v2 layouts are measured against (@container/page): a table or a footer reflows by
// the width of the page it is on, not of the screen, so it still works beside the dashboard's side menu.
export function SiteChrome({ children, bare = false, overPhoto = false }: { children: ReactNode; bare?: boolean; overPhoto?: boolean }) {
  const year = new Date().getFullYear();

  // The screens only set a line height where they mean one (paragraphs, headings). Everything else uses the
  // browser's normal line height, so this wrapper does too, instead of the page-wide 1.75.
  return (
    <div className="@container/page flex flex-1 flex-col leading-[normal]">
      <SiteHeader overPhoto={overPhoto} />
      {bare ? (
        <main className="flex-1">{children}</main>
      ) : (
        <main className="flex-1 bg-paper px-[clamp(18px,4vw,56px)] pb-30 pt-[clamp(112px,12vw,150px)] text-ink">
          <div className="mx-auto max-w-content">{children}</div>
        </main>
      )}
      <Suspense fallback={<SiteFooter categories={[]} year={year} details={NO_DETAILS} />}>
        <FooterWithCategories year={year} />
      </Suspense>
      {/* The cart drawer and the "Added to cart" notice are drawn once for every public page. */}
      <CartDrawer />
      <CartToast />
    </div>
  );
}
