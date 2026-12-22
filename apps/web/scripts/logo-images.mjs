// The Jathag logo (the shapes in lib/logo.ts and the logo image files this script makes) is © Jathag.
// All rights reserved. Not covered by the AGPL-3.0; see README, Licence.
//
// Makes the logo's image files (step 0.8.5.C, D-278, design spec §3.13) from the ONE copy of the shapes,
// apps/web/lib/logo.ts:
//   app/icon.svg               tab icon: the Star (#D4AE5A) at 72 % on an ink tile (#0F1322), corners 22 %
//   app/apple-icon.png         180 × 180 home-screen icon: full ink square, the Star at 72 % (iOS rounds it)
//   app/opengraph-image.png    1200 × 630 share preview (Open Graph), with opengraph-image.alt.txt
//   app/twitter-image.png      the same picture for the Twitter / X card, with twitter-image.alt.txt
//   public/icons/icon-192.png, icon-512.png, icon-maskable-512.png
//                              the web manifest's icons (app/manifest.ts, step 1.0.1.a, D-314): the Mark at
//                              72 % on a full ink square; the maskable one at 56 %, so the whole Mark stays
//                              inside the safe zone (the middle circle, 80 % across) whatever shape a phone cuts
// They are static files committed to the repository: nothing is drawn when a page is asked for.
//
// Run from the repository root after the logo or the share text changes:  node apps/web/scripts/logo-images.mjs
// Re-running with nothing changed writes the same bytes (lib/logo-images.test.ts checks the files exist,
// have the right sizes and that icon.svg is what this script makes).
//
// The PNGs are drawn by next/og (Satori + resvg), which ships inside Next.js: no extra package. Fonts:
// Fraunces 72pt Regular and Italic (scripts/fonts/, SIL OFL 1.1, from github.com/undercasetype/Fraunces,
// fonts/ttf at 7ccdec3) and Figtree Regular (public/pdf-fonts/, the PDF's copy). Checksums in scripts/fonts/README.md.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import { LOGO_GRID, MARK_PATH, MARK_DOTS, DOT_R, STAR_PATH } from "../lib/logo.ts";

const web = fileURLToPath(new URL("../", import.meta.url));
// Where the files go: the web app itself, or a folder given on the command line (the test compares the two).
const out = process.argv[2] ? `${process.argv[2].replace(/\/$/, "")}/` : web;
const app = `${out}app/`;
mkdirSync(app, { recursive: true });

const INK = "#0F1322";
const GOLD = "#D4AE5A";
const TEXT = "#EDE8DC";
const MUTED = "#A9ADBD";

/** The share image's words (spec §3.13): the home page's tagline and the site's name. */
const TAGLINE = ["Know your chart, ", "not just your sign."];
const SITE = "jathag.com";
const ALT = "Jathag: Know your chart, not just your sign.";

const font = (path) => readFileSync(`${web}${path}`);
const FONTS = [
  { name: "Fraunces", data: font("scripts/fonts/Fraunces72pt-Regular.ttf"), weight: 400, style: "normal" },
  { name: "Fraunces", data: font("scripts/fonts/Fraunces72pt-Italic.ttf"), weight: 400, style: "italic" },
  { name: "Figtree", data: font("public/pdf-fonts/Figtree-Regular.ttf"), weight: 400, style: "normal" },
];

/** The Star on its tile as SVG text (the tab icon; also the home-screen icon's drawing). */
function starTileSvg({ size, radius }) {
  const k = 0.72;
  const off = (LOGO_GRID * (1 - k)) / 2;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_GRID} ${LOGO_GRID}" width="${size}" height="${size}">`,
    `<!-- The Jathag logo. © Jathag. All rights reserved. Not covered by the AGPL-3.0. Made by apps/web/scripts/logo-images.mjs. -->`,
    `<rect width="${LOGO_GRID}" height="${LOGO_GRID}"${radius ? ` rx="${radius}"` : ""} fill="${INK}"/>`,
    `<path transform="translate(${off} ${off}) scale(${k})" fill="${GOLD}" d="${STAR_PATH}"/>`,
    `</svg>`,
    "",
  ].join("\n");
}

/** The Mark as a Satori element. */
function mark(size) {
  return h(
    "svg",
    { width: size, height: size, viewBox: `0 0 ${LOGO_GRID} ${LOGO_GRID}`, fill: GOLD },
    h("path", { d: MARK_PATH }),
    ...MARK_DOTS.map(([cx, cy]) => h("circle", { cx, cy, r: DOT_R })),
  );
}

async function png(element, width, height) {
  const res = new ImageResponse(element, { width, height, fonts: FONTS });
  return Buffer.from(await res.arrayBuffer());
}

// Tab icon: the tile's corners are 22 % of its side.
writeFileSync(`${app}icon.svg`, starTileSvg({ size: LOGO_GRID, radius: LOGO_GRID * 0.22 }));

// Home-screen icon: a full square (iOS rounds the corners itself).
const appleSvg = starTileSvg({ size: 180, radius: 0 });
writeFileSync(
  `${app}apple-icon.png`,
  await png(h("img", { src: `data:image/svg+xml;base64,${Buffer.from(appleSvg).toString("base64")}`, width: 180, height: 180 }), 180, 180),
);

// The web manifest's icons: the Mark (20 px and up, spec §3.13) on a full ink square.
const icons = `${out}public/icons/`;
mkdirSync(icons, { recursive: true });
const markTile = (size, share) =>
  png(
    h("div", { style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: INK } }, mark(Math.round(size * share))),
    size,
    size,
  );
writeFileSync(`${icons}icon-192.png`, await markTile(192, 0.72));
writeFileSync(`${icons}icon-512.png`, await markTile(512, 0.72));
writeFileSync(`${icons}icon-maskable-512.png`, await markTile(512, 0.56));

// Share image: everything centred top to bottom, so a square crop still shows the Mark and the name.
const line = (size, extra = {}) => ({ display: "flex", fontSize: size, lineHeight: 1, ...extra });
const share = await png(
  h(
    "div",
    { style: { width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: INK } },
    mark(150),
    h("div", { style: line(84, { marginTop: 30, fontFamily: "Fraunces", color: GOLD }) }, "Jathag"),
    h(
      "div",
      { style: line(34, { marginTop: 26, fontFamily: "Fraunces", color: TEXT }) },
      h("span", { style: { whiteSpace: "pre" } }, TAGLINE[0]),
      h("span", { style: { fontStyle: "italic", color: GOLD } }, TAGLINE[1]),
    ),
    h("div", { style: line(22, { marginTop: 34, fontFamily: "Figtree", color: MUTED }) }, SITE),
  ),
  1200,
  630,
);
for (const name of ["opengraph-image", "twitter-image"]) {
  writeFileSync(`${app}${name}.png`, share);
  writeFileSync(`${app}${name}.alt.txt`, ALT);
}

console.log("Wrote app/icon.svg, app/apple-icon.png, app/opengraph-image.png, app/twitter-image.png (+ .alt.txt), public/icons/ (3).");
