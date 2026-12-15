// Swiping between the phone tabs (0.9.7b.3, D-309, D-311, spec §6.14): the pure rules of lib/tab-swipe.ts,
// and that the swipe is hooked up in one place only (removable alone).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SECTIONS, type SectionId } from "./contents";
import {
  dragOffset,
  EDGE_PX,
  FLICK_MS,
  FLICK_PX,
  gestureKind,
  RUBBER_MAX_PX,
  SIDEWAYS_SELECTOR,
  swipeMayStart,
  swipeResult,
  swipeTarget,
} from "./tab-swipe";

const web = join(__dirname, "..");
const source = (f: string) => readFileSync(join(web, f), "utf8");
const start = (over: Partial<Parameters<typeof swipeMayStart>[0]> = {}) =>
  swipeMayStart({ x: 180, width: 360, onSideways: false, overlayOpen: false, ...over });

describe("where a swipe may start", () => {
  it("anywhere in the middle of the screen", () => {
    expect(start()).toBe(true);
    for (const width of [320, 360, 390, 430]) {
      expect(start({ width, x: EDGE_PX + 1 })).toBe(true);
      expect(start({ width, x: width - EDGE_PX - 1 })).toBe(true);
    }
  });
  it("never within 24 px of the left or right edge (the browser's Back / Forward)", () => {
    expect(EDGE_PX).toBe(24);
    for (const width of [320, 360, 390, 430]) {
      for (const x of [0, 5, 12, 24]) expect(start({ width, x })).toBe(false);
      for (const x of [width, width - 5, width - 24]) expect(start({ width, x })).toBe(false);
    }
  });
  it("never on something that moves sideways itself, never with a card or pop-up open", () => {
    expect(start({ onSideways: true })).toBe(false);
    expect(start({ overlayOpen: true })).toBe(false);
  });
  it("the pill bar and form fields are named as sideways things", () => {
    for (const s of [".section-bar", "input", "select", "textarea"]) expect(SIDEWAYS_SELECTOR).toContain(s);
  });
});

describe("telling a swipe from a tap or a scroll", () => {
  it("a small move is not decided yet (a tap)", () => {
    expect(gestureKind(0, 0)).toBe("wait");
    expect(gestureKind(6, 5)).toBe("wait");
    expect(gestureKind(-9, 0)).toBe("wait");
  });
  it("within 30° of horizontal is sideways, either way", () => {
    expect(gestureKind(40, 0)).toBe("sideways");
    expect(gestureKind(-40, 0)).toBe("sideways");
    expect(gestureKind(40, 22)).toBe("sideways"); // ~28.8°
    expect(gestureKind(-40, -22)).toBe("sideways");
  });
  it("steeper is left to the browser (vertical scroll, diagonal)", () => {
    expect(gestureKind(40, 25)).toBe("other"); // ~32°
    expect(gestureKind(20, 20)).toBe("other");
    expect(gestureKind(0, 30)).toBe("other");
    expect(gestureKind(3, -40)).toBe("other");
  });
});

describe("where a swipe leads", () => {
  it("left = next, right = previous, in the pill order", () => {
    for (let i = 0; i < SECTIONS.length; i++) {
      expect(swipeTarget(SECTIONS[i]!, "left")).toBe(SECTIONS[i + 1] ?? null);
      expect(swipeTarget(SECTIONS[i]!, "right")).toBe(SECTIONS[i - 1] ?? null);
    }
  });
  it("nothing before Chart, nothing after Planet positions", () => {
    expect(swipeTarget("chart", "right")).toBeNull();
    expect(swipeTarget("planets", "left")).toBeNull();
  });
  it("walks all eight tabs and back", () => {
    let tab: SectionId = "chart";
    const seen: SectionId[] = [tab];
    for (let n = 0; n < 7; n++) seen.push((tab = swipeResult(tab, -200, 400, 360)!));
    expect(seen).toEqual([...SECTIONS]);
    expect(swipeResult(tab, -200, 400, 360)).toBeNull();
    for (let n = 0; n < 7; n++) tab = swipeResult(tab, 200, 400, 360)!;
    expect(tab).toBe("chart");
  });
});

describe("long or quick enough", () => {
  it("a quarter of the width counts, at any speed", () => {
    for (const width of [320, 360, 390, 430]) {
      expect(swipeResult("dashas", -width / 4, 900, width)).toBe("life-areas");
      expect(swipeResult("dashas", width / 4, 900, width)).toBe("right-now");
      expect(swipeResult("dashas", -(width / 4 - 1), 900, width)).toBeNull();
    }
  });
  it("a flick counts when short but quick", () => {
    expect(swipeResult("dashas", -FLICK_PX, FLICK_MS, 360)).toBe("life-areas");
    expect(swipeResult("dashas", -FLICK_PX, FLICK_MS + 1, 360)).toBeNull();
    expect(swipeResult("dashas", -(FLICK_PX - 1), 50, 360)).toBeNull();
  });
  it("past the first or last tab: snaps back", () => {
    expect(swipeResult("chart", 300, 100, 360)).toBeNull();
    expect(swipeResult("planets", -300, 100, 360)).toBeNull();
  });
});

describe("following the finger", () => {
  it("1:1 where there is a tab to go to", () => {
    expect(dragOffset("dashas", -120)).toBe(-120);
    expect(dragOffset("dashas", 120)).toBe(120);
    expect(dragOffset("chart", -120)).toBe(-120);
  });
  it("a short rubber band at the ends", () => {
    expect(dragOffset("chart", 40)).toBe(10);
    expect(dragOffset("chart", 400)).toBe(RUBBER_MAX_PX);
    expect(dragOffset("planets", -400)).toBe(-RUBBER_MAX_PX);
  });
});

describe("removable alone", () => {
  it("one hook-up point in the chart page; the tabs never mention the swipe", () => {
    const page = source("app/chart-page.tsx");
    expect(page.match(/useTabSwipe\(/g)).toHaveLength(1);
    expect(page.match(/ref=\{swipeRef\}/g)).toHaveLength(1);
    expect(source("lib/phone-tabs.ts")).not.toMatch(/swipe/i);
    expect(source("app/contents-panel.tsx")).not.toMatch(/swipe/i);
  });
  it("touch only, phones only; vertical scrolling and zoom stay the browser's", () => {
    const hook = source("components/use-tab-swipe.ts");
    expect(hook).toContain('e.pointerType !== "touch"');
    expect(hook).toContain("PHONE_QUERY");
    expect(hook).toContain("goToSection(to)");
    const css = source("app/globals.css");
    expect(css).toMatch(/@media \(width < 40rem\) \{\n {2}\[data-tab-swipe\] \{\n {4}touch-action: pan-y pinch-zoom;/);
  });
  it("reduced motion: no sliding", () => {
    const hook = source("components/use-tab-swipe.ts");
    expect(hook).toContain("if (!reduce()) draw(dragOffset(");
    expect(hook).toMatch(/if \(reduce\(\)\) \{\n\s+draw\(0\);\n\s+setSwiping\(false\);\n\s+goToSection\(to\);/);
  });
});
