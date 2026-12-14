// The short notice our Privacy policy §17 promises when the policy changes (step 0.8.7c, D-289 item 5):
// "Privacy policy updated on {date}: we now count visits, without cookies.", under the home page's
// privacy line and at the top of the About page's Privacy part. Shown from the merge until 30 days
// after that change's date (11 December 2026, `about.privacyNoticeDate`), then gone by itself: one end moment derived from that date,
// decided on the server (app/privacy-notice-shown.ts), never stored in the browser, no request.
import en from "../messages/en.json";

/** How many days after the Privacy date the notice stays (D-289 item 5). */
export const PRIVACY_NOTICE_DAYS = 30;

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "11 December 2026" → the start of that day in India (IST), as epoch milliseconds. */
export function istDayStart(date: string): number {
  const m = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(date);
  const month = m ? MONTHS.indexOf(m[2]!) : -1;
  if (!m || month < 0) throw new Error(`not a "D Month YYYY" date: ${date}`);
  return Date.UTC(Number(m[3]), month, Number(m[1])) - IST_OFFSET_MS;
}

/**
 * The Privacy date the notice names: the 0.8.7c change (visits counted), en.json `about.privacyNoticeDate`.
 * Its own date since 0.9.7a2.2: later Privacy edits that send nothing new to us (e.g. §5's list of what is
 * stored on the device) move `about.lastUpdatedDates.privacy` but never restart or reword this notice.
 */
export const PRIVACY_NOTICE_DATE = en.about.privacyNoticeDate;

/** The first moment the notice is gone: the start (IST) of the day after the 30th day after the Privacy
 *  date, i.e. it shows through the whole of that 30th day (11 December 2026 → through 10 January 2027). */
export const PRIVACY_NOTICE_END = istDayStart(PRIVACY_NOTICE_DATE) + (PRIVACY_NOTICE_DAYS + 1) * 24 * 60 * 60 * 1000;

export function privacyNoticeShownAt(now: number, end: number = PRIVACY_NOTICE_END): boolean {
  return now < end;
}

/** The notice's words, split around "Privacy policy" so the home page can make that part a link. */
export function privacyNoticeParts(t: { privacyNotice: string; privacyNoticeLink: string } = en.about, date = PRIVACY_NOTICE_DATE) {
  const text = t.privacyNotice.replaceAll("{date}", date);
  const at = text.indexOf(t.privacyNoticeLink);
  if (at < 0) return { before: text, link: "", after: "" };
  return { before: text.slice(0, at), link: t.privacyNoticeLink, after: text.slice(at + t.privacyNoticeLink.length) };
}
