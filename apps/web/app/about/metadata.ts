import type { Metadata } from "next";
import type { AboutStart } from "@/lib/about";
import { getMessages } from "@/lib/i18n";

/** Each About address's own <title> and description (step 0.9.5, spec §14, O-009); robots stay noindex (layout). */
export function aboutMetadata(key: AboutStart): Metadata {
  const p = getMessages().pages[key];
  return { title: p.title, description: p.description, openGraph: { title: p.title, description: p.description } };
}
