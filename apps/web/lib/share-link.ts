// Chart links that carry the chart (step 0.8.7a, D-283, D-284, FR-DL-09, design spec §13.6):
//
//   https://www.jathag.com/chart#v1.<code>
//
// Everything needed to calculate exactly this chart again sits after the "#", the part of an address a
// browser never sends to a server: nothing is stored anywhere, and nothing but the fragment carries a
// birth detail (no path, no query). The sample shares `https://www.jathag.com/chart?sample` instead.
//
// <code> = base64url (no padding) of the UTF-8 JSON object below. Short keys keep the link short; the
// "v1." prefix lets a later format ("v2.") live beside this one, so links already sent keep working.
//
//   d  "YYYY-MM-DD"                       the birth date
//   t  "HH:MM" or "HH:MM:SS"              the time on the 24-hour clock, as the chart request sends it
//   p  [label, geonameId, lat, lng, timeZone, countryCode, admin1Code, admin2Code]   a searched place
//   m  [lat, lng]                         or typed coordinates (decimal degrees, as sent)
//   o  seconds                            typed coordinates only: an old profile's stored UTC offset
//   nr "label" | null                     typed coordinates only: the nearest place (D-144), when known
//   c  clock id                           searched place only: the "Which clock?" choice when not default
//   r  "e" | "l"                          the answer to "the time happened twice"
//   n  "name"                             only when "Include name" is ticked
//   y  "360" | "365.2422"                 the dasha year, only when it is not the default (step 0.8.2,
//                                         D-295); "365.25" is never written, so every link made before
//                                         0.8.2 (no "y") opens and calculates with 365.25 days, as before
//
// The other calculation settings (Lahiri, Mean node, Whole sign) are fixed and never in a link; a later
// choice (True node, other ayanamsas, v1.2) will be a new optional key written only when not the
// default, or a "v2." format. Decoding is strict: any unknown key, wrong type or out-of-range value
// (also "y": "365.25" or any other year) makes the whole link unreadable (the page then shows "This link
// doesn't work" and never calls the API). A received chart is calculated with the link's dasha year
// without changing the viewer's own setting; once saved it follows the viewer's setting (D-295).
// The chart style (South / North) is never in the link: the viewer's own choice is used (D-284 Q3).
//
// Pure functions; tested in share-link.test.ts.

import { isUsableDate } from "./birth-date";
import { nonDefaultDashaYear, type DashaYear } from "./calc-settings";
import { decimalText, dmsToDecimal, parseCoordinate } from "./coordinates";
import type { ClockId } from "./clock-rule";
import type { BirthInputs, SavedManual } from "./profiles";
import { to24h, withSeconds } from "./time-12h";
import { SITE_URL } from "./site";

export const SHARE_PREFIX = "v1.";
/** The longest code read (a real one is about 250 characters; this stops silly input early). */
export const MAX_CODE_LENGTH = 2000;
/** The name field's own limit (birth-form.tsx maxLength). */
export const MAX_NAME_LENGTH = 80;
const MAX_LABEL_LENGTH = 300;

const CLOCKS: ReadonlySet<string> = new Set(["ist", "war", "bombay", "calcutta", "lmt"]);

/** What a link carries: the birth (the form inputs a profile keeps) and the name, "" when left out. */
export interface SharedChart {
  birth: BirthInputs;
  name: string;
  /** The sender's dasha year, only when the link carries one (never the default); absent = 365.25. */
  dashaYear?: Exclude<DashaYear, "365.25">;
}

