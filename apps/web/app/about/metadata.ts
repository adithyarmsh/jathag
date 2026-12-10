import type { Metadata } from "next";
import type { AboutStart } from "@/lib/about";
import { getMessages } from "@/lib/i18n";
import { SHARE_IMAGE } from "@/lib/site";

/** Each About address's own <title> and description (step 0.9.5, spec §14, O-009). All six are the same
 *  page (scrolled), so their canonical address is /about (D-275). */
export function aboutMetadata(key: AboutStart): Metadata {
  const p = getMessages().pages[key];
  return { title: p.title, description: p.description, alternates: { canonical: "/about" }, openGraph: { title: p.title, description: p.description, url: "/about", images: [SHARE_IMAGE] } };
}
