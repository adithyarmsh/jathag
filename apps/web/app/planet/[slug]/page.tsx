// The planet pages /planet/<slug> (step 0.5.3, design spec §8, D-151): ten pages, the Lagna and the nine
// grahas. The birth lives only in this browser (a saved profile, by id) or is the made-up sample, so the
// page is filled in there (app/planet-page.tsx); the server sends the frame with a title that carries
// neither the name nor a birth detail. Any other slug is the 404 page. Still noindex, like the whole site.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMessages } from "@/lib/i18n";
import { codeOfSlug, PLANET_SLUGS, planetTitle } from "@/lib/planet-page";
import { PlanetPage } from "../../planet-page";

// The ten pages are prerendered from generateStaticParams; any other slug renders the 404 page with a
// real 404 status, so the route waits for its slug instead of streaming a placeholder first.
export const instant = false;

export function generateStaticParams() {
  return PLANET_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = getMessages();
  const code = codeOfSlug((await params).slug);
  if (!code) return {};
  const title = planetTitle(code, false, t);
  return { title, description: t.planetPage.description, openGraph: { title, description: t.planetPage.description } };
}

export default async function Planet({ params }: { params: Promise<{ slug: string }> }) {
  const code = codeOfSlug((await params).slug);
  if (!code) notFound();
  return <PlanetPage t={getMessages()} code={code} />;
}
