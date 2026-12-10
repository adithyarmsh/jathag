import { aboutMetadata } from "../about/metadata";
import { AboutPage } from "../about/about-page";

// /disclaimer: the About page (step 0.9.5, D-222, design spec §14), scrolled to its part with the full text open. Its own title and description (SEO groundwork, O-009); its canonical address is /about (D-275).
export const metadata = aboutMetadata("disclaimer");

export default function Page() {
  return <AboutPage start="disclaimer" />;
}
