// The chart page /chart (step 0.5.1, D-138): which birth it shows, the request it sends, and the words
// of its details bar and title. Pure functions, tested in chart-page.test.ts.
//
// The address only ever carries the profile's random id ("/chart?profile=<id>") or "sample" (the
// made-up reference birth R01), never a birth detail in its path or query (D-138). "&edit" opens the edit
// panel once (Edit on /profiles); the page takes it out of the address again. A shared chart link
// (step 0.8.7a, D-284) carries the chart in the fragment only ("/chart#v1.<code>", lib/share-link.ts),
// which the browser never sends to a server.

import type { ChartResponse } from "@jathag/api";
import { DEFAULT_DASHA_YEAR, type DashaYear } from "./calc-settings";
import { fill, formatUtcOffset } from "./chart-format";
import type { ChartRequestBody } from "./chart-request";
import { clockChoiceView } from "./clock-choice";
import { formatCoordinateShort, parseCoordinate } from "./coordinates";
import { formDate, formFromBirth, requestFromForm } from "./form-values";
import type { Messages } from "./i18n";
import type { BirthInputs, Profile } from "./profiles";
import { decodeShareHash, isShareHash, type SharedChart } from "./share-link";
import { to24h, withSeconds } from "./time-12h";
import { formatTime, type TimeFormat } from "./time-format";

/** A profile id is made by crypto.randomUUID (or the fallback): letters, digits and dashes only. */
const ID = /^[A-Za-z0-9-]{1,64}$/;

export type ChartSource =
  | { kind: "sample" }
  | { kind: "profile"; id: string; edit: boolean }
  /** A received chart link (0.8.7a): `code` is the whole fragment without "#", `chart` what it carries. */
  | { kind: "shared"; code: string; chart: SharedChart }
  /** A chart link that cannot be read: the page shows "This link doesn't work" and asks nothing. */
  | { kind: "broken" };

