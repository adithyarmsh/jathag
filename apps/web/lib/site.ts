// The site's official address (D-273, D-275): links, the canonical address of each page and the sitemap
// use https://www.jathag.com; text names the site "jathag.com". next.config.ts holds the same address
// for the jathag.vercel.app forwarding (lib/open-up.test.ts checks they agree).
export const SITE_URL = "https://www.jathag.com";

/** The public pages search engines may list (app/sitemap.ts). /faq, /privacy, /terms, /disclaimer and
 *  /sources are the About page scrolled, so their canonical address is /about and they are not listed. */
export const SITEMAP_PATHS = ["/", "/about"] as const;

/** The personal pages: they show the visitor's own chart, saved charts or settings, nothing to list. */
export const NOINDEX = { index: false, follow: true } as const;