// ---------------------------------------------------------------- base64url of UTF-8 text

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(code) || code.length % 4 === 1) return null;
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (code.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- encode

/** The time as the request sends it ("06:45" / "06:45:30"). */
function time24(birth: BirthInputs): string | null {
  const t = birth.time;
  const base = to24h(t.hour, t.minute, t.period);
  return base ? withSeconds(base, t.second) : null;
}

/**
 * The site a share link points at: on the live site (www.jathag.com or jathag.com) always
 * https://www.jathag.com; anywhere else (a Vercel preview, localhost) the page's own origin, so a link
 * made there opens there. No origin (drawn on the server) → https://www.jathag.com.
 */
export function shareSite(origin?: string | null): string {
  if (!origin) return SITE_URL;
  try {
    const u = new URL(origin);
    if (u.hostname === "www.jathag.com" || u.hostname === "jathag.com") return SITE_URL;
    return u.origin;
  } catch {
    return SITE_URL;
  }
}

/** The page's own share site (browser only; https://www.jathag.com on the server). */
export function pageShareSite(): string {
  return shareSite(typeof window === "undefined" ? null : window.location?.origin);
}

/** The fragment's code (without "v1.") for a birth and, when given, a name and the chart's dasha year
 *  (written only when not the default). Null for an unusable birth. */
export function encodeShareCode(birth: BirthInputs, name?: string | null, dashaYear?: string | null): string | null {
  const t = time24(birth);
  if (!t) return null;
  const data: Record<string, unknown> = { d: birth.date, t };
  if (birth.where.kind === "place") {
    const p = birth.where.place;
    data.p = [p.label, p.geonameId, p.lat, p.lng, p.timeZone, p.countryCode, p.admin1Code, p.admin2Code];
    if (birth.clock) data.c = birth.clock;
  } else {
    const m = birth.where.manual;
    // The numbers the chart request sends: from the DMS boxes when typed in DMS (lib/form-values.ts).
    const fromDms = m.format === "dms" && m.dms ? [dmsToDecimal(m.dms.lat, "lat"), dmsToDecimal(m.dms.lng, "lng")] : null;
    const lat = fromDms ? ("value" in fromDms[0]! ? fromDms[0].value : null) : parseCoordinate(m.lat, "lat");
    const lng = fromDms ? ("value" in fromDms[1]! ? fromDms[1].value : null) : parseCoordinate(m.lng, "lng");
    if (lat === null || lng === null) return null;
    data.m = [lat, lng];
    if (m.utcOffsetSeconds !== undefined) data.o = m.utcOffsetSeconds;
    if (m.near !== undefined) data.nr = m.near;
  }
  if (birth.repeatedTime) data.r = birth.repeatedTime === "earlier" ? "e" : "l";
  const n = name?.trim();
  if (n) data.n = n;
  const y = nonDefaultDashaYear(dashaYear);
  if (y) data.y = y;
  return toBase64Url(JSON.stringify(data));
}

/** The whole link, e.g. "https://www.jathag.com/chart#v1.eyJkIjoi…". Null for an unusable birth. */
export function shareLink(birth: BirthInputs, name?: string | null, site: string = SITE_URL, dashaYear?: string | null): string | null {
  const code = encodeShareCode(birth, name, dashaYear);
  return code ? `${site}/chart#${SHARE_PREFIX}${code}` : null;
}

/** The sample's link (D-284 Q5): no birth detail in it at all. */
export function sampleShareLink(site: string = SITE_URL): string {
  return `${site}/chart?sample`;
}

// ---------------------------------------------------------------- decode

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** No control characters (a name or label is one line of text). */
const plainText = (v: unknown, max: number, min = 0): v is string => typeof v === "string" && v.length >= min && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v);
const KEYS = new Set(["d", "t", "p", "m", "o", "nr", "c", "r", "n", "y"]);

/** True when the address fragment is a chart link of any version ("#v1.…", "#v2.…"). */
export function isShareHash(hash: string): boolean {
  return /^#?v\d+\./.test(hash);
}

/**
 * "#v1.<code>" (or without the "#") → the chart it carries, or null when it cannot be read: cut short,
 * an unknown version, a wrong field, an impossible date or time, coordinates out of range…
 */
