import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Newsreader, Sora } from "next/font/google";
import { Footer } from "../components/Footer";
import { NavBar } from "../components/NavBar";
import { SpotlightProvider } from "../components/SpotlightProvider";
import "./globals.css";
import { Providers } from "./providers";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PalatePass | Eat where your people eat",
    template: "%s",
  },
  description:
    "Rate restaurants from 1 to 10, follow people whose taste you trust, and get recommendations that explain themselves.",
  applicationName: "PalatePass",
  openGraph: {
    type: "website",
    siteName: "PalatePass",
    title: "PalatePass | Eat where your people eat",
    description: "Restaurant discovery, rated by people you trust.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#faf7f2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${sora.variable} ${newsreader.variable} antialiased pt-24 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0`}
        suppressHydrationWarning
      >
        <Providers>
          <SpotlightProvider />
          <NavBar />
          {children}
          <Footer />
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
