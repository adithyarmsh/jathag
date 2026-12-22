"use client";

// The Settings page /settings (step 0.8.2, D-294, D-295, FR-SET-02, design spec §12; canvas boards
// SettingsDesktop, SettingsDesktopAdv, SettingsPhoneDark, SettingsNonDefault). One column, at most 720 px.
//
// Card 1: Birth chart format (the SAME remembered chartStyle as the birth form and the chart page's
// switch, components/chart-style-store.ts), Time format (0.9.7a2.2, components/time-format-store.ts), Theme (components/theme-store.ts, D-181) and the "Show
// advanced options" row: one button for the whole row with a gold chevron. Card 2 "ADVANCED" (only while
// open): Lahiri, Mean node, Whole sign as fixed values with "(default)", and the dasha year as three
// radio cards. Whether it is open is never remembered: each visit starts closed, unless a calculation
// setting is not its default, then it starts open.
//
// Every choice is saved in this browser at once (no Save button). "Reset all settings" asks first in an
// inline box ("Keep them" focused first; Esc or a click outside keeps them); Reset puts every calculation
// setting back to its default (today: the dasha year) and closes Card 2. It never touches the theme, the
// chart format, the time format or saved charts. No "checked / not checked" words on this page (D-295).

import { useEffect, useId, useRef, useState } from "react";
import type { Messages } from "@/lib/i18n";
import { allDefault, DASHA_YEARS, DEFAULT_DASHA_YEAR, type DashaYear } from "@/lib/calc-settings";
import type { ChartStyle } from "@/lib/chart-style";
import type { ThemeChoice } from "@/lib/theme";
import { Button } from "@/components/button";
import { currentDashaYear, resetAllCalcSettings, setDashaYear, useDashaYear } from "@/components/calc-settings-store";
import { setChartStyle, useChartStyle } from "@/components/chart-style-store";
import { setThemeChoice, useThemeChoice } from "@/components/theme-store";
import { setTimeFormat, useTimeFormat } from "@/components/time-format-store";
import type { TimeFormat } from "@/lib/time-format";
import { Toggle } from "@/components/toggle";
import { useEarlyChecked } from "@/components/use-early-input";

export interface SettingsPageTexts {
  page: Messages["pages"]["settings"];
  s: Messages["settingsPage"];
  theme: Messages["header"]["theme"];
}

