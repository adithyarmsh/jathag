// Typing, picking and ticking before the page's own code has started (step 1.0.1.d, D-316): it counts exactly
// as if it had been done after. The page's scripts are held back until everything is typed.
import type { Page } from "@playwright/test";
import { chartReady, expect, NAME, ready, t, test } from "./fixtures";

const f = t.form;

/** Opens a page with its scripts held back; the answer lets them through. */
async function openHeld(page: Page, path: string) {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  await page.route(/\/_next\/.*\.js(\?|$)/, async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  await page.goto(path, { waitUntil: "commit" });
  return async (selector: string) => {
    // really still asleep
    expect(await page.locator(selector).first().evaluate((el) => Object.keys(el).some((k) => k.startsWith("__react")))).toBe(false);
    release();
    await ready(page, selector);
  };
}

const boxes = (page: Page) => {
  const form = page.locator(".birth-form");
  const box = (name: string) => form.getByRole("textbox", { name, exact: true });
  return {
    form, name: box("Name"), day: box("Day"), month: form.getByRole("combobox", { name: "Month" }), year: box("Year"), hour: box("Hour"), minute: box("Minute"),
    am: form.getByRole("radio", { name: "AM", exact: true }), pm: form.getByRole("radio", { name: "PM", exact: true }),
    place: form.getByRole("combobox", { name: "Place of birth" }),
    style: (s: "south" | "north") => form.locator(`input[type="radio"][value="${s}"]`),
    submit: form.getByRole("button", { name: f.submit }),
  };
};

/** Types R01 into every box (nothing moves on by itself while the scripts are held). */
async function typeAll(page: Page) {
  const b = boxes(page);
  await b.name.pressSequentially(NAME);
  await b.day.pressSequentially("14");
  await b.month.pressSequentially("08");
  await b.year.pressSequentially("1992");
  await b.hour.pressSequentially("6");
  await b.minute.pressSequentially("45");
  await b.am.click();
  await b.style("north").locator("..").click();
  await b.place.pressSequentially("Chennai");
}

/** Picks the place from the list, sends the form and gives the request as sent. */
async function send(page: Page) {
  await page.getByRole("option", { name: /Chennai.*India/ }).first().click();
  const [request] = await Promise.all([page.waitForRequest((r) => r.url().endsWith("/api/chart")), boxes(page).submit.click()]);
  await chartReady(page);
  return request.postData();
}

test("12. early typing: every box counts, the chart request and the title are the same", async ({ page }) => {
  // the same details, typed when the page is ready
  await page.goto("/");
  await ready(page, ".birth-form input");
  const b = boxes(page);
  await b.name.fill(NAME);
  await b.day.fill("14");
  await b.month.fill("08");
  await b.year.fill("1992");
  await b.hour.fill("6");
  await b.minute.fill("45");
  await b.am.click();
  await b.place.pressSequentially("Chennai", { delay: 30 });
  const usual = await send(page);
  await page.evaluate(() => localStorage.clear());

  const start = await openHeld(page, "/");
  await typeAll(page);
  await start(".birth-form input");
  await expect(b.name).toHaveValue(NAME);
  await expect(b.day).toHaveValue("14");
  await expect(b.month).toHaveValue("08 · Aug");
  await expect(b.year).toHaveValue("1992");
  await expect(b.hour).toHaveValue("6");
  await expect(b.minute).toHaveValue("45");
  await expect(b.am).toBeChecked();
  await expect(b.style("north")).toBeChecked();
  await expect(b.place).toHaveValue("Chennai");
  await expect(b.place).toBeFocused();
  expect(await send(page)).toBe(usual);
  await expect(page.locator("#chart").getByRole("heading", { level: 1 })).toContainText(NAME);
  await expect(page.locator("#chart")).toContainText("14 Aug 1992, 6:45 AM");
  await expect(page.locator(".drawn-chart").filter({ visible: true }).first()).toHaveAccessibleName(/North Indian/);
});

test("12. early typing: Enter and the button never empty the form", async ({ page }) => {
  const start = await openHeld(page, "/");
  const b = boxes(page);
  await b.name.fill(NAME);
  await b.name.press("Enter");
  await b.day.fill("14");
  await b.submit.click();
  await start(".birth-form input");
  await expect(b.name).toHaveValue(NAME);
  await expect(b.day).toHaveValue("14");
  await expect(page).toHaveURL(/:\d+\/$/);
  await b.submit.click(); // from now on the form answers itself: what is missing is said
  await expect(b.form.locator(".field-error").first()).toBeVisible();
});

test("12. early typing: letters in a number box are dropped, a month's letters are read", async ({ page }) => {
  const start = await openHeld(page, "/");
  const b = boxes(page);
  await b.day.pressSequentially("7x");
  await b.year.pressSequentially("abcd");
  await b.month.pressSequentially("aug");
  await b.name.focus();
  await start(".birth-form input");
  await expect(b.day).toHaveValue("7");
  await expect(b.year).toHaveValue("");
  await expect(b.month).toHaveValue("08 · Aug");
  await expect(b.name).toBeFocused();
});

test("12. early typing: a visitor with 24-hour times and North Indian remembered", async ({ page }) => {
  await page.goto("/about");
  await page.evaluate(() => {
    localStorage.setItem("timeFormat", "24");
    localStorage.setItem("chartStyle", "north");
  });
  const start = await openHeld(page, "/");
  const b = boxes(page);
  await b.name.fill(NAME);
  await b.day.fill("14");
  await b.month.fill("8");
  await b.year.fill("1992");
  await b.hour.fill("18");
  await b.minute.fill("45");
  await b.style("south").locator("..").click(); // already shown as chosen: still a choice
  await b.place.fill("Chennai");
  await start(".birth-form input");
  await expect(b.hour).toHaveValue("18");
  await expect(b.style("south")).toBeChecked();
  const sent = JSON.parse((await send(page))!) as { time: string };
  expect(sent.time).toMatch(/^18:45/);
  await expect(page.locator(".drawn-chart").filter({ visible: true }).first()).toHaveAccessibleName(/South Indian/);
});

test("12. early picks on the Settings page count", async ({ page }) => {
  const start = await openHeld(page, "/settings");
  await page.getByRole("radio", { name: t.settingsPage.chartFormat.north }).click();
  await page.getByRole("radio", { name: t.settingsPage.timeFormat.h12 }).press("ArrowRight");
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await start("[data-advanced-row]");
  for (const name of [t.settingsPage.chartFormat.north, t.settingsPage.timeFormat.h24, "Dark"]) await expect(page.getByRole("radio", { name, exact: true })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => ["chartStyle", "timeFormat", "theme"].map((k) => localStorage.getItem(k)))).toEqual(["north", "24", "dark"]);
});

