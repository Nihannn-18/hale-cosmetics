import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import "./globals.css";

// The fonts (docs/04, section 1): Manrope for everything and IBM Plex Mono only for reference numbers. They are named font-ui and font-ref in
// globals.css. Next downloads a font only when a page uses it, and preloads these two for every page.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "HALE Cosmetics & Aesthetics", template: "%s | HALE Cosmetics & Aesthetics" },
  description:
    "Elevating your natural beauty through advanced, personalized aesthetic treatments and expert skincare.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} ${plexMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
