"use client";

// A planet page /planet/<slug> (step 0.5.3, design spec §8, PlanetPage board, D-151): the Lagna or one of
// the nine grahas in one birth chart. A reading page (one column, max 760 px) with the site shell; no
// contents panel. Everything happens in the browser, as on /chart:
// 1. Which birth: "?profile=<id>" (the home form's in-memory hand-off, else the saved profile) or
//    "?sample". Nothing usable → the home page (replacing this entry).
// 2. The result: the one this tab already has (lib/chart-memory.ts: arriving from /chart, or switching
//    planets) or, on a direct load or refresh, one POST /api/chart with exactly the chart page's body.
// 3. The page: back link (to the chart page at the place it was left), the planet dropdown (Lagna first,
//    native select, step 0.5.4, D-154 item 4; a choice replaces this history entry, so Back always returns
//    to the chart), the heading, the one-line nature,
//    the summary sentence, the fact tiles, "What this placement means" (Coming soon), the linked life
//    areas and "<Planet> and your timing". Facts only (D-151 item 5): no reading, no interpretation.
// The title never carries the name or a birth detail ("Saturn in your chart · Jathag").

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { ChartResponse } from "@jathag/api";
import { errorFor } from "@/lib/api-errors";
import { fill } from "@/lib/chart-format";
import { cameFromChart, keepChart, recallChart, sourceKey } from "@/lib/chart-memory";
import { chartOwner, pickBirth, requestFromBirth, type ChartOwner, type ChartSource } from "@/lib/chart-page";
import type { Messages } from "@/lib/i18n";
import { richText } from "@/lib/i18n";
import { listContext } from "@/lib/list-context";
import {
  backLabel,
  chartHrefFor,
  factTiles,
  lifeAreaRows,
  planetHref,
  planetSourceFromUrl,
  planetTiming,
  planetTitle,
  summarySentence,
  type BodyCode,
} from "@/lib/planet-page";
import { TABLE_BODIES } from "@/lib/chart-format";
import type { BirthInputs } from "@/lib/profiles";
import { Button } from "@/components/button";
import { takeHandoff } from "@/components/chart-handoff";
import { InfoPopup } from "@/components/info-popup";
import { Notice } from "@/components/notice";
import { findProfile } from "@/components/profiles-store";
import { Reveal } from "@/components/reveal";
import { Tag } from "@/components/tag";
import { Marker } from "./list-bits";

interface Shown {
  source: ChartSource;
  /** For links: the profile id or the sample. */
  link: { kind: "sample" } | { kind: "profile"; id: string };
  name: string;
  birth: BirthInputs;
}

type Status = { kind: "loading" } | { kind: "error"; message: string | null } | { kind: "ready"; result: ChartResponse };

