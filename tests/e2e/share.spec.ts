// The Share pop-up: links that carry a chart, the image and the PDF.
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { chartReady, dialogs, expect, makeChart, NAME, openSample, savedCharts, t, test, watch } from "./fixtures";

const s = t.chartPage.share;

/** The share sheet and the clipboard belong to the phone or computer: here they only note the link. */
async function noteLinks(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { sharedLink?: string };
    Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: async (d: ShareData) => void (w.sharedLink = d.url) });
    Object.defineProperty(Navigator.prototype, "clipboard", { configurable: true, get: () => ({ writeText: async (x: string) => void (w.sharedLink = x) }) });
  });
}

async function openShare(page: Page) {
  await page.getByRole("button", { name: t.chartPage.download.button, exact: true }).filter({ visible: true }).click();
  await expect(dialogs(page)).toHaveCount(1);
}

test("5. a link without the name opens the chart elsewhere and saves nothing until asked", async ({ page, browser, contextOptions, problems }) => {
  await noteLinks(page);
  await makeChart(page);
  await openShare(page);
  await page.getByRole("checkbox", { name: s.includeName }).uncheck();
  await page.locator('[data-share="link"], [data-share="copy"]').click();
  const link = await page.waitForFunction(() => (window as unknown as { sharedLink?: string }).sharedLink).then((h) => h.jsonValue() as Promise<string>);
  expect(link).toContain("/chart#v1.");
  expect(Buffer.from(link.split("#v1.")[1]!, "base64url").toString("utf8")).not.toContain(NAME);

  // someone else's browser
  const other = await browser.newContext(contextOptions);
  await watch(other, problems);
  const theirs = await other.newPage();
  await theirs.goto(link);
  await chartReady(theirs);
  await expect(theirs.locator("#chart").getByRole("heading", { level: 1 })).toContainText(s.untitled);
  await expect(theirs.locator("#chart")).toContainText("Leo");
  await expect(theirs.locator("body")).not.toContainText(NAME);
  expect(await savedCharts(theirs)).toHaveLength(0);

  await theirs.getByRole("button", { name: s.save }).filter({ visible: true }).click();
  await expect(theirs.getByText(s.saved)).toBeVisible();
  await expect(theirs).toHaveURL(/\/chart\?profile=/);
  expect(await savedCharts(theirs)).toHaveLength(1);

  // the same link again: still one saved chart
  await theirs.goto("/");
  await theirs.goto(link);
  await chartReady(theirs);
  await theirs.getByRole("button", { name: s.save }).filter({ visible: true }).click();
  await expect(theirs).toHaveURL(/\/chart\?profile=/);
  expect(await savedCharts(theirs)).toHaveLength(1);

  // a link that was cut short
  await theirs.goto("/");
  await theirs.goto(link.slice(0, -20));
  await expect(theirs.getByRole("heading", { name: s.brokenHeading })).toBeVisible();
  expect(await savedCharts(theirs)).toHaveLength(1);
  await other.close();
});

test("6. the chart image and the PDF download; the PDF has the pages the pop-up says", async ({ page }) => {
  // without a share sheet the pop-up offers plain downloads on every device
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: undefined });
    Object.defineProperty(Navigator.prototype, "canShare", { configurable: true, value: undefined });
  });
  await openSample(page);
  await openShare(page);

  const [image] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: t.chartPage.download.imageButton }).click()]);
  expect(image.suggestedFilename()).toMatch(/^jathag_.*_14081992\.png$/);
  const png = await readFile(await image.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);

  const pages = page.locator("[data-pages]");
  await expect(pages).toContainText(/\d+ pages?/, { timeout: 20_000 });
  const said = Number(/(\d+) pages?/.exec(await pages.innerText())![1]);
  const [report] = await Promise.all([page.waitForEvent("download"), page.locator(".download-pdf-button").click()]);
  expect(report.suggestedFilename()).toMatch(/^jathag_.*_14081992\.pdf$/);
  const pdf = (await readFile(await report.path())).toString("latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(said);
});
