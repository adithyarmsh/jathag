// Theme choice (step 0.4.5, FR-UI-02; default Light since 0.6.2.A, D-181): the stored value → data-theme on <html>. The real inline script
// from layout.tsx (THEME_SCRIPT) is run against a stand-in localStorage and <html>, so what is tested
// is exactly what ships.
import { describe, expect, it } from "vitest";
import {
  choiceFromStorage,
  dataThemeFor,
  THEME_COLOR,
  THEME_COLOR_ATTR,
  THEME_COLOR_MEDIA,
  THEME_KEY,
  THEME_SCRIPT,
  themeColorsFor,
} from "./theme";

type FakeMeta = { attrs: Record<string, string> };

/** Runs the real script; returns data-theme and the theme-color metas it left in <head>. */
function runFull(stored: string | null, before?: string, storageThrows = false, metas: FakeMeta[] = []) {
  const dataset: Record<string, string> = before ? { theme: before } : {};
  const localStorage = {
    getItem(key: string) {
      if (storageThrows) throw new Error("blocked");
      return key === THEME_KEY ? stored : null;
    },
  };
  const meta = (): FakeMeta & { setAttribute(k: string, v: string): void } => {
    const m = { attrs: {} as Record<string, string>, setAttribute: (k: string, v: string) => void (m.attrs[k] = v) };
    return m;
  };
  const head = {
    querySelector(sel: string) {
      const k = /\[data-theme-color=(\w+)\]/.exec(sel)?.[1];
      return metas.find((m) => m.attrs[THEME_COLOR_ATTR] === k) ?? null;
    },
    appendChild(m: FakeMeta) {
      metas.push(m);
    },
  };
  const document = { documentElement: { dataset }, head, createElement: meta };
  new Function("localStorage", "document", THEME_SCRIPT)(localStorage, document);
  return { theme: dataset.theme, metas };
}

function runScript(stored: string | null, before?: string, storageThrows = false) {
  return runFull(stored, before, storageThrows).theme;
}

/** The address-bar colour the browser would show on a light and on a dark device. */
function barColours(metas: FakeMeta[]) {
  const pick = (media: string) =>
    metas.filter((m) => m.attrs.name === "theme-color" && m.attrs.media === media).map((m) => m.attrs.content);
  return { lightDevice: pick(THEME_COLOR_MEDIA.light), darkDevice: pick(THEME_COLOR_MEDIA.dark) };
}

describe("theme script before the page paints", () => {
  it.each([
    ["light", undefined], // light = no attribute (the :root values)
    ["dark", "dark"],
    ["system", "system"], // Match device: the device rule applies only under data-theme="system"
    [null, undefined], // a new visitor: Light (D-181)
    ["blue", undefined], // anything unknown: Light
    ["", undefined],
  ] as const)("stored %s → data-theme %s", (stored, expected) => {
    expect(runScript(stored)).toBe(expected);
  });

  it("an old value (light / dark / system) keeps its meaning", () => {
    expect(runScript("dark")).toBe("dark");
    expect(runScript("light")).toBeUndefined();
    expect(runScript("system")).toBe("system");
  });

  it("light removes a data-theme that was there", () => {
    expect(runScript("light", "dark")).toBeUndefined();
    expect(runScript(null, "system")).toBeUndefined();
  });

  it("nothing stored means Light; Match device is a choice of its own (D-181)", () => {
    expect(choiceFromStorage(null)).toBe("light");
    expect(choiceFromStorage("system")).toBe("system");
    expect(dataThemeFor("system")).toBe("system");
    expect(dataThemeFor("light")).toBeUndefined();
  });

  it("blocked storage never breaks the page", () => {
    expect(() => runScript(null, undefined, true)).not.toThrow();
  });

  it("matches the rules used by the theme controls", () => {
    for (const stored of ["light", "dark", "system", null, "x"]) {
      expect(runScript(stored)).toBe(dataThemeFor(choiceFromStorage(stored)));
    }
  });

  it("uses the existing storage key and stores nothing else", () => {
    expect(THEME_KEY).toBe("theme");
    expect(THEME_SCRIPT).not.toMatch(/setItem|cookie/);
  });
});

describe("address-bar colour follows Jathag's theme, not the device (D-183)", () => {
  const L = THEME_COLOR.light;
  const D = THEME_COLOR.dark;
  it.each([
    [null, L, L], // nothing stored = Light, even on a dark device
    ["light", L, L],
    ["dark", D, D], // Dark, even on a light device
    ["system", L, D], // Match device: the device's
  ] as const)("stored %s → light device %s, dark device %s", (stored, onLight, onDark) => {
    const { metas } = runFull(stored);
    expect(metas).toHaveLength(2);
    expect(barColours(metas)).toEqual({ lightDevice: [onLight], darkDevice: [onDark] });
  });

  it("blocked storage = Light, and the bar is still set", () => {
    expect(barColours(runFull(null, undefined, true).metas)).toEqual({ lightDevice: [L], darkDevice: [L] });
  });

  it("updates the existing two metas instead of adding more", () => {
    const metas: FakeMeta[] = [];
    runFull("dark", undefined, false, metas);
    runFull("system", undefined, false, metas);
    expect(barColours(metas)).toEqual({ lightDevice: [L], darkDevice: [D] });
  });

  it("the script and the theme controls use the same colour rule", () => {
    for (const stored of ["light", "dark", "system", null, "x"]) {
      const c = themeColorsFor(choiceFromStorage(stored));
      expect(barColours(runFull(stored).metas)).toEqual({ lightDevice: [c.light], darkDevice: [c.dark] });
    }
  });

  it("the layout no longer sets a device-following themeColor", async () => {
    const { readFileSync } = await import("node:fs");
    const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
    expect(layout).not.toMatch(/themeColor\s*:/);
    expect(layout).toContain("THEME_SCRIPT");
  });
});
