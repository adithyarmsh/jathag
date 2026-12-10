// The sitemap (D-275): the public pages on https://www.jathag.com. The personal pages (/chart, /profiles,
// /settings) are noindex and the About addresses (/faq, /privacy …) point to /about, so neither is listed.
import type { MetadataRoute } from "next";
import { SITE_URL, SITEMAP_PATHS } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}
