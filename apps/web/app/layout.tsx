import { SITE_URL } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Figtree,
  Noto_Serif_Bengali,
  Noto_Serif_Devanagari,
  Noto_Serif_Kannada,
  Noto_Serif_Malayalam,
  Noto_Serif_Tamil,
  Noto_Serif_Telugu,
} from "next/font/google";
import { SiteAnalytics } from "@/components/site-analytics";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getMessages } from "@/lib/i18n";
import { EARLY_SCRIPT } from "@/lib/early-input";
import { THEME_SCRIPT } from "@/lib/theme";
import { TIME_FORMAT_SCRIPT } from "@/lib/time-format";
import { ShootingStar } from "./shooting-star";
import { StarField } from "./star-field";
import "./globals.css";

// Fonts are downloaded at build time and served from this site (no calls to Google at runtime).
// Fraunces for headings (weight 400 with the optical-size axis; italic for the one emphasised hero
// phrase) and Figtree for everything else (design spec §1.3). next/font only keeps the opsz axis when the
// weight axis is variable too, so the variable file is used; the site only sets weight 400.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal"],
  axes: ["opsz"],
  display: "swap",
});
// The italic is only used for the one emphasised hero phrase: its own family, not preloaded.
const frauncesItalic = Fraunces({
  variable: "--font-fraunces-italic",
  subsets: ["latin"],
  style: ["italic"],
  axes: ["opsz"],
  display: "swap",
  preload: false,
});

// Figtree for everything else (since 0.6.3.4, D-213; replaced Inter): only the weights the site uses.
const body = Figtree({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

// One serif font per Indian script, used for the native-language words under the wordmark.
// (next/font needs the options written out in full for each font.)
const devanagari = Noto_Serif_Devanagari({ variable: "--font-hi", subsets: ["devanagari"], weight: ["400"], display: "swap", preload: false });
const bengali = Noto_Serif_Bengali({ variable: "--font-bn", subsets: ["bengali"], weight: ["400"], display: "swap", preload: false });
const telugu = Noto_Serif_Telugu({ variable: "--font-te", subsets: ["telugu"], weight: ["400"], display: "swap", preload: false });
const tamil = Noto_Serif_Tamil({ variable: "--font-ta", subsets: ["tamil"], weight: ["400"], display: "swap", preload: false });
const kannada = Noto_Serif_Kannada({ variable: "--font-kn", subsets: ["kannada"], weight: ["400"], display: "swap", preload: false });
const malayalam = Noto_Serif_Malayalam({ variable: "--font-ml", subsets: ["malayalam"], weight: ["400"], display: "swap", preload: false });

const messages = getMessages();
const { title, description } = messages.meta;

export const metadata: Metadata = {
  // Relative addresses in metadata (canonical, Open Graph) are made full on the official address (D-275).
  metadataBase: new URL(SITE_URL),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: "Jathag",
    type: "website",
  },
  // Open to search engines since 0.8.5.B (D-275); each page states its own canonical address, and the
  // personal pages (/chart, /profiles, /settings) say noindex themselves.
};

// No themeColor here: the address-bar colour follows Jathag's own theme, not the device (D-183), so
// THEME_SCRIPT makes the theme-color metas before the page paints and the theme store updates them.
export const viewport: Viewport = {};

const fontVars = [fraunces, frauncesItalic, body, devanagari, bengali, telugu, tamil, kannada, malayalam]
  .map((f) => f.variable)
  .join(" ");

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVars} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Runs before the page paints so a chosen theme never flashes the wrong colours, in the page or
            the address bar (lib/theme.ts).
            The choice is kept only in this browser (localStorage), never sent anywhere.
            The Time format the same way (0.9.7a2.2, D-305 item 3): marks <html data-time-format="24">, so
            no time shows in 12-hour first (lib/time-format.ts).
            Then what is picked before the page's code starts is kept (1.0.1.d, D-316; lib/early-input.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + TIME_FORMAT_SCRIPT + EARLY_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {/* Random background stars, made in the browser after loading (D-117 item 4) */}
        <StarField />
        {/* A rare, faint shooting star just above those stars, behind everything else (D-164 item 8) */}
        <ShootingStar />
        {/* The app shell on every page (design spec §4) */}
        <SiteHeader t={{ header: messages.header, menu: messages.menu, footer: messages.footer }} />
        {children}
        <SiteFooter t={messages.footer} commit={process.env.VERCEL_GIT_COMMIT_SHA} />
        {/* Page views only, addresses cleaned before sending (D-289, lib/analytics-url.ts) */}
        <SiteAnalytics />
      </body>
    </html>
  );
}
