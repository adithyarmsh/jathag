// The web manifest, served at /manifest.webmanifest (step 1.0.1.a, D-314): the name, colours and icon a phone
// uses when someone adds Jathag to the home screen. Next links it from every page.
//
// `display: "browser"`: the icon opens the site in the normal browser. The phone tabs and cards rely on the
// browser's Back (D-312), and an app-style window has no Back button on an iPhone. No service worker, no
// offline mode, no install prompt.
// The icons are made by scripts/logo-images.mjs from lib/logo.ts (never drawn by hand).

import type { MetadataRoute } from "next";
import { getMessages } from "@/lib/i18n";
import { THEME_COLOR } from "@/lib/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jathag",
    short_name: "Jathag",
    description: getMessages().meta.description,
    start_url: "/",
    scope: "/",
    display: "browser",
    // The light theme's `bg` (lib/tokens.test.ts and lib/theme.test.ts keep it equal to the token).
    background_color: THEME_COLOR.light,
    theme_color: THEME_COLOR.light,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
