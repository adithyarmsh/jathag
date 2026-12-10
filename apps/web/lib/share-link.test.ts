// Chart links that carry the chart (step 0.8.7a, FR-DL-09): encode → decode gives back the same chart
// request for every reference birth and the sample, with and without the name; nothing but the fragment
// carries a birth detail; broken or tampered links read as null (the broken-link page, no API call).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { requestFromBirth, SAMPLE_BIRTH } from "./chart-page";
import type { Messages } from "./i18n";
import { sameBirth, type BirthInputs } from "./profiles";
import {
  decodeShareHash,
  emailHref,
  encodeShareCode,
  isShareHash,
  sampleShareLink,
  shareLink,
  shareSite,
  shareMessage,
  whatsAppHref,
} from "./share-link";

const t = en as unknown as Messages;
const s = t.chartPage.share;

interface Birth { id: string; date: string; time: string; utc_offset: number; iana: string | null; clock?: string; place: string; lat: number; lng: number }
const BIRTHS: Birth[] = JSON.parse(readFileSync(join(__dirname, "../../../tests/reference/births.json"), "utf8")).births;

function time(b: Birth): BirthInputs["time"] {
  const [h, m, sec] = b.time.split(":").map(Number);
  return { hour: String(h! % 12 === 0 ? 12 : h! % 12), minute: String(m), period: h! < 12 ? "am" : "pm", second: sec === undefined ? null : String(sec) };
}

/** Each reference birth three ways: typed coordinates, an old profile's typed offset, a searched place. */
function variants(b: Birth, i: number): BirthInputs[] {
  const typed: BirthInputs = { date: b.date, time: time(b), where: { kind: "manual", manual: { lat: String(b.lat), lng: String(b.lng), ...(i % 2 ? { near: null } : { near: `Near ${b.place}` }) } } };
  const old: BirthInputs = { date: b.date, time: time(b), where: { kind: "manual", manual: { lat: String(b.lat), lng: String(b.lng), utcOffsetSeconds: Math.round(b.utc_offset * 3600) } } };
  const place: BirthInputs = {
    date: b.date,
    time: time(b),
    where: { kind: "place", place: { label: b.place, geonameId: 100000 + i, lat: b.lat, lng: b.lng, timeZone: b.iana ?? "Asia/Kolkata", countryCode: "IN", admin1Code: String(i), admin2Code: i % 3 ? "" : "603" } },
    ...(b.clock ? { clock: b.clock as BirthInputs["clock"] } : {}),
    ...(i % 4 === 1 ? { repeatedTime: "earlier" as const } : i % 4 === 2 ? { repeatedTime: "later" as const } : {}),
  };
  return [typed, old, place];
}

const NAMES = ["", "Meera", "D'Souza", "மீனாட்சி", "मीरा", "ಅನಿತಾ", "শ্রেয়া", "Anu 🌟", "x".repeat(80)];

function roundTrip(birth: BirthInputs, name: string) {
  const link = shareLink(birth, name)!;
  expect(link).not.toBeNull();
  const url = new URL(link);
  // Nothing but the fragment: the path is /chart and there is no query.
  expect(url.origin + url.pathname).toBe("https://www.jathag.com/chart");
  expect(url.search).toBe("");
  expect(url.hash.startsWith("#v1.")).toBe(true);
  const back = decodeShareHash(url.hash)!;
  expect(back).not.toBeNull();
  expect(back.name).toBe(name.trim());
  expect(requestFromBirth(back.birth, t)).toEqual(requestFromBirth(birth, t));
  expect(requestFromBirth(back.birth, t)).not.toBeNull();
  expect(sameBirth(back.birth, birth)).toBe(true);
  // A second round gives the very same link (stable).
  expect(shareLink(back.birth, back.name)).toBe(link);
  return link;
}