export function PlanetPage({ t, code }: { t: Messages; code: BodyCode }) {
  const router = useRouter();
  const [shown, setShown] = useState<Shown | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const latest = useRef(0);

  async function calculate(s: Shown) {
    const mine = ++latest.current;
    setStatus({ kind: "loading" });
    const body = requestFromBirth(s.birth, t);
    if (!body) {
      setStatus({ kind: "error", message: t.errors.INVALID_REQUEST });
      return;
    }
    try {
      const res = await fetch("/api/chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (mine !== latest.current) return;
      if (res.ok && data?.chart) {
        keepChart(sourceKey(s.link), s.birth, data as ChartResponse);
        setStatus({ kind: "ready", result: data as ChartResponse });
      } else setStatus({ kind: "error", message: data ? errorFor(data?.error?.code, t.errors).message : null });
    } catch {
      if (mine === latest.current) setStatus({ kind: "error", message: null });
    }
  }

  // Which birth and which result, once the page is in the browser (storage and the address only exist there).
  useEffect(() => {
    const source = planetSourceFromUrl(window.location.search);
    const picked = pickBirth(source, { handoff: takeHandoff, profile: findProfile });
    if (!source || !picked) {
      router.replace("/");
      return;
    }
    const link = source.kind === "sample" ? ({ kind: "sample" } as const) : ({ kind: "profile", id: picked.id ?? source.id } as const);
    const next: Shown = { source, link, name: picked.name, birth: picked.birth };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read from the address and storage, which only exist in the browser
    setShown(next);
    const result = picked.result ?? recallChart(sourceKey(link), picked.birth);
    if (result) {
      latest.current++;
      keepChart(sourceKey(link), picked.birth, result);
      setStatus({ kind: "ready", result });
    } else void calculate(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per page
  }, []);

  const owner = shown ? chartOwner(shown.source, shown.name, t.profiles.defaultName) : null;

  // The tab title: "Saturn in your chart · Jathag" ("… in the sample chart" for the sample); kept after
  // Next.js writes the page's default title on an in-app move.
  const title = shown ? planetTitle(code, shown.source.kind === "sample", t) : null;
  useEffect(() => {
    if (!title) return;
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => mo.disconnect();
  }, [title]);

  const ready = status.kind === "ready" ? status.result : null;
  const ctx = useMemo(() => (ready ? listContext(ready, t) : null), [ready, t]);
  const p = t.planetPage;

  /** Back to the chart: a step back in the history when this tab came from it (same place), else a link. */
  function back(e: MouseEvent<HTMLAnchorElement>) {
    if (!shown || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (cameFromChart(sourceKey(shown.link))) {
      e.preventDefault();
      router.back();
    }
  }

  return (
    <main className="mx-auto w-full max-w-[808px] flex-1 px-4 pt-4 pb-16 sm:px-6 lg:pt-6">
      <noscript>
        <p className="card-outer p-4 text-[15px]">{t.chartPage.noScript}</p>
      </noscript>

      {shown && owner && (
        <>
          <Link href={chartHrefFor(shown.link)} onClick={back} className="back-link">
            <span aria-hidden="true">←</span> {backLabel(owner, t)}
          </Link>
          <div className="mt-3">
            <label htmlFor="planet-select" className="field-label">
              {p.planetSelect}
            </label>
            <span className="select-wrap planet-select mt-1">
              <select
                id="planet-select"
                value={code}
                onChange={(e) => router.replace(planetHref(e.target.value as BodyCode, shown.link))}
                className="form-input form-select planet-select-control"
              >
                {TABLE_BODIES.map((c) => (
                  <option key={c} value={c}>
                    {t.chart.bodies[c]}
                  </option>
                ))}
              </select>
            </span>
          </div>
        </>
      )}

      {/* State B: calculating (spec §6.12) */}
      <div aria-live="polite">
        {status.kind === "loading" && shown && (
          <div className="card-outer mt-6 p-4 lg:p-6">
            <p className="text-[15px] leading-6 font-semibold">{t.form.calculating.title}</p>
            <div className="busy-bar mt-2" />
            <p className="field-hint mt-2">{t.form.calculating.text}</p>
          </div>
        )}
      </div>
      {/* State C: the calculator could not be reached (or answered with an error) */}
      <div role="alert">
        {status.kind === "error" && shown && (
          <div className="card-outer mt-6 p-4 lg:p-6">
            <p className="text-[15px] leading-6 font-semibold">{status.message ?? t.form.unreachable.title}</p>
            {!status.message && <p className="field-hint mt-1">{t.chartPage.unreachableText}</p>}
            <Button variant="quiet" className="mt-3" onClick={() => void calculate(shown)}>
              {t.form.unreachable.retry}
            </Button>
          </div>
        )}
      </div>

      {ready && ctx && shown && owner && (
        <PlanetBody code={code} ctx={ctx} owner={owner} link={shown.link} t={t} />
      )}
    </main>
  );
}

export function PlanetBody({
  code,
  ctx,
  owner,
  link,
  t,
}: {
  code: BodyCode;
  ctx: ReturnType<typeof listContext>;
  owner: ChartOwner;
  link: Shown["link"];
  t: Messages;
}) {
  const p = t.planetPage;
  const chart = ctx.result.chart;
  const name = t.chart.bodies[code];
  const tiles = factTiles(code, chart, t);
  const areas = lifeAreaRows(code, ctx);
  const timing = planetTiming(code, ctx);
  const bold = (part: string, key: number) => (
    <strong key={key} className="font-semibold">
      {part}
    </strong>
  );

  return (
    <>
      <Reveal as="section" labelledBy="planet-title" className="mt-8">
        <p className="type-label">{code === "La" ? p.eyebrowLagna : p.eyebrow}</p>
        <h1 id="planet-title" className="type-h1 mt-2">
          {name} <span className="planet-other-name">{p.otherNames[code]}</span>
        </h1>
        <p className="type-body-lg mt-3">{p.natures[code]}</p>
        <Notice className="mt-5 text-[15px] leading-6">{richText(summarySentence(code, chart, owner, t), bold)}</Notice>

        <h2 className="sr-only">{p.factsLabel}</h2>
        <ul className="planet-facts mt-5">
          {tiles.map((f) => {
            const info = f.info ? p.info[f.info] : null;
            return (
              <li key={f.key} className="fact-tile" data-fact={f.key}>
                <div className="flex items-start justify-between gap-1">
                  <div className={`min-w-0 pt-2.5 pb-0.5 ${info ? "" : "pr-3.5"}`}>
                    <p className="text-[12px] leading-4 font-semibold tracking-[0.06em] text-muted uppercase">{f.label}</p>
                    <p className="mt-1 font-display text-[18px] leading-6 break-words">
                      {f.link ? (
                        <Link href={planetHref(f.link, link)} replace className="inline-link">
                          {f.value}
                        </Link>
                      ) : (
                        f.value
                      )}
                    </p>
                    {f.sub && <p className="mt-1 text-[13px] leading-5 text-muted">{f.sub}</p>}
                    {f.sub2 && <p className="mt-0.5 text-[13px] leading-5 text-muted">{f.sub2}</p>}
                  </div>
                  {info && <InfoPopup label={info.label} title={info.title} body={info.body} more={info.more} align="end" />}
                </div>
              </li>
            );
          })}
        </ul>
      </Reveal>

      <Reveal as="section" labelledBy="planet-meaning" className="card-outer mt-8 p-4 lg:p-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="planet-meaning" className="type-h3">
            {p.meaning.heading}
          </h2>
          <Tag kind="soon">{t.pages.placeholder.comingSoon}</Tag>
        </div>
        <p className="mt-2 text-[15px] leading-6 text-muted">{code === "La" ? p.meaning.textLagna : fill(p.meaning.text, { planet: name })}</p>
      </Reveal>

      {code !== "La" && (
        <Reveal as="section" labelledBy="planet-areas" className="card-outer mt-8 p-4 lg:p-6">
          <h2 id="planet-areas" className="type-h3">
            {fill(p.lifeAreas.heading, { planet: name })}
          </h2>
          {areas.length ? (
            <ul className="planet-areas mt-3">
              {areas.map((a) => (
                <li key={a.area} className="planet-area">
                  <p className="text-[15px] leading-6 font-semibold">{a.name}</p>
                  <p className="text-[14px] leading-[22px] text-muted">{a.reason}</p>
                  {a.note && <p className="mt-0.5 text-[13px] leading-5 text-muted italic">{a.note}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[15px] leading-6 text-muted">{fill(p.lifeAreas.none, { planet: name })}</p>
          )}
        </Reveal>
      )}

      {timing && (
        <Reveal as="section" labelledBy="planet-timing" className="card-outer mt-8 p-4 lg:p-6">
          <h2 id="planet-timing" className="type-h3">
            {fill(p.timing.heading, { planet: name })}
          </h2>
          <p className="mt-1 text-[13px] leading-5 text-muted">{fill(t.lists.clockPointer, { offset: ctx.offset })}</p>
          <div className="planet-timing mt-4">
            {timing.maha && (
              <div className="tier tier-1 planet-timing-block" data-timing="maha">
                <h3 className="tier-label sub-heading">
                  {fill(t.lists.tierLabel, { term: t.lists.termsTitle.mahadasha, level: t.lists.levels.mahadasha })}
                </h3>
                <p className="tier-lord mt-1">{timing.maha.name}</p>
                <p className="mt-1 text-[15px] leading-6">
                  {timing.maha.text}
                  {timing.maha.state === "now" && (
                    <>
                      {" "}
                      <Marker strong>{p.timing.now}</Marker>
                    </>
                  )}
                  {timing.maha.beganBeforeBirth && (
                    <>
                      {" "}
                      <Marker>{t.lists.beganBeforeBirth}</Marker>
                    </>
                  )}
                </p>
              </div>
            )}
            <div className="tier tier-2 planet-timing-block" data-timing="antar">
              <h3 className="tier-label sub-heading">
                {fill(t.lists.tierLabel, { term: t.lists.termsTitle.antardasha, level: t.lists.levels.antardasha })}
              </h3>
              {timing.antar ? (
                <>
                  <p className="mt-2 text-[15px] leading-6 font-semibold">{timing.antar.name}</p>
                  <p className="text-[15px] leading-6 tabular-nums">
                    {timing.antar.text}
                    {timing.antar.now && (
                      <>
                        {" "}
                        <Marker strong>{p.timing.now}</Marker>
                      </>
                    )}
                    {timing.antar.beganBeforeBirth && (
                      <>
                        {" "}
                        <Marker>{t.lists.beganBeforeBirth}</Marker>
                      </>
                    )}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[15px] leading-6">{timing.antarNone}</p>
              )}
            </div>
            <div className="planet-timing-block" data-timing="sky">
              <h3 className="type-label sub-heading">{p.timing.skyHeading}</h3>
              <p className="mt-2 text-[15px] leading-6">{timing.sky}</p>
            </div>
            {timing.sadeSati && (
              <div className="planet-timing-block" data-timing="sade-sati">
                <h3 className="type-label sub-heading">{p.timing.sadeSatiHeading}</h3>
                <p className="mt-2 text-[15px] leading-6">{timing.sadeSati}</p>
                <Link href={chartHrefFor(link, "sade-sati")} className="jump-row mt-3">
                  <span>{p.timing.sadeSatiLink}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
            {timing.nextChange && (
              <div className="planet-timing-block" data-timing="sign-change">
                <h3 className="type-label sub-heading">{p.timing.changeHeading}</h3>
                {timing.nextChange === "none" ? (
                  <p className="mt-2 text-[15px] leading-6">{p.timing.changeNone}</p>
                ) : (
                  <p className="dated-row mt-2 text-[15px] leading-6">
                    <span className="dated-row-date">{timing.nextChange.date}</span>
                    <span>{timing.nextChange.text}</span>
                  </p>
                )}
                <Link href={chartHrefFor(link, "transits")} className="jump-row mt-3">
                  <span>{p.timing.changeLink}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </div>
        </Reveal>
      )}
    </>
  );
}
