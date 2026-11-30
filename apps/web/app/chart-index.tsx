// The chart index (design spec §7.3, D-130): eyebrow "INDEX", the twelve short sign names with their full
// names, then (with clear space between the two parts) the planet abbreviations with their names, all
// from en.json (translatable, D-063). ONE index for South and North, D1 and D9. Since step 0.5.5 (D-158)
// it lives inside the "How to read your chart" guide card (app/guide-card.tsx); the small "Index" button
// of 0.5.2.1 and its floating card / bottom panel are gone.

import type { Messages } from "@/lib/i18n";
import { TABLE_BODIES } from "@/lib/chart-format";

export function indexEntries(t: Messages["chart"]) {
  const signs = t.signsShort.map((a, i) => ({ a, n: t.signs[i]! }));
  const planets = [
    ...TABLE_BODIES.map((code) => ({ a: t.abbreviations[code], n: code === "La" ? t.index.lagna : t.bodies[code] })),
    { a: t.southChart.retrogradeMark, n: t.index.retrograde },
  ];
  return { signs, planets };
}

/** The index itself: Signs, then Planets after a clear gap. */
export function IndexContent({ t, titleId, title }: { t: Messages["chart"]; titleId: string; title?: "h2" | "p" }) {
  const { signs, planets } = indexEntries(t);
  const Title = title ?? "p";
  const list = (items: { a: string; n: string }[]) => (
    <ul className="chart-index-grid">
      {items.map((g) => (
        <li key={g.a}>
          <span className="font-semibold text-ink">{g.a}</span> <span className="text-muted">{g.n}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <Title id={titleId} className="index-eyebrow">
        {t.index.eyebrow}
      </Title>
      <div className="chart-index-part">
        <p className="chart-index-heading sub-heading">{t.index.signs}</p>
        {list(signs)}
      </div>
      <div className="chart-index-part chart-index-planets">
        <p className="chart-index-heading sub-heading">{t.index.planets}</p>
        {list(planets)}
      </div>
    </>
  );
}
