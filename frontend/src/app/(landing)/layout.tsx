import { SiteChrome } from "@/components/site-chrome";

// The landing page has the public header and footer like every other public page, but its sections run the full width
// (the dark WhatsApp band touches both edges), so the frame leaves out the padded column the other pages sit in.
export default function LandingLayout({ children }: LayoutProps<"/">) {
  return <SiteChrome bare>{children}</SiteChrome>;
}
