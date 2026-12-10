// Test helpers for the PDF report (step 0.8.4.2). Not a test file: the PDF tests share it.
// - `serveFonts()`: a stand-in `fetch` that serves only this site's own font files from public/ and records
//   every request (URL, method, body), so the tests can show that nothing else is asked for.
// - The 29 reference births as chart responses (as the image tests do), and their form inputs.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";
import { calculateChartResponse, type ChartResponse } from "@jathag/api";
import { SAMPLE_BIRTH } from "../chart-page";
import type { BirthInputs } from "../profiles";

const WEB = join(import.meta.dirname, "../..");
const REF = join(WEB, "../../tests/reference");

export const ASOF = "2026-11-30T12:00:00Z";

type Birth = { id: string; date: string; time: string; utc_offset: number; lat: number; lng: number };
export const BIRTHS: Birth[] = JSON.parse(readFileSync(join(REF, "births.json"), "utf8")).births;

export const responseOf = (b: Birth): ChartResponse =>
  calculateChartResponse(
    { date: b.date, time: b.time.length === 5 ? b.time : b.time.slice(0, 8), manual: { lat: b.lat, lng: b.lng, utcOffsetSeconds: Math.round(b.utc_offset * 3600) } },
    { asOf: ASOF },
  );

/** The form inputs of a reference birth (typed coordinates, as the response was made). */
export function birthInputsOf(b: Birth): BirthInputs {
  const [h, m, sec] = b.time.split(":").map(Number);
  const hour12 = h! % 12 === 0 ? 12 : h! % 12;
  return {
    date: b.date,
    time: { hour: String(hour12), minute: String(m), period: h! < 12 ? "am" : "pm", second: sec === undefined ? null : String(sec) },
    where: { kind: "manual", manual: { lat: String(b.lat), lng: String(b.lng), near: null } },
  };
}

export const sampleResult = calculateChartResponse(
  { date: "1992-08-14", time: "06:45", place: { geonameId: 1264527, lat: 13.08784, lng: 80.27847, timeZone: "Asia/Kolkata", countryCode: "IN", admin1Code: "25", admin2Code: "603" } },
  { asOf: ASOF },
);
export { SAMPLE_BIRTH };

export interface Request {
  url: string;
  method: string;
  body: unknown;
}

/** Stubs fetch (only /pdf-fonts/* is answered, from public/), XMLHttpRequest and sendBeacon; returns the log. */
export function serveFonts(): Request[] {
  const log: Request[] = [];
  vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    log.push({ url: u, method: init?.method ?? "GET", body: init?.body ?? null });
    if (!u.startsWith("/pdf-fonts/")) return new Response(null, { status: 404 });
    const bytes = readFileSync(join(WEB, "public", u));
    return new Response(bytes, { status: 200, headers: { "content-type": "font/ttf" } });
  });
  class NoXhr {
    open(method: string, url: string) {
      log.push({ url, method, body: "XMLHttpRequest" });
    }
    send() {}
  }
  vi.stubGlobal("XMLHttpRequest", NoXhr);
  vi.stubGlobal("navigator", {
    sendBeacon: (url: string, body: unknown) => {
      log.push({ url, method: "BEACON", body });
      return true;
    },
  });
  return log;
}

/** A small seeded random source (the same combinations on every run). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