export function decodeShareHash(hash: string): SharedChart | null {
  const h = hash.replace(/^#/, "");
  if (!h.startsWith(SHARE_PREFIX)) return null;
  const code = h.slice(SHARE_PREFIX.length);
  if (!code || code.length > MAX_CODE_LENGTH) return null;
  const json = fromBase64Url(code);
  if (json === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObj(data) || Object.keys(data).some((k) => !KEYS.has(k))) return null;

  // Date: a real calendar day from 1800 to 2100, as the form allows.
  if (typeof data.d !== "string" || !isUsableDate(data.d)) return null;
  // Time: "HH:MM" or "HH:MM:SS" on the 24-hour clock.
  const tm = typeof data.t === "string" ? /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(data.t) : null;
  if (!tm) return null;
  const h24 = Number(tm[1]);
  const time: BirthInputs["time"] = {
    hour: String(h24 % 12 === 0 ? 12 : h24 % 12),
    minute: String(Number(tm[2])),
    period: h24 < 12 ? "am" : "pm",
    second: tm[3] === undefined ? null : String(Number(tm[3])),
  };

  let where: BirthInputs["where"];
  if (data.p !== undefined && data.m === undefined) {
    if (data.o !== undefined || data.nr !== undefined) return null;
    const p = data.p;
    if (!Array.isArray(p) || p.length !== 8) return null;
    const [label, geonameId, lat, lng, timeZone, countryCode, admin1Code, admin2Code] = p as unknown[];
    if (!plainText(label, MAX_LABEL_LENGTH, 1)) return null;
    if (!isNum(geonameId) || !Number.isInteger(geonameId) || geonameId <= 0) return null;
    if (!isNum(lat) || Math.abs(lat) > 90 || !isNum(lng) || Math.abs(lng) > 180) return null;
    if (typeof timeZone !== "string" || !/^[A-Za-z][A-Za-z0-9_+\-/]{0,63}$/.test(timeZone)) return null;
    if (typeof countryCode !== "string" || !/^[A-Z]{2}$/.test(countryCode)) return null;
    if (typeof admin1Code !== "string" || !/^[A-Za-z0-9._-]{0,20}$/.test(admin1Code)) return null;
    if (typeof admin2Code !== "string" || !/^[A-Za-z0-9._-]{0,20}$/.test(admin2Code)) return null;
    where = { kind: "place", place: { label, geonameId, lat, lng, timeZone, countryCode, admin1Code, admin2Code } };
  } else if (data.m !== undefined && data.p === undefined) {
    if (data.c !== undefined) return null; // the form never sends a clock with typed coordinates
    const m = data.m;
    if (!Array.isArray(m) || m.length !== 2) return null;
    const [lat, lng] = m as unknown[];
    if (!isNum(lat) || !isNum(lng)) return null;
    const latText = decimalText(lat);
    const lngText = decimalText(lng);
    if (parseCoordinate(latText, "lat") === null || parseCoordinate(lngText, "lng") === null) return null;
    const manual: SavedManual = { lat: latText, lng: lngText };
    if (data.o !== undefined) {
      if (!isNum(data.o) || !Number.isInteger(data.o) || Math.abs(data.o) > 14 * 3600) return null;
      manual.utcOffsetSeconds = data.o;
    }
    if (data.nr !== undefined) {
      if (data.nr !== null && !plainText(data.nr, MAX_LABEL_LENGTH, 1)) return null;
      manual.near = data.nr as string | null;
    }
    where = { kind: "manual", manual };
  } else return null;

  const birth: BirthInputs = { date: data.d, time, where };
  if (data.c !== undefined) {
    if (typeof data.c !== "string" || !CLOCKS.has(data.c)) return null;
    birth.clock = data.c as ClockId;
  }
  if (data.r !== undefined) {
    if (data.r !== "e" && data.r !== "l") return null;
    birth.repeatedTime = data.r === "e" ? "earlier" : "later";
  }
  let name = "";
  if (data.n !== undefined) {
    if (!plainText(data.n, MAX_NAME_LENGTH, 1) || !data.n.trim()) return null;
    name = data.n.trim();
  }
  if (data.y !== undefined) {
    // Only the two values that are not the default; "365.25" is never written, so it is not read either.
    const y = typeof data.y === "string" ? nonDefaultDashaYear(data.y) : null;
    if (!y || y !== data.y) return null;
    return { birth, name, dashaYear: y };
  }
  return { birth, name };
}

// ---------------------------------------------------------------- the messages that carry the link

/** The texts of §13.6 (en.json chartPage.share). */
export interface ShareTexts {
  message: string;
  emailSubject: string;
  emailBody: string;
}

/** "A birth chart on Jathag: <link>" (the share sheet's and WhatsApp's text). */
export function shareMessage(link: string, t: ShareTexts): string {
  return `${t.message} ${link}`;
}

/** WhatsApp's own "send a message" address with the text filled in (opens in a new tab). */
export function whatsAppHref(link: string, t: ShareTexts): string {
  return `https://wa.me/?text=${encodeURIComponent(shareMessage(link, t))}`;
}

/** The e-mail program with subject and body filled in (no address). */
export function emailHref(link: string, t: ShareTexts): string {
  return `mailto:?subject=${encodeURIComponent(t.emailSubject)}&body=${encodeURIComponent(`${t.emailBody} ${link}`)}`;
}
