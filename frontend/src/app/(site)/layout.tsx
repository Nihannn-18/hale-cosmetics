import { SiteChrome } from "@/components/site-chrome";

// Every public page (shop, product, treatments, and the pages that follow) shares the header and footer.
// The owner dashboard will be its own route group with its own layout.
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteChrome>{children}</SiteChrome>;
}
