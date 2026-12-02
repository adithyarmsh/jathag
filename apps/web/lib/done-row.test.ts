// Done Dasha rows (step 0.6.2.A, D-181, spec §6.5): the whole row (text and box) at --done-opacity, as
// faint as WCAG AA allows. The row's dates (`muted`) are measured after the fade, against the page
// background and against the row's own faded box, in both themes; and 0.8 (the founder's starting value)
// is shown to be too faint in light, which is why light uses the faintest value that passes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";

const css = readFileSync(join(import.meta.dirname, "../app/globals.css"), "utf8");

function block(selector: string, from = 0): string {
  const start = css.indexOf(`${selector} {`, from);
  const open = css.indexOf("{", start);
  return css.slice(open + 1, css.indexOf("}", open));
}
const value = (body: string, name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(body)![1]!.trim();

/** `fg` drawn at `alpha` over `bg` (the colour the eye sees). */
function over(fg: string, bg: string, alpha: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(ch(fg, i) * alpha + ch(bg, i) * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`;
}

const themes = {
  light: block(":root"),
  "dark (device)": block(':root[data-theme="system"]', css.indexOf("@media (prefers-color-scheme: dark)")),
  "dark (switch)": block(':root[data-theme="dark"]'),
};

describe("Done rows: as faint as AA allows (D-181)", () => {
  it("the rule fades the whole row by the token", () => {
    expect(css).toContain(".maha-row-done { opacity: var(--done-opacity); }");
  });

  it("the values: 0.89 light, 0.8 dark (both dark blocks)", () => {
    expect(value(themes.light, "done-opacity")).toBe("0.89");
    expect(value(themes["dark (device)"], "done-opacity")).toBe("0.8");
    expect(value(themes["dark (switch)"], "done-opacity")).toBe("0.8");
  });

  it.each(Object.entries(themes))("%s: the faded dates stay at 4.5:1 on the page and on their own box", (_n, b) => {
    const alpha = Number(value(b, "done-opacity"));
    const bg = value(b, "bg");
    const dates = over(value(b, "muted"), bg, alpha);
    const box = over(value(b, "card"), bg, alpha);
    expect(contrast(dates, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dates, box)).toBeGreaterThanOrEqual(4.5);
    // and it is the faintest step of 0.01 that does (one step fainter fails), except where 0.8 already passes
    if (alpha > 0.8) {
      const fainter = alpha - 0.01;
      const worst = Math.min(contrast(over(value(b, "muted"), bg, fainter), bg), contrast(over(value(b, "muted"), bg, fainter), over(value(b, "card"), bg, fainter)));
      expect(worst).toBeLessThan(4.5);
    }
  });

  it("0.8 would fail in light (why light is 0.89)", () => {
    const b = themes.light;
    const bg = value(b, "bg");
    expect(contrast(over(value(b, "muted"), bg, 0.8), bg)).toBeLessThan(4.5);
  });
});

describe("the danger token (D-181): Delete's red accent at AA on the card colour", () => {
  it.each(Object.entries(themes))("%s", (_n, b) => {
    expect(contrast(value(b, "danger"), value(b, "card"))).toBeGreaterThanOrEqual(4.5);
    // the quiet button's own fill is `card` too, and the check's box is `raised`
    expect(contrast(value(b, "danger"), value(b, "raised"))).toBeGreaterThanOrEqual(4.5);
  });
});