/** What "/chart?…" (and its "#v1.…" fragment) asks for; null = nothing usable (the page then goes home). */
export function chartSourceFromUrl(search: string, hash = ""): ChartSource | null {
  const q = new URLSearchParams(search);
  if (q.has("sample")) return { kind: "sample" };
  const id = q.get("profile");
  if (id && ID.test(id)) return { kind: "profile", id, edit: q.has("edit") };
  // Other query words (e.g. "?fbclid=…" added by an app the link went through) are ignored.
  if (isShareHash(hash)) {
    const chart = decodeShareHash(hash);
    return chart ? { kind: "shared", code: hash.replace(/^#/, ""), chart } : { kind: "broken" };
  }
  return null;
}

export const SAMPLE_HREF = "/chart?sample";

/** The chart page of one profile (only its id); `edit` opens the edit panel. */
export function chartHref(id: string, edit = false): string {
  return `/chart?profile=${encodeURIComponent(id)}${edit ? "&edit" : ""}`;
}

/**
 * The sample chart (D-138 Q7): the made-up reference birth R01, Chennai, 14 Aug 1992, 6:45 AM, as the
 * place search returns Chennai. Never saved as a profile.
 */
export const SAMPLE_BIRTH: BirthInputs = {
  date: "1992-08-14",
  time: { hour: "6", minute: "45", period: "am", second: null },
  where: {
    kind: "place",
    place: {
      label: "Chennai, Tamil Nadu, India",
      geonameId: 1264527,
      lat: 13.08784,
      lng: 80.27847,
      timeZone: "Asia/Kolkata",
      countryCode: "IN",
      admin1Code: "25",
      admin2Code: "603",
    },
  },
};

/** What the home form leaves in memory for /chart (components/chart-handoff.ts). */
export interface HandoffLike {
  id: string;
  name: string;
  birth: BirthInputs;
  result: ChartResponse | null;
}

export interface PickedBirth {
  /** The profile id (null for the sample). */
  id: string | null;
  name: string;
  birth: BirthInputs;
  /** A result the form already has (no request needed), or null. */
  result: ChartResponse | null;
  /** Read from the saved profiles (then it moves to the top of "Your charts"); never for the sample. */
  fromStorage: boolean;
}

/**
 * Which birth /chart shows (D-138): the sample; else the form's in-memory hand-off for that id (works when
 * storage is blocked); else the saved profile; else nothing (the page goes home). Nothing here writes.
 */
export function pickBirth(
  source: ChartSource | null,
  find: { handoff: (id: string) => HandoffLike | null; profile: (id: string) => Profile | null },
): PickedBirth | null {
  if (!source || source.kind === "broken") return null;
  if (source.kind === "shared") return { id: null, name: source.chart.name, birth: source.chart.birth, result: null, fromStorage: false };
  if (source.kind === "sample") return { id: null, name: "", birth: SAMPLE_BIRTH, result: null, fromStorage: false };
  const h = find.handoff(source.id);
  if (h) return { id: h.id, name: h.name, birth: h.birth, result: h.result, fromStorage: false };
  const p = find.profile(source.id);
  return p ? { id: p.id, name: p.name, birth: p.birth, result: null, fromStorage: true } : null;
}

/**
 * The POST /api/chart body for a saved birth: exactly what the form sends for the same inputs (the form
 * and this go through the same requestFromForm, with the same "Which clock?" view).
 */
export function requestFromBirth(birth: BirthInputs, t: Pick<Messages, "form" | "clockNote">, dashaYear?: DashaYear): ChartRequestBody | null {
  const { values, repeatedTime } = formFromBirth(birth, "");
  const view = values.manualOn ? null : clockChoiceView(values.place, formDate(values), t.form.advanced.clock, t.clockNote);
  const body = requestFromForm(values, view, repeatedTime, dashaYear);
  // A profile saved before 0.5.2.1 keeps sending its typed UTC offset, so its chart does not change,
  // until it is edited (the form drops it; D-146 item 3). Same bytes as before 0.5.2.1.
  if (body?.manual && birth.where.kind === "manual" && birth.where.manual.utcOffsetSeconds !== undefined) {
    body.manual = { ...body.manual, utcOffsetSeconds: birth.where.manual.utcOffsetSeconds };
  }
  return body;
}

/**
 * The dasha year a chart is calculated with (step 0.8.2, D-295): a received link's own value (365.25
 * when the link carries none), else this browser's setting.
 */
export function wantedDashaYear(source: ChartSource | null, own: DashaYear): DashaYear {
  if (source?.kind === "shared") return source.chart.dashaYear ?? DEFAULT_DASHA_YEAR;
  return own;
}

/** A result kept in memory (the form's hand-off, the tab's memory) is used only when it was calculated
 *  with the dasha year wanted now; otherwise the chart is calculated again. */
export function resultFits(result: ChartResponse | null, dashaYear: DashaYear): ChartResponse | null {
  return result && result.settings.dashaYear === dashaYear ? result : null;
}

/** "HH:MM" / "HH:MM:SS" on the 24-hour clock, as sent. */
export function birthTime24(birth: BirthInputs): string {
  const tm = birth.time;
  return withSeconds(to24h(tm.hour, tm.minute, tm.period) ?? "00:00", tm.second);
}

/** The place as shown: the label of the searched place, or the typed coordinates ("13° 05′ N · 80° 17′ E"). */
export function birthPlaceLabel(birth: BirthInputs, t: Pick<Messages, "chart">): string {
  if (birth.where.kind === "place") return birth.where.place.label;
  const lat = parseCoordinate(birth.where.manual.lat, "lat");
  const lng = parseCoordinate(birth.where.manual.lng, "lng");
  if (lat === null || lng === null) return `${birth.where.manual.lat}, ${birth.where.manual.lng}`;
  return fill(t.chart.manualPlace, { lat: formatCoordinateShort(lat, "lat"), lng: formatCoordinateShort(lng, "lng") });
}

/**
 * Which kind of name the page shows: a person's, "Your chart" (the default "My chart"), the sample, or a
 * received chart sent without a name ("Shared chart", 0.8.7a).
 */
export type ChartOwner = { kind: "sample" } | { kind: "own" } | { kind: "shared" } | { kind: "named"; name: string };

export function chartOwner(source: ChartSource, name: string, defaultName: string): ChartOwner {
  if (source.kind === "sample") return { kind: "sample" };
  const n = name.trim();
  // A received chart shows the name exactly as sent (even "My chart"); none → "Shared chart".
  if (source.kind === "shared") return n ? { kind: "named", name: n } : { kind: "shared" };
  return !n || n === defaultName ? { kind: "own" } : { kind: "named", name: n };
}

/**
 * Whether an address path is the chart page's (0.9.7a, D-298): the chart page keeps its own tab title
 * only while this holds, so a page reached from it shows its own title.
 */
export function onChartAddress(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === "/chart";
}

/** The page title: "Meera's chart · Jathag", "Your chart · Jathag" or "Sample chart · Jathag" (no birth detail). */
export function chartTitle(owner: ChartOwner, t: Messages["chartPage"]): string {
  if (owner.kind === "sample") return t.titleSample;
  if (owner.kind === "own") return t.titleOwn;
  if (owner.kind === "shared") return t.share.titleUntitled;
  return fill(t.titleNamed, { name: owner.name });
}

/** The chart's own name in a download (step 0.8.4.1, spec §13.3): the profile's name, "My chart" when
 *  there is none, "Sample chart" for the sample. */
export function chartOwnerName(owner: ChartOwner, t: Pick<Messages, "chartPage" | "profiles">): string {
  if (owner.kind === "sample") return t.chartPage.details.sampleName;
  if (owner.kind === "own") return t.profiles.defaultName;
  if (owner.kind === "shared") return t.chartPage.share.untitled;
  return owner.name;
}

/** The h1 of the birth chart section and the name in the details bar. */
export function chartHeading(owner: ChartOwner, t: Messages["chartPage"]): { heading: string; barName: string } {
  if (owner.kind === "sample") return { heading: t.chart.headingSample, barName: t.details.sampleName };
  if (owner.kind === "own") return { heading: t.chart.headingOwn, barName: t.chart.headingOwn };
  if (owner.kind === "shared") return { heading: t.share.untitled, barName: t.share.untitled };
  return { heading: fill(t.chart.headingNamed, { name: owner.name }), barName: owner.name };
}

/**
 * The typed coordinates of a birth as numbers (what the chart request sends), or null for a searched
 * place (or unreadable text).
 */
export function typedCoords(birth: BirthInputs): { lat: number; lng: number } | null {
  if (birth.where.kind !== "manual") return null;
  const lat = parseCoordinate(birth.where.manual.lat, "lat");
  const lng = parseCoordinate(birth.where.manual.lng, "lng");
  return lat === null || lng === null ? null : { lat, lng };
}

/**
 * The place shown in the details bar and in the centre of the drawn charts (and ONLY there, D-144 item
 * 1): for typed coordinates with a nearest place, "Near Chennai, Tamil Nadu, India"; otherwise the same
 * as birthPlaceLabel (the searched place's label, or the coordinates).
 */
export function shownPlace(birth: BirthInputs, t: Pick<Messages, "chart">): string {
  if (birth.where.kind === "manual" && birth.where.manual.near) return fill(t.chart.drawing.near, { place: birth.where.manual.near });
  return birthPlaceLabel(birth, t);
}

function shortDate(birth: BirthInputs, t: Pick<Messages, "lists">): string {
  const [y, m, d] = birth.date.split("-").map(Number);
  return `${d} ${t.lists.monthsShort[m! - 1]} ${y}`;
}

/** "14 Aug 1992 · 6:45 AM" (24-hour: "… · 06:45", 0.9.7a2.2) for the chart centre (no repeated-time note: the details bar has it). */
export function chartDateTime(birth: BirthInputs, t: Pick<Messages, "chart" | "form" | "lists">, format: TimeFormat = "12"): string {
  return fill(t.chart.drawing.dateTime, { date: shortDate(birth, t), time: formatTime(birthTime24(birth), format, t.form.time) });
}

/**
 * "14 Aug 1992 · 6:45 AM · Chennai, Tamil Nadu, India" (+ "(the first time)" after a repeated time); in
 * 24-hour (0.9.7a2.2) "14 Aug 1992 · 06:45 · …". Also the chart image's and the PDF cover's line.
 */
export function detailsLine(birth: BirthInputs, t: Pick<Messages, "chart" | "form" | "lists" | "chartPage">, format: TimeFormat = "12"): string {
  let time = formatTime(birthTime24(birth), format, t.form.time);
  if (birth.repeatedTime) {
    time += ` (${birth.repeatedTime === "earlier" ? t.form.repeatedTime.summaryEarlier : t.form.repeatedTime.summaryLater})`;
  }
  return fill(t.chartPage.details.line, { date: shortDate(birth, t), time, place: shownPlace(birth, t) });
}

/** "13° 05′ N, 80° 17′ E" from the chart response (shown on desktop). */
export function coordinatesLine(result: ChartResponse, t: Messages["chartPage"]): string {
  return fill(t.details.coordinates, {
    lat: formatCoordinateShort(result.place.lat, "lat"),
    lng: formatCoordinateShort(result.place.lng, "lng"),
  });
}

/**
 * "UTC+5:30" for typed coordinates: the offset the chart used, worked out by the server from the
 * coordinates (D-146 item 3; or a saved profile's old typed offset). Null for a searched place.
 */
export function typedOffsetLine(result: ChartResponse): string | null {
  return result.place.kind === "manual" ? formatUtcOffset(result.clock.utcOffsetSeconds) : null;
}

/** The first word of the place label ("Chennai"), for the chart's one-liner. */
export function shortPlace(label: string): string {
  return label.split(",")[0]!.trim();
}