describe("share link round trip", () => {
  it.each(BIRTHS.map((b, i) => [b.id, i] as const))("%s: three kinds of place, with and without names", (_id, i) => {
    const b = BIRTHS[i]!;
    for (const birth of variants(b, i)) for (const name of NAMES) roundTrip(birth, name);
  });

  it("the sample birth round-trips, and the sample's own link has no birth detail", () => {
    roundTrip(SAMPLE_BIRTH, "");
    roundTrip(SAMPLE_BIRTH, "Sample");
    expect(sampleShareLink()).toBe("https://www.jathag.com/chart?sample");
  });

  it("DMS-typed coordinates and seconds survive as the request sends them", () => {
    const birth: BirthInputs = {
      date: "2001-02-03",
      time: { hour: "12", minute: "5", period: "am", second: "7" },
      where: { kind: "manual", manual: { lat: "-33.868889", lng: "151.209167", format: "dms", dms: { lat: { d: "33", m: "52", s: "8", h: "S" }, lng: { d: "151", m: "12", s: "33", h: "E" } } } },
      repeatedTime: "later",
    };
    roundTrip(birth, "Ana");
  });

  it("the name is left out when not given (Include name off)", () => {
    const code = encodeShareCode(SAMPLE_BIRTH, null)!;
    expect(decodeShareHash(`#v1.${code}`)!.name).toBe("");
    expect(atob(code.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain('"n"');
  });

  it("a typical link is short (reported)", () => {
    const link = shareLink(SAMPLE_BIRTH, "Meera")!;
    const typed = shareLink(variants(BIRTHS[0]!, 0)[0]!, "")!;
    console.log(`Typical chart link: ${link.length} characters (searched place, name) · ${typed.length} (typed coordinates, no name)\n${link}`);
    expect(link.length).toBeLessThan(300);
  });
});

describe("which site a link points at", () => {
  it("on the live site (www.jathag.com or jathag.com): always https://www.jathag.com", () => {
    for (const o of ["https://www.jathag.com", "https://jathag.com", "http://jathag.com"]) expect(shareSite(o)).toBe("https://www.jathag.com");
    expect(shareSite(null)).toBe("https://www.jathag.com"); // drawn on the server
    expect(shareLink(SAMPLE_BIRTH, "", shareSite("https://jathag.com"))!.startsWith("https://www.jathag.com/chart#v1.")).toBe(true);
    expect(sampleShareLink(shareSite("https://jathag.com"))).toBe("https://www.jathag.com/chart?sample");
  });
  it("anywhere else (a Vercel preview, localhost): the page's own origin, for chart links and the sample", () => {
    const preview = "https://jathag-git-0-8-7a-share-adithyarmsh.vercel.app";
    expect(shareSite(preview)).toBe(preview);
    expect(shareSite("http://localhost:3001")).toBe("http://localhost:3001");
    expect(shareSite("https://jathag.vercel.app")).toBe("https://jathag.vercel.app");
    const link = shareLink(SAMPLE_BIRTH, "Meera", shareSite(preview))!;
    expect(link.startsWith(`${preview}/chart#v1.`)).toBe(true);
    expect(decodeShareHash(new URL(link).hash)!.name).toBe("Meera");
    expect(sampleShareLink(shareSite("http://localhost:3001"))).toBe("http://localhost:3001/chart?sample");
  });
});

describe("broken and tampered links", () => {
  const good = `#v1.${encodeShareCode(SAMPLE_BIRTH, "Meera")!}`;
  const json = (o: unknown) => `#v1.${btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
  const base = { d: "1992-08-14", t: "06:45", p: ["Chennai, Tamil Nadu, India", 1264527, 13.08784, 80.27847, "Asia/Kolkata", "IN", "25", "603"] };

  it("the good one reads", () => {
    expect(decodeShareHash(good)).not.toBeNull();
    expect(decodeShareHash(json(base))).not.toBeNull();
  });

  it.each([
    ["cut short", good.slice(0, good.length - 7)],
    ["cut to the prefix", "#v1."],
    ["wrong version", good.replace("#v1.", "#v2.")],
    ["no version", good.replace("#v1.", "#")],
    ["not base64", "#v1.!!!***"],
    ["not JSON", `#v1.${btoa("hello").replace(/=+$/, "")}`],
    ["an array", json([1, 2])],
    ["31 February", json({ ...base, d: "1992-02-31" })],
    ["before 1800", json({ ...base, d: "1799-12-31" })],
    ["not a date", json({ ...base, d: "yesterday" })],
    ["25 o'clock", json({ ...base, t: "25:00" })],
    ["61 minutes", json({ ...base, t: "06:61" })],
    ["no place", json({ d: base.d, t: base.t })],
    ["both place and coordinates", json({ ...base, m: [1, 2] })],
    ["latitude 91", json({ d: base.d, t: base.t, m: [91, 80] })],
    ["longitude text", json({ d: base.d, t: base.t, m: [13, "80"] })],
    ["unknown clock", json({ ...base, c: "mars" })],
    ["clock with coordinates", json({ d: base.d, t: base.t, m: [13, 80], c: "ist" })],
    ["unknown key", json({ ...base, x: 1 })],
    ["empty name", json({ ...base, n: "  " })],
    ["name too long", json({ ...base, n: "x".repeat(81) })],
    ["name with a line break", json({ ...base, n: "a\nb" })],
    ["bad time zone", json({ ...base, p: [...base.p.slice(0, 4), "<script>", ...base.p.slice(5)] })],
    ["place short of a field", json({ ...base, p: base.p.slice(0, 7) })],
    ["negative geoname id", json({ ...base, p: [base.p[0], -1, ...base.p.slice(2)] })],
    ["offset with a place", json({ ...base, o: 19800 })],
    ["huge offset", json({ d: base.d, t: base.t, m: [13, 80], o: 99999 })],
    ["bad repeated-time answer", json({ ...base, r: "x" })],
    ["too long", `#v1.${"A".repeat(2001)}`],
  ])("%s → unreadable", (_why, hash) => {
    expect(decodeShareHash(hash)).toBeNull();
  });

  it("isShareHash tells a chart link from a section address", () => {
    expect(isShareHash(good)).toBe(true);
    expect(isShareHash("#v2.abc")).toBe(true);
    expect(isShareHash("#transits")).toBe(false);
    expect(isShareHash("")).toBe(false);
  });
});

describe("the messages that carry the link", () => {
  const link = "https://www.jathag.com/chart#v1.eyJkIjoiMTk5Mi0wOC0xNCJ9";
  it("uses the §13.6 words", () => {
    expect(s.message).toBe("A birth chart on Jathag:");
    expect(s.emailSubject).toBe("A birth chart on Jathag");
    expect(s.emailBody).toBe("Open it here:");
    expect(shareMessage(link, s)).toBe(`A birth chart on Jathag: ${link}`);
  });
  it("WhatsApp: wa.me with the whole message encoded", () => {
    const href = whatsAppHref(link, s);
    expect(href).toBe(`https://wa.me/?text=A%20birth%20chart%20on%20Jathag%3A%20https%3A%2F%2Fwww.jathag.com%2Fchart%23v1.eyJkIjoiMTk5Mi0wOC0xNCJ9`);
    expect(new URL(href).searchParams.get("text")).toBe(`A birth chart on Jathag: ${link}`);
  });
  it("Email: subject and body encoded, no address", () => {
    const href = emailHref(link, s);
    expect(href).toBe(`mailto:?subject=A%20birth%20chart%20on%20Jathag&body=Open%20it%20here%3A%20https%3A%2F%2Fwww.jathag.com%2Fchart%23v1.eyJkIjoiMTk5Mi0wOC0xNCJ9`);
  });
});
