import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { TransitionProvider } from "@/components/TransitionProvider";
import { site } from "@/lib/content";
import { display, mono, sans } from "./fonts";
import "./globals.css";

const base =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.description,
  icons: { icon: "/favicon.svg" },
  openGraph: { title: site.name, description: site.tagline, type: "website", siteName: site.name },
  twitter: { card: "summary", title: site.name, description: site.tagline },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="/directory">
          Skip to the conventional view
        </a>
        <TransitionProvider>{children}</TransitionProvider>
      </body>
    </html>
  );
}
