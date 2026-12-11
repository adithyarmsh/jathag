// The questions section's panel "From the sample chart" (step 0.9.8, D-292, design spec §5.5): from 1024 px
// only (CSS), decorative (aria-hidden: the same facts are on /chart?sample). Three overlapping cards, Right
// now (the sample's running periods now, each name in its tier colour, with a progress bar), Your birth day
// (the sample's Panchanga) and Sade Sati (its status now). They slide up into place once, then float all
// the time on CSS paths: Right now on its own 9 s path, Your birth day and Sade Sati on ONE shared 10 s
// rhythm moving in opposite directions, so they drift apart and neither covers the other's text. Still
// with reduced motion. Values from lib/home-sample.ts; no script.

import type { PanelView } from "@/lib/home-sample";
import type { Messages } from "@/lib/i18n";

const TIER = { mahadasha: 1, antardasha: 2, pratyantardasha: 3 } as const;

export function SamplePanel({ v, t }: { v: PanelView; t: Messages }) {
  const p = t.home.panel;
  const ss = v.sadeSati;
  return (
    <div className="sample-panel" aria-hidden="true">
      <span className="sample-panel-label">{p.label}</span>

      <div className="float-card float-now">
        <span className="float-eyebrow">{p.rightNow}</span>
        {v.tiers.map((x) => (
          <div key={x.level} className={`float-tier tier-${TIER[x.level]}`}>
            <div className="float-tier-row">
              <span className="float-tier-name">{x.name}</span>
              <span className="float-muted">{x.until}</span>
            </div>
            <div className="float-track">
              <div className="float-fill" style={{ width: `${x.percent}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="float-card float-birth">
        <span className="float-eyebrow">{p.birthDay}</span>
        <span className="float-tithi">{v.birthDay.tithi}</span>
        <span className="float-muted">{v.birthDay.line}</span>
        <div className="float-pills">
          <span className="float-pill tile-2">{v.birthDay.nakshatra}</span>
          {v.birthDay.month && <span className="float-pill tile-3">{v.birthDay.month}</span>}
        </div>
      </div>

      <div className="float-card float-sade">
        <div className="float-sade-head">
          <span className="float-eyebrow">{p.sadeSati}</span>
          {ss.kind === "now" && <span className="float-chip">{p.now}</span>}
        </div>
        {ss.kind === "now" ? (
          <>
            <span className="float-sade-detail">{ss.detail}</span>
            <div className="float-phases">
              {ss.shares.map((share, i) => (
                <span key={i} className="float-phase" data-current={i === ss.current || undefined} style={{ flexGrow: share }} />
              ))}
              <span className="float-today" style={{ left: `${(ss.today * 100).toFixed(1)}%` }} />
            </div>
            <div className="float-phase-names">
              {(["rising", "peak", "setting"] as const).map((ph, i) => (
                <span key={ph} style={{ flexGrow: ss.shares[i] }}>
                  {t.lists.sadeSati.phases[ph]}
                </span>
              ))}
            </div>
          </>
        ) : (
          <span className="float-sade-detail">{ss.text}</span>
        )}
      </div>
    </div>
  );
}
