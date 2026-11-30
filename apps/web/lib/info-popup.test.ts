// The "i" pop-up (D-139 item 2): where the floating panel goes and how it opens and closes. The
// browser side (hover, Esc, focus) was checked in the preview (PR report).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HOVER_CLOSE_DELAY, nextPopupState, POPUP_EDGE, POPUP_GAP, popupPosition, type PopupEvent, type PopupState } from "./info-popup";

const rect = (left: number, top = 300, size = 44) => ({ left, right: left + size, top, bottom: top + size });

describe("where the panel floats", () => {
  it("under its i, left edges together (start) or right edges together (end)", () => {
    expect(popupPosition(rect(600), 1280, "start")).toEqual({ top: 344 + POPUP_GAP, left: 600, width: 340 });
    expect(popupPosition(rect(900), 1280, "end")).toEqual({ top: 350, left: 944 - 340, width: 340 });
  });
  it("kept inside the screen edges, and never wider than the screen on a 360 px phone", () => {
    expect(popupPosition(rect(1250), 1280, "start").left).toBe(1280 - POPUP_EDGE - 340);
    expect(popupPosition(rect(2), 1280, "end").left).toBe(POPUP_EDGE);
    const phone = popupPosition(rect(300), 360, "start");
    expect(phone.width).toBe(360 - 2 * POPUP_EDGE);
    expect(phone.left).toBe(POPUP_EDGE);
    expect(phone.left + phone.width).toBeLessThanOrEqual(360 - POPUP_EDGE);
  });
  it("floats (position: fixed): opening it shifts nothing on the page", () => {
    const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");
    const rule = /\n\.info-panel \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain("position: fixed;");
    expect(rule).not.toMatch(/\bposition: (absolute|relative|static)/);
  });
});

describe("opening and closing", () => {
  const run = (events: PopupEvent[], from: PopupState = "closed") => events.reduce(nextPopupState, from);
  it("mouse: hover opens, leaving closes after a short delay, unless it was clicked meanwhile", () => {
    expect(run(["pointer-enter"])).toBe("hover");
    expect(run(["pointer-enter", "pointer-leave-timeout"])).toBe("closed");
    expect(run(["pointer-enter", "trigger", "pointer-leave-timeout"])).toBe("click");
    // D-148 item 4: about 0.1 s, just enough to cross the gap between the "i" and the panel (was 220 ms).
    expect(HOVER_CLOSE_DELAY).toBeGreaterThanOrEqual(80);
    expect(HOVER_CLOSE_DELAY).toBeLessThanOrEqual(150);
  });
  it("click, tap or Enter opens; the trigger again closes; Esc and outside always close", () => {
    expect(run(["trigger"])).toBe("click");
    expect(run(["trigger", "trigger"])).toBe("closed");
    expect(run(["trigger", "pointer-enter"])).toBe("click");
    for (const from of ["hover", "click"] as const) {
      expect(run(["escape"], from)).toBe("closed");
      expect(run(["outside"], from)).toBe("closed");
    }
  });
});

// Step 0.5.2.2 (D-148 item 4): hover-opened pop-ups close promptly.
describe("hover closes promptly: 100 ms after the mouse is off the trigger and the panel", async () => {
  const { hoverCloser } = await import("./info-popup");
  /** A hand-driven clock: `tick(ms)` runs what is due. */
  function clock() {
    let now = 0;
    let jobs: { at: number; fn: () => void; id: number }[] = [];
    let next = 1;
    return {
      timers: {
        set: (fn: () => void, ms: number) => {
          jobs.push({ at: now + ms, fn, id: next });
          return next++;
        },
        clear: (h: unknown) => {
          jobs = jobs.filter((j) => j.id !== h);
        },
      },
      tick(ms: number) {
        now += ms;
        const due = jobs.filter((j) => j.at <= now);
        jobs = jobs.filter((j) => j.at > now);
        for (const j of due) j.fn();
      },
    };
  }

  it("leaving both: closed after 100 ms, not before", () => {
    const c = clock();
    let closed = 0;
    const h = hoverCloser(() => closed++, HOVER_CLOSE_DELAY, c.timers);
    h.enter();
    h.leave();
    c.tick(99);
    expect(closed).toBe(0);
    c.tick(1);
    expect(closed).toBe(1);
    c.tick(1000);
    expect(closed).toBe(1); // once
  });

  it("crossing the gap from the trigger into the panel (well under 100 ms) keeps it open", () => {
    const c = clock();
    let closed = 0;
    const h = hoverCloser(() => closed++, HOVER_CLOSE_DELAY, c.timers);
    h.enter(); // on the "i"
    h.leave(); // off the "i", into the 6 px gap
    c.tick(40);
    h.enter(); // onto the panel
    c.tick(500);
    expect(closed).toBe(0);
    h.leave(); // off the panel, away
    c.tick(100);
    expect(closed).toBe(1);
  });

  it("the components track hover on the trigger and the panel themselves, not a wider wrapper", () => {
    // (the 0.5.2.1 index card that also did this is gone since 0.5.5, D-158; the index is in the guide card)
    for (const f of ["../components/info-popup.tsx"]) {
      const src = readFileSync(join(import.meta.dirname, f), "utf8");
      expect(src.match(/onPointerEnter=\{onPointerEnter\}/g)).toHaveLength(2); // the trigger and the panel
      expect(src.match(/onPointerLeave=\{onPointerLeave\}/g)).toHaveLength(2);
      expect(src).not.toMatch(/className="(info|index)-wrap"\s+onPointer/);
      expect(src).toContain("hoverCloser(");
    }
  });

  it("click / tap / keyboard behaviour is unchanged: a clicked pop-up ignores the hover timer", () => {
    const run = (events: PopupEvent[], from: PopupState = "closed") => events.reduce(nextPopupState, from);
    expect(run(["trigger", "pointer-leave-timeout"])).toBe("click");
    expect(run(["pointer-enter", "trigger", "pointer-leave-timeout"])).toBe("click");
    expect(run(["trigger", "escape"])).toBe("closed");
  });
});
