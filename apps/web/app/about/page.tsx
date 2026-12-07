import { aboutMetadata } from "../about/metadata";
import { AboutPage } from "../about/about-page";

// /about: the About page (step 0.9.5, D-222, design spec §14). Its own title and description (SEO groundwork, O-009); the site stays noindex.
export const metadata = aboutMetadata("about");

export default function Page() {
  return <AboutPage start="about" />;
}
