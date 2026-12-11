"use client";

// The link part of the Share pop-up (step 0.8.7a, D-284, design spec §13.6, FR-DL-08, FR-DL-09): a card with
// a 1 px accent edge, "Link to this chart", the warning line, the "Include name" tick (on; left out when the
// chart has no name or is the sample) and the buttons for this device (lib/share-ability.ts):
// - phones: one filled "Share link" (the device's share sheet with "A birth chart on Jathag:" and the link);
// - otherwise: "Copy link" (filled; "Copied" for 2 s), "WhatsApp" (wa.me, new tab) and "Email" (mailto).
// If the clipboard is blocked, the link shows in a small read-only field, selected, so it can be copied by
// hand. The link is made here, in the browser (lib/share-link.ts); nothing is sent or stored. A share sheet
// closed without choosing is not an error.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { buttonClass } from "@/components/button";
import type { Messages } from "@/lib/i18n";
import type { BirthInputs } from "@/lib/profiles";
import type { ShareMode } from "@/lib/share-ability";
import { isCancelledShare } from "@/lib/share-ability";
import { emailHref, pageShareSite, sampleShareLink, shareLink, whatsAppHref } from "@/lib/share-link";

export const COPIED_MS = 2000;

export function ShareLinkPart({
  birth,
  sample,
  name,
  mode,
  dashaYear,
  t,
}: {
  birth: BirthInputs;
  /** The dasha year this chart was calculated with (its result's); in the link only when not the default. */
  dashaYear: string;
  /** The sample shares "/chart?sample" (D-284 Q5), never its birth. */
  sample: boolean;
  /** The chart's name, or null when it has none (then no tick). */
  name: string | null;
  mode: ShareMode;
  t: Messages;
}) {
  const s = t.chartPage.share;
  const headingId = useId();
  const [withName, setWithName] = useState(true);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const link = useMemo(
    () => {
      // On www.jathag.com / jathag.com the live address; on a preview or localhost the page's own origin.
      const site = pageShareSite();
      return sample ? sampleShareLink(site) : (shareLink(birth, withName && name ? name : null, site, dashaYear) ?? sampleShareLink(site));
    },
    [birth, sample, name, withName, dashaYear],
  );
  useEffect(() => {
    if (manual) fieldRef.current?.select();
  }, [manual, link]);

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(link);
      setManual(false);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      // Blocked: show the link, selected, so it can be copied by hand.
      setManual(true);
      requestAnimationFrame(() => {
        fieldRef.current?.focus();
        fieldRef.current?.select();
      });
    }
  }

  async function shareSheet() {
    try {
      await navigator.share({ text: s.message, url: link });
    } catch (err) {
      if (isCancelledShare(err)) return;
      // The share sheet could not open: fall back to showing the link to copy by hand.
      setManual(true);
    }
  }

  return (
    <section aria-labelledby={headingId} className="download-part share-link-part" data-share-mode={mode}>
      <h3 id={headingId} className="text-[15px] leading-5 font-semibold">
        {s.linkTitle}
      </h3>
      <p className="mt-0.5 text-[13px] leading-[18px] text-muted">{s.linkText}</p>
      {!sample && name && (
        <label className="share-tick">
          <input type="checkbox" checked={withName} onChange={(e) => {
              // A new link: "Copied" belonged to the old one.
              setWithName(e.target.checked);
              setCopied(false);
            }} data-include-name="" />
          <span>
            {s.includeName} <span className="text-muted">({name})</span>
          </span>
        </label>
      )}
      {mode === "phone" ? (
        <div className="share-buttons">
          <button type="button" className={buttonClass("primary", false, "share-main")} onClick={() => void shareSheet()} data-share="link">
            {s.shareLink}
          </button>
        </div>
      ) : (
        <div className="share-buttons">
          <button type="button" className={buttonClass("primary", false, "share-main")} onClick={() => void copy()} data-share="copy" aria-live="polite">
            {copied ? s.copied : s.copyLink}
          </button>
          <a className={buttonClass("quiet")} href={whatsAppHref(link, s)} target="_blank" rel="noopener noreferrer" data-share="whatsapp">
            {s.whatsApp}
          </a>
          <a className={buttonClass("quiet")} href={emailHref(link, s)} data-share="email">
            {s.email}
          </a>
        </div>
      )}
      {manual && (
        <input
          ref={fieldRef}
          className="form-input share-field"
          readOnly
          value={link}
          aria-label={s.linkTitle}
          onFocus={(e) => e.currentTarget.select()}
          data-share="field"
        />
      )}
    </section>
  );
}
