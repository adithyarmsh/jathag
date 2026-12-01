// The chart index (design spec §7.3, D-130): the twelve short sign names with their full names, then the
// planet abbreviations with their names, all from en.json (translatable, D-063). ONE index for South and
// North, D1 and D9. It lives inside the "How to read your chart" guide card (app/guide-card.tsx, D-158),
// FIRST there since step 0.5.5.1, under the guide's own "Signs" and "Planets" headings (no "INDEX"
// eyebrow, D-164 item 6, D-165).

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

/** One part of the index (the signs or the planets): abbreviation 600 ink, name muted, in a grid. */
export function IndexList({ items }: { items: { a: string; n: string }[] }) {
  return (
    <ul className="chart-index-grid">
      {items.map((g) => (
        <li key={g.a}>
          <span className="font-semibold text-ink">{g.a}</span> <span className="text-muted">{g.n}</span>
        </li>
      ))}
    </ul>
  );
}
