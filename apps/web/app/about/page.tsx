import { aboutMetadata } from "../about/metadata";
import { AboutPage } from "../about/about-page";
import { privacyNoticeShown } from "../privacy-notice-shown";

// /about: the About page (step 0.9.5, D-222, design spec §14). Its own title and description (SEO groundwork, O-009); its canonical address is /about (D-275).
export const metadata = aboutMetadata("about");

export default async function Page() {
  return <AboutPage start="about" privacyNotice={await privacyNoticeShown()} />;
}
