import type { Metadata } from "next";

// The dashboard is not for search engines, and its pages share one title style.
export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s | HALE Dashboard" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