test("12. a hidden tick the browser brings back on a reload is not taken as a choice", async ({ page }) => {
  await page.goto("/");
  await ready(page, ".birth-form input");
  const more = page.locator(".advanced-toggle");
  const manual = page.locator('.advanced-panel input[id$="-manual"]');
  await more.click();
  await manual.check();
  await page.reload();
  await ready(page, ".birth-form input");
  await expect(boxes(page).place).toBeEnabled();
  await more.click();
  await expect(manual).not.toBeChecked();
});

test("12. every control the server draws is on the list checked above @desktop", async ({ request }) => {
  // A new box, tick, radio or select in the server's HTML must take over early input (CLAUDE.md, D-316) and
  // be added here.
  const known: Record<string, string[]> = {
    "/": ["text -name", "text -day", "text -month", "text -year", "text -hour", "text -minute", "button -am", "button", "text -place", "radio south", "radio north", "checkbox -manual", "checkbox -seconds"],
    "/settings": [...Array<string>(7).fill("button"), "radio 365.25", "radio 360", "radio 365.2422"],
  };
  for (const path of ["/", "/settings", "/about", "/faq", "/privacy", "/terms", "/disclaimer", "/sources", "/profiles", "/chart", "/chart?sample", "/no-such-page"]) {
    const html = (await (await request.get(path)).text()).replace(/<script[\s\S]*?<\/script>/g, "");
    const found = [...html.matchAll(/<(input|select|textarea|button)\b[^>]*>|<[a-z]+[^>]*contenteditable[^>]*>/gi)]
      .map((m) => m[0])
      .filter((tag) => !tag.startsWith("<button") || /role="(radio|checkbox|switch|option|tab)"/.test(tag))
      .map((tag) => {
        const get = (a: string) => new RegExp(` ${a}="([^"]*)"`).exec(tag)?.[1] ?? "";
        if (tag.startsWith("<button")) return `button ${/-[a-z]+$/.exec(get("id"))?.[0] ?? ""}`.trim();
        return `${get("type") || tag.slice(1, 9)} ${get("type") === "radio" ? get("value") : (/-[a-z]+$/.exec(get("id"))?.[0] ?? "")}`.trim();
      });
    expect(found, path).toEqual(known[path] ?? []);
  }
});
