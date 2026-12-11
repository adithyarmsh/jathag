// Step 0.9.8 (D-292, spec §5.5): the sample chart slideshow's order and timing (fake timers), restart on a
// click, stop and start on the running bar (WCAG 2.2.2), and reduced motion; then the drawn frames.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateChartResponse, parseChartRequest } from "@jathag/api";
import { createSwephAdapter } from "@jathag/engine";
import en from "../messages/en.json";
import { ChartSlideshow, FRAMES, frameCaption } from "../app/chart-slideshow";
import { NorthChart } from "../app/north-chart";
import { SouthChart } from "../app/south-chart";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { requestFromBirth, SAMPLE_BIRTH } from "./chart-page";
import { chartCentreName } from "./drawn-chart";
import { drawingChart } from "./home-sample";
import type { Messages } from "./i18n";
import { FADE_MS, FRAME_MS, Slideshow } from "./slideshow";
import { ephemerisPath } from "./server/paths";

const t = en as unknown as Messages;

describe("timing and controls", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("7 s per frame, 0.5 s fade, four frames in order, then round again", () => {
    expect([FRAME_MS, FADE_MS]).toEqual([7000, 500]);
    const seen: number[] = [];
    const s = new Slideshow(false, (x) => seen.push(x.index));
    expect(s.state.index).toBe(0);
    vi.advanceTimersByTime(6999);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual([1]);
    vi.advanceTimersByTime(3 * 7000);
    expect(seen).toEqual([1, 2, 3, 0]);
    s.dispose();
  });

  it("a click on the chart shows the next frame and restarts the bar (the next change 7 s after the click)", () => {
    const s = new Slideshow(false);
    vi.advanceTimersByTime(5000);
    const run = s.state.run;
    s.next();
    expect(s.state.index).toBe(1);
    expect(s.state.run).toBe(run + 1);
    vi.advanceTimersByTime(6999);
    expect(s.state.index).toBe(1);
    vi.advanceTimersByTime(1);
    expect(s.state.index).toBe(2);
    s.dispose();
  });

  it("a click on a dot shows that frame and restarts the bar", () => {
    const s = new Slideshow(false);
    vi.advanceTimersByTime(3000);
    s.go(3);
    expect(s.state.index).toBe(3);
    vi.advanceTimersByTime(6999);
    expect(s.state.index).toBe(3);
    vi.advanceTimersByTime(1);
    expect(s.state.index).toBe(0);
    s.dispose();
  });

  it("the running bar stops the slideshow; a second click starts it again", () => {
    const s = new Slideshow(false);
    vi.advanceTimersByTime(7000);
    s.toggle();
    expect(s.state).toMatchObject({ index: 1, running: false });
    vi.advanceTimersByTime(60_000);
    expect(s.state.index).toBe(1);
    // still stopped: a click on the chart or a dot changes the frame but starts nothing
    s.next();
    vi.advanceTimersByTime(60_000);
    expect(s.state).toMatchObject({ index: 2, running: false });
    s.toggle();
    expect(s.state.running).toBe(true);
    vi.advanceTimersByTime(7000);
    expect(s.state.index).toBe(3);
    s.dispose();
  });

  it("reduced motion: the first frame stays", () => {
    const told: unknown[] = [];
    const s = new Slideshow(true, (x) => told.push(x));
    s.sync();
    expect(told).toEqual([{ index: 0, running: false, run: 0 }]);
    expect(s.state).toMatchObject({ index: 0, running: false });
    vi.advanceTimersByTime(120_000);
    expect(s.state.index).toBe(0);
    s.dispose();
  });
});

