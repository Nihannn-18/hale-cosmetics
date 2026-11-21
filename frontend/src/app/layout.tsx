import type { Metadata } from "next";
import { Cormorant_Garamond, IBM_Plex_Mono, Jost, Manrope, Parisienne } from "next/font/google";
import "./globals.css";

// The v2 fonts (the redesign, docs/redesign/build-plan.md): Manrope for everything and IBM Plex Mono only for reference numbers. They
// are named font-ui and font-ref in globals.css. preload is off until the first v2 screen uses them, so the first-round pages do not
// download them; a font that nothing on the page uses is never fetched. The first-round fonts below go in the last step.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  preload: false,
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  display: "swap",
});

const parisienne = Parisienne({
  variable: "--font-parisienne",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "HALE Cosmetics & Aesthetics", template: "%s | HALE Cosmetics & Aesthetics" },
  description:
    "Elevating your natural beauty through advanced, personalized aesthetic treatments and expert skincare.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${jost.variable} ${parisienne.variable} ${manrope.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
