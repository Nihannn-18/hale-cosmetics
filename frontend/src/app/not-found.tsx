import { NotFoundContent } from "@/components/not-found-content";
import { SiteChrome } from "@/components/site-chrome";

// An address that matches no page at all. It sits outside the (site) layout, so it brings its own header and footer.
export default function NotFound() {
  return (
    <SiteChrome>
      <NotFoundContent />
    </SiteChrome>
  );
}
