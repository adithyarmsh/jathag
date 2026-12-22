// What is picked or sent before the page's code starts (step 1.0.1.d, D-316; lib/early-input.ts). The real
// script runs here on a small stand-in page; tests/e2e/early.spec.ts does the same in three browsers.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLOSED, EARLY_PICK, EARLY_SCRIPT, earlyChecked, STARTED, takeEarlyPick } from "./early-input";

const source = (f: string) => readFileSync(join(import.meta.dirname, "..", f), "utf8");

type Handler = (e: Record<string, unknown>) => void;
function page() {
  const on: Record<string, Handler> = {};
  new Function("document", EARLY_SCRIPT)({ addEventListener: (type: string, fn: Handler, capture: boolean) => { expect(capture).toBe(true); on[type] = fn; } });
  const group: Record<string, unknown> = {};
  const focused: number[] = [];
  const buttons = [0, 1, 2].map((i) => ({ tagName: "BUTTON", closest: (s: string): unknown => (s.startsWith("button") ? buttons[i] : group), focus: () => focused.push(i) }));
  group.querySelectorAll = () => buttons;
  const send = (type: string, target: unknown, more = {}) => {
    let stopped = false;
    on[type]!({ target, preventDefault: () => (stopped = true), ...more });
    return stopped;
  };
  return { group, buttons, focused, send };
}

describe("the script in <head>", () => {
  it("is in the layout with the other two", () => {
    expect(source("app/layout.tsx")).toContain("__html: THEME_SCRIPT + TIME_FORMAT_SCRIPT + EARLY_SCRIPT");
    expect(EARLY_SCRIPT).not.toMatch(/<\/|localStorage|fetch|setAttribute/);
  });
  it("notes the last pick of a group, until the group's code has started", () => {
    const p = page();
    p.send("click", p.buttons[2]);
    p.send("click", p.buttons[1]);
    expect(takeEarlyPick(p.group)).toBe(1);
    p.send("click", p.buttons[2]);
    expect(p.group[EARLY_PICK]).toBeUndefined();
    expect(takeEarlyPick(p.group)).toBeNull();
  });
  it("arrow keys pick the next or previous option, round the end; other keys do nothing", () => {
    const p = page();
    expect(p.send("keydown", p.buttons[2], { key: "ArrowRight" })).toBe(true);
    expect(p.group[EARLY_PICK]).toBe(0);
    p.send("keydown", p.buttons[0], { key: "ArrowUp" });
    expect(p.group[EARLY_PICK]).toBe(2);
    expect(p.focused).toEqual([0, 2]);
    expect(p.send("keydown", p.buttons[0], { key: "Tab" })).toBe(false);
  });
  it("a form is not sent by the browser itself before its code has started", () => {
    const p = page();
    const form: Record<string, unknown> = {};
    expect(p.send("submit", form)).toBe(true);
    form[STARTED] = true;
    expect(p.send("submit", form)).toBe(false);
  });
  it("notes a click on a radio, also one that was on already", () => {
    const p = page();
    const radio: Record<string, unknown> = { tagName: "INPUT", type: "radio", closest: () => null };
    p.send("click", radio);
    expect(radio[EARLY_PICK]).toBe(true);
  });
});

describe("a radio or checkbox as its code starts", () => {
  const box = (checked: boolean, clicked = false, closed = false) => ({ checked, closest: (s: string) => (s === CLOSED && closed ? {} : null), ...(clicked ? { [EARLY_PICK]: true } : {}) });
  it("counts what the visitor chose", () => {
    expect(earlyChecked(box(true), false)).toBe("apply");
    expect(earlyChecked(box(true, true), true)).toBe("apply"); // clicked while already shown as chosen
    expect(earlyChecked(box(true), true)).toBe("none");
    expect(earlyChecked(box(false), false)).toBe("none");
  });
  it("in a closed panel the code's own value wins", () => {
    expect(earlyChecked(box(true, false, true), false)).toBe("reset");
  });
});

describe("every kind of control the server draws takes over what is in the page", () => {
  it("text boxes, button groups, radios, ticks and the form", () => {
    for (const [file, hook, times] of [
      ["app/birth-form.tsx", "useEarlyText(", 1], // Name
      ["app/typed-boxes.tsx", "useEarlyText(", 2],
      ["app/place-search.tsx", "useEarlyText(", 1],
      ["components/toggle.tsx", "useEarlyPick(", 1],
      ["app/chart-style-choice.tsx", "useEarlyChecked(", 1],
      ["app/advanced-settings.tsx", "useEarlyChecked(", 1],
      ["app/settings/settings-page.tsx", "useEarlyChecked(", 1],
      ["app/birth-form.tsx", "useFormStarted(", 1],
    ] as const) expect(source(file).split(hook).length - 1, `${file} ${hook}`).toBe(times);
  });
});
