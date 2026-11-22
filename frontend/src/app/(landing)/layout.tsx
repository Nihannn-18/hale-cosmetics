import { SiteChrome } from "@/components/site-chrome";

// The landing page has the public header and footer like every other public page, but its sections run the full width (the hero runs
// up behind the navigation pill, and the closing band touches both edges), so the frame leaves out the padded column the other pages sit
// in. There is a photograph behind the pill at the top of this page, so the pill is the hero's lighter glass until the page scrolls.
export default function LandingLayout({ children }: LayoutProps<"/">) {
  return (
    <SiteChrome bare overPhoto>
      {children}
    </SiteChrome>
  );
}