describe("the frames: the site's own chart drawings of the sample chart", () => {
  const eph = createSwephAdapter({ ephePath: ephemerisPath() });
  const result = calculateChartResponse(parseChartRequest(requestFromBirth(SAMPLE_BIRTH, t)), { asOf: "2026-12-11T00:00:00Z", ephemeris: eph });
  const chart = drawingChart(result.chart);
  const html = renderToStaticMarkup(createElement(ChartSlideshow, { chart, t }));

  it("Rasi South, Rasi North, Navamsa South, Navamsa North; caption on two lines", () => {
    expect(FRAMES.map((f) => `${f.kind} ${f.style}`)).toEqual(["d1 south", "d1 north", "d9 south", "d9 north"]);
    expect([0, 1, 2, 3].map((i) => frameCaption(i, t).label)).toEqual([
      "Rasi chart, South Indian style",
      "Rasi chart, North Indian style",
      "Navamsa chart, South Indian style",
      "Navamsa chart, North Indian style",
    ]);
    expect(html).toContain('<p class="slideshow-caption"><span class="slideshow-caption-chart">Rasi chart</span><span class="slideshow-caption-style">South Indian style</span></p>');
  });

  it("each frame is one image named by its caption, the hidden ones hidden from screen readers", () => {
    const frames = [...html.matchAll(/<div class="slideshow-frame"( data-on="true")?( aria-hidden="true")?>/g)];
    expect(frames.map((f) => [!!f[1], !!f[2]])).toEqual([[true, false], [false, true], [false, true], [false, true]]);
    const labels = [...html.matchAll(/<svg[^>]*role="img" aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(labels).toEqual([0, 1, 2, 3].map((i) => frameCaption(i, t).label));
  });

  it("drawn exactly as the chart page draws them (the same components, the full chart's output)", () => {
    FRAMES.forEach((f, i) => {
      const label = frameCaption(i, t).label;
      const own =
        f.style === "south"
          ? renderToStaticMarkup(createElement(SouthChart, { chart: result.chart, kind: f.kind, centre: chartCentreName(f.kind, t.chart), label, t: t.chart }))
          : renderToStaticMarkup(createElement(NorthChart, { chart: result.chart, kind: f.kind, label, t: t.chart }));
      // ids from useId differ between renders; everything else is the same
      const norm = (s: string) => s.replace(/chart-clip-[A-Za-z0-9]+/g, "clip");
      expect(norm(html)).toContain(norm(own));
    });
    const src = readFileSync(join(import.meta.dirname, "../app/chart-slideshow.tsx"), "utf8");
    expect(src).toContain('import { NorthChart } from "./north-chart";');
    expect(src).toContain('import { SouthChart } from "./south-chart";');
    expect(src).not.toMatch(/<rect|<path|<polygon/); // no drawing of its own
  });

  it("controls: three dots named 'Show the …' and the running bar named 'Stop the chart slideshow'", () => {
    const names = [...html.matchAll(/<button type="button" class="slideshow-dot"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
    expect(names).toEqual(["Stop the chart slideshow", "Show the Rasi chart, North Indian style", "Show the Navamsa chart, South Indian style", "Show the Navamsa chart, North Indian style"]);
    expect(en.home.features.start).toBe("Start the chart slideshow");
    expect(html).toContain("Sample chart. Yours appears in the style you choose.");
  });

  it("CSS: 0.5 s cross-fade, a 40 × 8 bar filling over 7 s linear, 24 px targets; still with reduced motion", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    expect(css).toMatch(/\.slideshow-frame \{[^}]*transition: opacity 500ms ease/);
    expect(css).toMatch(/\.slideshow-dot\[data-on\] \.slideshow-track \{\s*width: 40px;/);
    expect(css).toMatch(/\.slideshow-track \{[^}]*height: 8px;/);
    expect(css).toMatch(/\.slideshow-fill\[data-running\] \{\s*animation: slide-fill 7s linear forwards;/);
    expect(css).toMatch(/\.slideshow-dot \{[^}]*min-width: 24px;\s*height: 24px;/);
    const reduce = /@media \(prefers-reduced-motion: reduce\) \{\s*\.sky-now-dot,\s*\.slideshow-fill\[data-running\],[\s\S]*?animation: none;[\s\S]*?\.slideshow-frame,\s*\.slideshow-frame\[data-on\],[\s\S]*?transition: none;/;
    expect(css).toMatch(reduce);
  });
});
