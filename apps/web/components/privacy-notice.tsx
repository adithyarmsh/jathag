import Link from "next/link";
import { privacyNoticeParts } from "@/lib/privacy-notice";

/** The 30-day Privacy-update line (D-289 item 5). `linked`: "Privacy policy" links to /privacy (the home
 *  page, like the privacy line above it); on the About page it is plain text (it is the same page). */
export function PrivacyNotice({ linked, className }: { linked: boolean; className?: string }) {
  const { before, link, after } = privacyNoticeParts();
  return (
    <p className={className} data-privacy-notice="">
      {before}
      {linked && link ? (
        <Link href="/privacy" className="privacy-link">
          {link}
        </Link>
      ) : (
        link
      )}
      {after}
    </p>
  );
}
