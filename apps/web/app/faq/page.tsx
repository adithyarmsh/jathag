import { aboutMetadata } from "../about/metadata";
import { AboutPage } from "../about/about-page";

// /faq: the About page (step 0.9.5, D-222, design spec §14), opened at the FAQ. Its own title and description (SEO groundwork, O-009); the site stays noindex.
export const metadata = aboutMetadata("faq");

export default function Page() {
  return <AboutPage start="faq" />;
}
