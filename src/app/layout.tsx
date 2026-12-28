import type { Metadata, Viewport } from "next";
import "@fontsource/anton/latin-400.css";
import "@fontsource/playfair-display/latin-900-italic.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/caveat/latin-600.css";
import "./globals.css";
import { siteUrl } from "./site";
const title = "Allegedly. — Some Stories Deserve a Presentation.";
const description =
  "Turn your gist, screenshots and voice notes into interactive stories your friends can tap through. Add plot twists, polls, reactions and a little drama.";
export const metadata: Metadata = {
  metadataBase: siteUrl,
  title,
  description,
  openGraph: { title, description, type: "website" },
  appleWebApp: { capable: true, title: "Allegedly." },
  twitter: { card: "summary_large_image", title, description },
};
export const viewport: Viewport = {
  themeColor: "#FAF6ED",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
