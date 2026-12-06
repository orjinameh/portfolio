/**
 * Fonts are bundled with the project (open-licensed, subset to Latin) so the site builds and runs
 * without any network access to a font service. Licences are in ./fonts/licenses.
 */
import localFont from "next/font/local";

export const display = localFont({
  src: "./fonts/anton-latin.woff",
  weight: "400",
  variable: "--font-display",
  display: "swap",
});
export const sans = localFont({
  src: [
    { path: "./fonts/firasans-400.woff", weight: "400", style: "normal" },
    { path: "./fonts/firasans-500.woff", weight: "500", style: "normal" },
    { path: "./fonts/firasans-600.woff", weight: "600", style: "normal" },
  ],
  variable: "--font-sans",
  display: "swap",
});
export const mono = localFont({
  src: [
    { path: "./fonts/anonymouspro-400.woff", weight: "400", style: "normal" },
    { path: "./fonts/anonymouspro-700.woff", weight: "700", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
});