/** A label (Fraunces 19) with its hint (13 px muted); `hintId` lets the control name it. */
function RowLabel({ label, hint, labelId, hintId }: { label: string; hint?: string; labelId?: string; hintId?: string }) {
  return (
    <div className="min-w-0">
      <p id={labelId} className="settings-label">
        {label}
      </p>
      {hint && (
        <p id={hintId} className="settings-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SettingsPage({ t }: { t: SettingsPageTexts }) {
  const s = t.s;
  const style = useChartStyle();
  const theme = useThemeChoice();
  const timeFormat = useTimeFormat();
  const dashaYear = useDashaYear();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  /** The chevron turns only after the visitor's own click: opened by itself on arrival, it is up at once. */
  const [turned, setTurned] = useState(false);
  const ids = { format: useId(), formatHint: useId(), time: useId(), timeHint: useId(), adv: useId(), year: useId(), yearHint: useId(), reset: useId(), resetText: useId() };
  const resetButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // A visit starts closed, unless a calculation setting is not its default (read once, in the browser).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the stored setting only exists in the browser
    if (!allDefault({ dashaYear: currentDashaYear() })) setOpen(true);
  }, []);

  // The reset box: "Keep them" first; Esc or a click outside keeps them.
  useEffect(() => {
    if (!asking) return;
    keepButton.current?.focus();
    const keep = () => {
      setAsking(false);
      resetButton.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        keep();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node) && !resetButton.current?.contains(e.target as Node)) setAsking(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [asking]);

  // The card is closed until this code runs, so nothing in it can be chosen before; an old choice the
  // browser itself brings back on a reload gives way to the stored setting (D-316).
  const years = useRef<HTMLFieldSetElement>(null);
  useEarlyChecked(years, (el) => el.value === dashaYear, (el) => setDashaYear(el.value as DashaYear));

  function reset() {
    resetAllCalcSettings();
    setOpen(false);
    setAsking(false);
    resetButton.current?.focus();
  }

  const yearLabel = (y: DashaYear) => s.dashaYear.choices[y];

  return (
    <main className="settings-main mx-auto w-full max-w-[752px] flex-1 px-4 pt-[22px] pb-11 sm:px-4 lg:pt-8 lg:pb-16">
      <header className="settings-head">
        <p className="type-label">{t.page.eyebrow}</p>
        <h1 className="settings-title">{t.page.heading}</h1>
        <p className="settings-saved">{s.saved}</p>
      </header>

      <section className="settings-card card-outer" aria-label={s.cardLabel} data-settings-card="main">
        <div className="settings-row">
          <RowLabel label={s.chartFormat.label} hint={s.chartFormat.hint} labelId={ids.format} hintId={ids.formatHint} />
          <Toggle<ChartStyle>
            label={s.chartFormat.label}
            describedBy={ids.formatHint}
            value={style}
            onChange={setChartStyle}
            options={[
              { value: "south", label: s.chartFormat.south },
              { value: "north", label: s.chartFormat.north },
            ]}
          />
        </div>
        {/* Time format (0.9.7a2.2, FR-SET-05): a display preference, no "(default)" mark, kept by Reset */}
        <div className="settings-row">
          <RowLabel label={s.timeFormat.label} hint={s.timeFormat.hint} labelId={ids.time} hintId={ids.timeHint} />
          <Toggle<TimeFormat>
            label={s.timeFormat.label}
            describedBy={ids.timeHint}
            value={timeFormat}
            onChange={setTimeFormat}
            options={[
              { value: "12", label: s.timeFormat.h12 },
              { value: "24", label: s.timeFormat.h24 },
            ]}
          />
        </div>
        <div className="settings-row">
          <RowLabel label={t.theme.label} />
          <Toggle<ThemeChoice>
            label={t.theme.label}
            value={theme}
            onChange={setThemeChoice}
            options={[
              { value: "light", label: t.theme.light },
              { value: "dark", label: t.theme.dark },
              { value: "system", label: t.theme.system },
            ]}
          />
        </div>
        <div className="settings-row settings-row-button">
          <button type="button" className="settings-adv-row" aria-expanded={open} aria-controls={ids.adv} onClick={() => {
              setTurned(true);
              setOpen((o) => !o);
            }} data-advanced-row="">
            <span className="min-w-0 text-left">
              <span className="settings-label block">{s.advanced.button}</span>
              <span className="settings-hint block">{s.advanced.hint}</span>
            </span>
            <svg aria-hidden="true" viewBox="0 0 16 16" className={`settings-chevron${open ? " settings-chevron-open" : ""}${turned ? "" : " settings-chevron-still"}`}>
              <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </section>

      <section id={ids.adv} className="settings-card card-outer" aria-labelledby={`${ids.adv}-h`} hidden={!open} data-settings-card="advanced">
        <h2 id={`${ids.adv}-h`} className="settings-eyebrow">
          {s.advanced.eyebrow}
        </h2>
        <dl className="settings-fixed">
          {(
            [
              [s.advanced.ayanamsa, s.advanced.ayanamsaValue, s.advanced.ayanamsaHint],
              [s.advanced.node, s.advanced.nodeValue, s.advanced.nodeHint],
              [s.advanced.houses, s.advanced.housesValue, s.advanced.housesHint],
            ] as const
          ).map(([label, value, hint]) => (
            <div key={label} className="settings-row" data-fixed-row="">
              <dt className="min-w-0">
                <span className="settings-label block">{label}</span>
                <span className="settings-hint block">{hint}</span>
              </dt>
              <dd className="settings-value">
                {value}
                <span className="settings-default">{s.default}</span>
              </dd>
            </div>
          ))}
        </dl>
        <fieldset ref={years} className="settings-row settings-year" aria-describedby={ids.yearHint}>
          <legend className="sr-only">{s.dashaYear.label}</legend>
          <div aria-hidden="true">
            <RowLabel label={s.dashaYear.label} hint={s.dashaYear.hint} />
          </div>
          <p id={ids.yearHint} className="sr-only">
            {s.dashaYear.hint}
          </p>
          <div className="settings-radios">
            {DASHA_YEARS.map((y) => (
              <label key={y} className="radio-card settings-radio">
                <input type="radio" name={ids.year} value={y} checked={dashaYear === y} onChange={() => setDashaYear(y)} />
                <span>
                  <span className="settings-radio-text">{yearLabel(y)}</span>
                  {y === DEFAULT_DASHA_YEAR && <span className="settings-default">{s.default}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <div className="settings-reset">
        <Button ref={resetButton} variant="quiet" onClick={() => setAsking((a) => !a)} aria-expanded={asking} aria-controls={ids.reset} data-reset-button="">
          {s.reset.button}
        </Button>
        {asking && (
          <div ref={box} id={ids.reset} className="settings-reset-box" role="group" aria-labelledby={`${ids.reset}-h`} aria-describedby={ids.resetText} data-reset-box="">
            <p id={`${ids.reset}-h`} className="settings-reset-title">
              {s.reset.title}
            </p>
            <p id={ids.resetText} className="settings-reset-text">
              {s.reset.text}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button ref={keepButton} variant="primary" onClick={() => {
                setAsking(false);
                resetButton.current?.focus();
              }} data-reset-keep="">
                {s.reset.keep}
              </Button>
              <Button variant="quiet" onClick={reset} data-reset-confirm="">
                {s.reset.confirm}
              </Button>
            </div>
          </div>
        )}
      </div>

      <p className="settings-last">{s.lastLine}</p>
    </main>
  );
}
