// "Sky right now" (step 0.9.8, D-292, FR-HOME-08, design spec §5.5): under the hero intro from 1024 px only
// (hidden on phones and tablets by CSS). The Moon's nakshatra and today's tithi with a Moon-phase drawing,
// Saturn and Jupiter with their sign and the date of their next sign change (IST), and the closing line.
// Values from the server (lib/home-sample.ts); no script of its own. The teal dot pulses slowly (CSS) and
// is still with reduced motion. Not rendered at all when the values could not be worked out.

import type { Messages } from "@/lib/i18n";
import type { SkyView } from "@/lib/home-sample";
import { moonPhasePath } from "@/lib/moon-phase";

export function SkyNow({ sky, t }: { sky: SkyView; t: Messages }) {
  const s = t.home.sky;
  return (
    <section aria-labelledby="sky-now-title" className="sky-now">
      <div className="sky-now-top">
        <span className="sky-now-dot" aria-hidden="true" />
        <h2 id="sky-now-title" className="sky-now-label">
          {s.label}
        </h2>
      </div>
      <div className="sky-now-moon">
        <svg aria-hidden="true" focusable="false" width="64" height="64" viewBox="0 0 64 64" className="sky-now-phase">
          <circle cx="32" cy="32" r="28" className="sky-now-disc" />
          <path d={moonPhasePath(sky.phase, 32, 28)} className="sky-now-lit" />
          <circle cx="32" cy="32" r="28" className="sky-now-rim" />
        </svg>
        <div className="sky-now-words">
          <p className="sky-now-title">{sky.moon}</p>
          <p className="sky-now-tithi">{sky.tithi}</p>
        </div>
      </div>
      <ul className="sky-now-planets">
        {sky.planets.map((p) => (
          <li key={p.name}>
            <span>
              <strong>{p.name}</strong> {p.sign}
            </span>
            <span className="sky-now-until">{p.until}</span>
          </li>
        ))}
      </ul>
      <p className="sky-now-line">{s.line}</p>
    </section>
  );
}
