// The logo's image files (step 0.8.5.C, D-278, design spec §3.13): made by scripts/logo-images.mjs from
// lib/logo.ts and committed. Here: they exist with the right sizes, icon.svg is the Star from lib/logo.ts on
// the ink tile, the share image has its alt text, and the script's fonts are the pinned files.
import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "../app/manifest";
import en from "../messages/en.json";
import { STAR_PATH } from "./logo";
import { SHARE_IMAGE } from "./site";

const web = join(import.meta.dirname, "..");
const read = (p: string) => readFileSync(join(web, p));

/** Width and height of a PNG (its IHDR chunk). */
function pngSize(buf: Buffer): [number, number] {
  expect(buf.subarray(1, 4).toString("latin1")).toBe("PNG");
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

describe("the logo image files", () => {
  it("icon.svg: the Star in #D4AE5A at 72 % on an ink tile #0F1322 with 22 % corners, and the ownership line", () => {
    const svg = read("app/icon.svg").toString("utf8");
    expect(svg).toContain('viewBox="0 0 120 120"');
    expect(svg).toContain('<rect width="120" height="120" rx="26.4" fill="#0F1322"/>');
    expect(svg).toContain(`<path transform="translate(16.8 16.8) scale(0.72)" fill="#D4AE5A" d="${STAR_PATH}"/>`);
    expect(svg).toContain("© Jathag. All rights reserved. Not covered by the AGPL-3.0.");
  });

  it("apple-icon.png is 180 × 180; the share images are 1200 × 630 and the same picture", () => {
    expect(pngSize(read("app/apple-icon.png"))).toEqual([180, 180]);
    const og = read("app/opengraph-image.png");
    expect(pngSize(og)).toEqual([1200, 630]);
    expect(read("app/twitter-image.png").equals(og)).toBe(true);
  });

  it("alt text of the share image", () => {
    for (const f of ["opengraph-image.alt.txt", "twitter-image.alt.txt"]) expect(read(`app/${f}`).toString("utf8")).toBe("Jathag: Know your chart, not just your sign.");
  });

  it("pages that set their own Open Graph data name the share image too (else they would have none)", () => {
    expect(SHARE_IMAGE).toEqual({ url: "/opengraph-image.png", width: 1200, height: 630, type: "image/png", alt: read("app/opengraph-image.alt.txt").toString("utf8") });
    const pages = ["app/about/metadata.ts", "app/chart/page.tsx", "app/profiles/page.tsx", "components/placeholder-page.tsx"];
    for (const p of pages) expect(read(p).toString("utf8"), p).toMatch(/openGraph: \{[^}]*images: \[SHARE_IMAGE\] \}/);
    // Every other openGraph in the app is the layout's (which gets the file-based image from Next).
    const all = execSync("grep -rl 'openGraph' app components --include=*.ts --include=*.tsx", { cwd: web, encoding: "utf8" }).trim().split("\n").sort();
    expect(all).toEqual(["app/layout.tsx", ...pages].sort());
  });

  it("the web manifest (1.0.1.a, D-314): opens in the browser, the light theme's background, the home page's description", () => {
    const m = manifest();
    expect(m).toMatchObject({ name: "Jathag", short_name: "Jathag", description: en.meta.description, start_url: "/", scope: "/", display: "browser" });
    const tokens = JSON.parse(read("../../docs/design/tokens.json").toString("utf8")) as { color: { tokens: { name: string; value: { light: string } }[] } };
    const bg = tokens.color.tokens.find((x) => x.name === "bg")!.value.light;
    for (const c of [m.background_color, m.theme_color]) expect(c).toBe(bg);
    // each icon file exists with the size it states
    expect(m.icons!.map((i) => [i.src, i.sizes, i.purpose])).toEqual([
      ["/icons/icon-192.png", "192x192", "any"],
      ["/icons/icon-512.png", "512x512", "any"],
      ["/icons/icon-maskable-512.png", "512x512", "maskable"],
    ]);
    for (const i of m.icons!) expect(pngSize(read(`public${i.src}`)).join("x")).toBe(i.sizes);
    // nothing installs or caches the site
    expect(execSync("grep -rlE 'serviceWorker|beforeinstallprompt' app components lib --include=*.ts --include=*.tsx | grep -v '\\.test\\.' || true", { cwd: web, encoding: "utf8" })).toBe("");
  });

  it("running the script again gives the same bytes for every file", () => {
    const files = ["app/icon.svg", "app/apple-icon.png", "app/opengraph-image.png", "app/twitter-image.png", "public/icons/icon-192.png", "public/icons/icon-512.png", "public/icons/icon-maskable-512.png"];
    const out = mkdtempSync(join(tmpdir(), "jathag-logo-"));
    try {
      execFileSync(process.execPath, ["scripts/logo-images.mjs", out], { cwd: web, stdio: "pipe" });
      for (const f of files) expect(readFileSync(join(out, f)).equals(read(f)), f).toBe(true);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 30_000);

  it("the script's fonts are the pinned OFL files (scripts/fonts/README.md)", () => {
    const readme = read("scripts/fonts/README.md").toString("utf8");
    for (const f of ["Fraunces72pt-Regular.ttf", "Fraunces72pt-Italic.ttf"]) {
      const buf = read(`scripts/fonts/${f}`);
      const sha = createHash("sha256").update(buf).digest("hex");
      expect(readme).toContain(`| \`${f}\` | github.com/undercasetype/Fraunces, fonts/ttf (7ccdec3) | ${buf.length} | \`${sha}\` |`);
    }
    expect(existsSync(join(web, "scripts/fonts/OFL-Fraunces.txt"))).toBe(true);
  });
});
