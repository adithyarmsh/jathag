// Theme choice (step 0.4.5, FR-UI-02; default Light since 0.6.2.A, D-181): the stored value → data-theme on <html>. The real inline script
// from layout.tsx (THEME_SCRIPT) is run against a stand-in localStorage and <html>, so what is tested
// is exactly what ships.
import { describe, expect, it } from "vitest";
import { choiceFromStorage, dataThemeFor, THEME_KEY, THEME_SCRIPT } from "./theme";

function runScript(stored: string | null, before?: string, storageThrows = false) {
  const dataset: Record<string, string> = before ? { theme: before } : {};
  const localStorage = {
    getItem(key: string) {
      if (storageThrows) throw new Error("blocked");
      return key === THEME_KEY ? stored : null;
    },
  };
  const document = { documentElement: { dataset } };
  new Function("localStorage", "document", THEME_SCRIPT)(localStorage, document);
  return dataset.theme;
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
