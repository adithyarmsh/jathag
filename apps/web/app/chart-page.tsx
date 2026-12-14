"use client";

// The chart page /chart (step 0.5.1, design spec §6, D-138). Everything here happens in the browser: the
// birth comes from this browser's saved profile (only its id is in the address) or, for "?sample", the
// made-up reference birth R01 (never saved).
//
// 1. Which birth (lib/chart-page.ts chartSourceFromUrl): "?profile=<id>" → the home form's in-memory
//    hand-off for that id (components/chart-handoff.ts; also works when storage is blocked), else the
//    saved profile. Nothing usable (no id, an unknown id, unreadable storage) → the home page, replacing
//    this entry so Back does not loop.
// 2. The result: the hand-off's when the form just calculated it (no second request), else one POST
//    /api/chart with the same body the form builds (lib/chart-page.ts requestFromBirth). State B while
//    waiting, state C ("We couldn't reach the calculator" + Try again) when it fails.
// 3. The page: details bar (name, details, coordinates on desktop, "Edit details"; the sample has "Make
//    your own chart" instead, which opens the Saved profiles "New chart" pop-up since 0.6.3.3, D-188); "Edit details" opens that same pop-up
//    since 0.6.3.4 (D-213: the SAME form component as the home page, filled with the profile; no longer in
//    place under the bar), the contents panel and the seven sections in the D-129 order with star dividers.
//    Edit: a successful "Update chart" has already saved the same profile; the page shows the new result,
//    closes the pop-up and goes back to the top of the chart. ✕, Esc or a click outside close it unchanged
//    (what was typed is kept while the page is open).
// 4. A received chart link (step 0.8.7a, D-284, FR-DL-09, FR-DL-10): "/chart#v1.<code>" carries the chart
//    in the fragment (lib/share-link.ts). It is read and checked here; a link that cannot be read shows
//    "This link doesn't work" and asks the calculator nothing. A good one is calculated like any chart
//    (the chart style is the viewer's own) and shown with the "Shared chart" tag and "Save to my charts"
//    in place of "Edit details". NOTHING is saved until that is pressed; then it becomes an ordinary saved
//    chart (an identical saved chart is used instead of a duplicate), the toast "Saved to your charts."
//    shows, and the address becomes its own "?profile=<id>" (replacing this entry, no Back step). The
//    fragment stays while it is a received chart, so a reload shows it again; section jumps leave it.
// 5. Phones (< 640 px, step 0.9.7b.2, D-309, D-310, spec §6.14): the sections are TABS. Only the shown tab's
//    section is drawn (TabPane; CSS hides the others below 640 px, so wider windows keep the long page and a
//    resize across 640 px needs nothing), the section bar's current pill is that tab, and every tab but the
//    last ends in "Next: {section} ›". A tab change never touches the address (a received chart's link is
//    in the fragment): it adds a history entry with the tab in its state (lib/phone-tabs.ts), so Back walks
//    back through the tabs and then leaves; a reload opens the Chart tab; "#<section>" on arrival opens its
//    tab (replacing the entry). Cards push their own entries on top (card-host.tsx keeps the tab in them),
//    so Back closes a card before it changes the tab.
// The title is set here ("Meera's chart · Jathag"); no birth detail is ever in the title or the address.
// The result stays in this tab's memory (lib/chart-memory.ts), so coming back to this page within 30
// minutes in the same tab (e.g. from "Your charts") needs no new request. The frosted house and guide cards (app/card-host.tsx, step 0.5.5) are opened from the drawn
// chart, the guide link and the planet table's names; the planet pages of 0.5.3 are gone (D-158).

import { useTimeFormat } from "@/components/time-format-store";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { ChartResponse } from "@jathag/api";
import { chartPageMessage, readChartAnswer } from "@/lib/api-errors";
import {
  birthPlaceLabel,
  chartDateTime,
  chartHeading,
  chartHref,
  chartOwner,
  chartSourceFromUrl,
  chartTitle,
  onChartAddress,
  coordinatesLine,
  detailsLine,
  pickBirth,
  requestFromBirth,
  resultFits,
  wantedDashaYear,
  shortPlace,
  shownPlace,
  typedOffsetLine,
  typedCoords,
  type ChartSource,
} from "@/lib/chart-page";
import { headingId, sectionFromHash, type SectionId } from "@/lib/contents";
import { DEFAULT_TAB, nextTab, startTab, tabFromState, tabHistoryStep, withTab } from "@/lib/phone-tabs";
import { fill } from "@/lib/chart-format";
import { PHONE_QUERY, usePhone } from "@/components/use-phone";
import { keepChart, recallChart, sourceKey } from "@/lib/chart-memory";
import type { BodyCode } from "@/lib/drawn-chart";
import { formFromBirth } from "@/lib/form-values";
import type { Messages } from "@/lib/i18n";
import { listContext } from "@/lib/list-context";
import { CHART_WORDS, loadReadings } from "@/lib/readings-loader";
import type { BirthInputs } from "@/lib/profiles";
import { Button, ButtonLink } from "@/components/button";
import { leaveHandoff, takeHandoff, updateHandoff } from "@/components/chart-handoff";
import { currentDashaYear, useDashaYear } from "@/components/calc-settings-store";
import type { DashaYear } from "@/lib/calc-settings";
import { NotDefaultNotice } from "./not-default-notice";
import { Divider } from "@/components/divider";
import { nearestForProfile } from "@/components/nearest-place";
import { findProfile, markOpened, saveShared } from "@/components/profiles-store";
import { isShareHash } from "@/lib/share-link";
import { BirthChartSection } from "./birth-chart-section";
import type { FormDone, FormDraft } from "./birth-form";
import { CardHost, useCardHost } from "./card-host";
import { ContentsPanel, goToSection, SectionBar, TAB_CHOSEN, useActiveSection, type TabChoice } from "./contents-panel";
import { DashaList } from "./dasha-list";
import { LifeAreaList } from "./life-area-list";
import { ChartSection, Chevron } from "./list-bits";
import { PanchangaSection } from "./panchanga-section";
import { PlanetTable } from "./planet-table";
import { GapStars } from "./gap-stars";
import { RightNow } from "./right-now";
import { SadeSatiSection } from "./sade-sati-section";
import { EditDetailsButton, NewChartButton } from "./profiles/new-chart";
import { DownloadButton } from "./download-button";
import { draftKeeper, type DraftKeeper } from "@/lib/form-draft";
import { TransitList } from "./transit-list";

interface Shown {
  source: ChartSource;
  id: string | null;
  name: string;
  birth: BirthInputs;
}

type Status = { kind: "loading" } | { kind: "error"; message: string | null } | { kind: "ready"; result: ChartResponse };

/** The address part this page is about: the query, plus a chart link's fragment (not a section's "#transits"). */
function addressKey(): string {
  const hash = window.location.hash;
  return window.location.search + (isShareHash(hash) ? hash : "");
}

export function ChartPage({ t }: { t: Messages }) {
  const router = useRouter();
  const [shown, setShown] = useState<Shown | null>(null);
  /** A chart link that cannot be read (0.8.7a): the broken-link page. */
  const [broken, setBroken] = useState(false);
  /** "Saved to your charts." (0.8.7a), shown for a few seconds after "Save to my charts". */
  const [toast, setToast] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  /** The profile whose "Edit details" pop-up opens on arrival (Saved profiles' "Edit", `&edit`). */
  const [editOnArrival, setEditOnArrival] = useState<string | null>(null);
  /** What was typed into "Edit details", per profile, kept only while this page is open (D-213, as D-197). */
  const [editDrafts] = useState(() => new Map<string, DraftKeeper<FormDraft>>());
  const editDraft = (id: string) => {
    let keeper = editDrafts.get(id);
    if (!keeper) editDrafts.set(id, (keeper = draftKeeper<FormDraft>()));
    return keeper;
  };
  // "Your chart in words" is needed as soon as the chart shows: its readings start loading with the
  // calculation (on demand, never in the first load; lib/readings-loader.ts). A failure here is shown there.
  useEffect(() => {
    loadReadings(CHART_WORDS).catch(() => {});
  }, []);
  /** The address this page last loaded (React may keep the page alive while hidden and show it again). */
  const loadedFor = useRef<string | null>(null);
  /** Only the latest request may fill the page (an older answer arriving late is dropped). */
  const latest = useRef(0);

  // Phones: the tab shown (0.9.7b.2). Kept while the window is wider too, so coming back under 640 px
  // shows the same tab. `opened` counts tab openings, so the page goes to its top (and focus to the
  // heading when chosen) after each one has been drawn.
  const [tab, setTab] = useState<SectionId>(DEFAULT_TAB);
  const tabRef = useRef<SectionId>(DEFAULT_TAB);
  const [opened, setOpened] = useState<{ n: number; focus: boolean }>({ n: 0, focus: false });
  const showTab = useCallback((id: SectionId, focus: boolean) => {
    tabRef.current = id;
    setTab(id);
    setOpened((o) => ({ n: o.n + 1, focus }));
  }, []);
  useEffect(() => {
    // A reload opens the Chart tab: the entry's own tab (kept by the browser) is put back to it.
    window.history.replaceState(withTab(window.history.state, DEFAULT_TAB), "");
    // A pill, "Next", a jump link (goToSection on phones): that tab, with a history entry of its own.
    const onChoose = (e: Event) => {
      const { id, replace } = (e as CustomEvent<TabChoice>).detail;
      const step = tabHistoryStep(tabRef.current, id, replace);
      if (step === "push") window.history.pushState(withTab(window.history.state, id), "");
      else if (step === "replace") window.history.replaceState(withTab(window.history.state, id), "");
      showTab(id, !replace);
    };
    // Back / Forward: the tab of that entry (a card's entry carries the same tab, so closing one changes nothing).
    const onPop = () => {
      const id = tabFromState(window.history.state);
      if (id !== tabRef.current) showTab(id, false);
    };
    // A "#<section>" typed or followed while on the page: on phones its tab (wider windows scroll to it by
    // themselves, as before).
    const onHash = () => {
      const id = sectionFromHash(window.location.hash);
      if (id && window.matchMedia(PHONE_QUERY).matches) goToSection(id, { replace: true });
    };
    window.addEventListener(TAB_CHOSEN, onChoose);
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener(TAB_CHOSEN, onChoose);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onHash);
    };
  }, [showTab]);
  useEffect(() => {
    if (opened.n === 0) return;
    const section = document.getElementById(tabRef.current);
    // A section left waiting to fade up (from a wider window) shows at once (no blank moment).
    if (section?.dataset.reveal === "wait") delete section.dataset.reveal;
    window.scrollTo({ top: 0, behavior: "auto" });
    if (opened.focus) document.getElementById(headingId(tabRef.current))?.focus({ preventScroll: true });
  }, [opened]);

  /** `dashaYear`: this browser's setting, or a received link's own (0.8.2, wantedDashaYear). */
  async function calculate(birth: BirthInputs, dashaYear: DashaYear) {
    const mine = ++latest.current;
    setStatus({ kind: "loading" });
    const body = requestFromBirth(birth, t, dashaYear);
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
      const answer = await readChartAnswer(res);
      if (mine !== latest.current) return;
      if (answer.kind === "chart") setStatus({ kind: "ready", result: answer.data as ChartResponse });
      // A 429 from Vercel's Firewall (D-281) gives errors.RATE_LIMITED, its body never read.
      else setStatus({ kind: "error", message: chartPageMessage(answer, t.errors) });
    } catch {
      if (mine === latest.current) setStatus({ kind: "error", message: null });
    }
  }

  // Which birth, once the page is in the browser (storage and the address only exist there), and again
  // whenever the address changes without leaving the page: the sample's "Make your own chart" pop-up
  // (step 0.6.3.3, D-188) moves this page to the new profile in place, and Back / Forward move between them.
  function loadFromAddress() {
    const search = window.location.search;
    const key = addressKey();
    if (loadedFor.current === key) return;
    loadedFor.current = key;
    const source = chartSourceFromUrl(search, window.location.hash);
    if (source?.kind === "broken") {
      // Never calculated, never saved: only the broken-link page.
      latest.current++;
      setShown(null);
      setBroken(true);
      return;
    }
    setBroken(false);
    const picked = pickBirth(source, { handoff: takeHandoff, profile: findProfile });
    if (!source || !picked) {
      loadedFor.current = null;
      router.replace("/");
      return;
    }
    if (picked.fromStorage && picked.id) markOpened(picked.id);
    const next: Shown = { source, id: picked.id, name: picked.name, birth: picked.birth };
    // A kept result counts only when it was calculated with the dasha year wanted now (0.8.2, D-295).
    const year = wantedDashaYear(source, currentDashaYear());
    const result =
      resultFits(picked.result, year) ?? resultFits(recallChart(sourceKey(source.kind === "shared" ? { kind: "shared", code: source.code } : source), picked.birth), year);
    // "&edit" (Edit on /profiles) opens the "Edit details" pop-up once and leaves the address.
    if (source.kind === "profile" && source.edit) {
      window.history.replaceState(window.history.state, "", chartHref(source.id) + window.location.hash);
      loadedFor.current = addressKey();
    }
    setShown(next);
    setEditOnArrival(source.kind === "profile" && source.edit ? picked.id : null);
    if (result) {
      latest.current++;
      setStatus({ kind: "ready", result });
    } else void calculate(next.birth, year);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read from the address and storage, which only exist in the browser
    loadFromAddress();
    // Back / Forward between two addresses of this page (a card's own history entries keep the address,
    // so they are ignored by the check at the top of loadFromAddress).
    const onPop = () => loadFromAddress();
    window.addEventListener("popstate", onPop);
    // Another chart link pasted into this tab changes only the fragment (no new page load).
    window.addEventListener("hashchange", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per address (re-run when a kept page is shown again)
  }, []);

  /** The sample's pop-up: the new chart opens here, with the form's result (no second request). */
  const openOwnChart = (done: FormDone) => {
    leaveHandoff({ id: done.id, name: done.name, birth: done.birth, result: done.result });
    window.history.pushState(withTab(null, DEFAULT_TAB), "", chartHref(done.id));
    loadFromAddress();
    if (tabRef.current !== DEFAULT_TAB) showTab(DEFAULT_TAB, false);
    window.scrollTo(0, 0);
  };

  /**
   * "Save to my charts" on a received chart: kept like a new chart (or the identical saved one is used),
   * the toast, and the address becomes the saved chart's own (replacing this entry). The result on screen
   * stays (no new request).
   */
  function saveReceived() {
    if (!shown || shown.source.kind !== "shared") return;
    const saved = saveShared(shown.birth, shown.name, t.profiles.defaultName);
    // Also in memory, so the page works when storage is blocked (nothing kept then).
    leaveHandoff({ id: saved.id, name: saved.name, birth: shown.birth, result: status.kind === "ready" ? status.result : null });
    const href = chartHref(saved.id);
    window.history.replaceState(window.history.state, "", href);
    loadedFor.current = addressKey();
    setShown({ source: { kind: "profile", id: saved.id, edit: false }, id: saved.id, name: saved.name, birth: shown.birth });
    setToast(t.chartPage.share.saved);
  }
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const owner = shown ? chartOwner(shown.source, shown.name, t.profiles.defaultName) : null;

  // The tab title: the name is the user's own label, shown only in their browser (D-138). After an
  // in-app move here, Next.js writes the page's default title once more; keep ours while on this page.
  // Only while the address is still /chart (0.9.7a, D-298): on an in-app move away, the next page's
  // <title> is put in before this page's effects are cleaned up, and the watcher used to write the
  // chart's title into it, so Saved charts, Settings etc. kept "<Name>'s chart · Jathag" in the tab.
  const title = broken ? t.chartPage.share.brokenTitle : owner ? chartTitle(owner, t.chartPage) : null;
  useEffect(() => {
    if (!title) return;
    const apply = () => {
      if (!onChartAddress(window.location.pathname)) return;
      if (document.title !== title) document.title = title;
    };
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => mo.disconnect();
  }, [title]);

  // "Near <place>" for typed coordinates (D-144): looked up once per profile (saved with it), never
  // waited for. A profile saved before 0.5.2 (no label yet) gets it here, the first time it is opened.
  const coords = shown ? typedCoords(shown.birth) : null;
  const needsNear = shown?.birth.where.kind === "manual" && shown.birth.where.manual.near === undefined;
  const nearKey = needsNear && coords ? `${shown?.id ?? ""}|${coords.lat},${coords.lng}` : null;
  useEffect(() => {
    if (!nearKey || !coords) return;
    let live = true;
    const id = shown?.id ?? null;
    void nearestForProfile(id, coords).then((near) => {
      if (!live || near === undefined) return;
      setShown((s) => {
        if (!s || s.birth.where.kind !== "manual") return s;
        const c = typedCoords(s.birth);
        if (!c || c.lat !== coords.lat || c.lng !== coords.lng) return s;
        const birth = { ...s.birth, where: { kind: "manual" as const, manual: { ...s.birth.where.manual, near } } };
        if (s.id) updateHandoff({ id: s.id, name: s.name, birth });
        return { ...s, birth };
      });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per profile and pair of coordinates
  }, [nearKey]);

  const ready = status.kind === "ready" ? status.result : null;

  // The dasha year setting changed while this page is open or kept alive (the Settings page in this or
  // another tab, then Back), or a received chart was saved (it then follows this browser's setting): the
  // chart on screen is calculated again with the year wanted now (0.8.2, D-295).
  const ownYear = useDashaYear();
  useEffect(() => {
    if (!ready || !shown) return;
    const want = wantedDashaYear(shown.source, ownYear);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new request when the setting changed (the setting lives in the browser)
    if (ready.settings.dashaYear !== want) void calculate(shown.birth, want);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the result, the chart or the setting changes
  }, [ready, shown, ownYear]);

  const ctx = useMemo(() => (ready ? listContext(ready, t) : null), [ready, t]);
  const active = useActiveSection(ctx);
  // Phones: the current pill is simply the tab shown (0.9.7b.2).
  const phone = usePhone();

  // The result stays in this tab's memory (no new request when the page is shown again soon).
  const key = shown
    ? sourceKey(
        shown.source.kind === "sample"
          ? shown.source
          : shown.source.kind === "shared"
            ? { kind: "shared", code: shown.source.code }
            : { kind: "profile", id: shown.id ?? (shown.source.kind === "profile" ? shown.source.id : "") },
      )
    : null;
  useEffect(() => {
    if (ready && shown && key) keepChart(key, shown.birth, ready);
  }, [ready, shown, key]);

  // After loading: a section in the address (#transits) is scrolled to once the sections exist.
  const jumped = useRef(false);
  // A page kept alive while hidden and shown again (Back) looks for its place once more.
  useEffect(
    () => () => {
      jumped.current = false;
    },
    [],
  );
  useEffect(() => {
    if (!ctx || jumped.current) return;
    jumped.current = true;
    // Never with a chart link in the fragment (lib/phone-tabs.ts startTab); on phones it opens that tab.
    if (sectionFromHash(window.location.hash)) goToSection(startTab(window.location.hash), { instant: true, focus: false, replace: true });
  }, [ctx]);

  /** "Update chart" succeeded: the profile is saved; show the new result and go back to the chart. */
  function edited(done: FormDone) {
    if (!shown) return;
    const next: Shown = { ...shown, id: done.id, name: done.name, birth: done.birth };
    setShown(next);
    updateHandoff({ id: done.id, name: done.name, birth: done.birth });
    if (done.id !== shown.id) window.history.replaceState(window.history.state, "", chartHref(done.id));
    latest.current++;
    setStatus({ kind: "ready", result: done.result });
    requestAnimationFrame(() => goToSection("chart"));
  }

  // The fixed bar's height (desktop, D-139): the contents column and section jumps sit below it.
  const barRef = useRef<HTMLDivElement>(null);
  const hasBar = shown !== null;
  useEffect(() => {
    const bar = barRef.current?.querySelector<HTMLElement>(".details-bar");
    if (!bar || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--details-h", `${Math.round(bar.getBoundingClientRect().height)}px`));
    ro.observe(bar);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--details-h");
    };
  }, [hasBar]);

  const p = t.chartPage;
  // Times as the Time format says (0.9.7a2.2); the details line is drawn only in the browser.
  const timeFormat = useTimeFormat();
  const names = owner ? chartHeading(owner, p) : null;
  const shownBirth = shown ? { dateTime: chartDateTime(shown.birth, t, timeFormat), place: shownPlace(shown.birth, t) } : null;
  const editStart = useMemo(() => (shown ? formFromBirth(shown.birth, shown.name === t.profiles.defaultName ? "" : shown.name) : null), [shown, t.profiles.defaultName]);

  /**
   * The chart's buttons: in the details bar (tablets and computers), and on phones as a plain row under
   * the date line at the top of the Chart tab (0.9.7b.2, founder's option A: the bar is not shown on
   * phones). `onPhone` says which copy this is; only the copy on screen opens "Edit details" on arrival.
   */
  const detailButtons = (onPhone: boolean) =>
    shown && (
      <>
        {shown.source.kind === "sample" ? (
          <NewChartButton t={t} label={p.details.makeOwn} onDone={openOwnChart} />
        ) : shown.source.kind === "shared" ? (
          <Button variant="primary" onClick={saveReceived} data-save-shared="">
            {p.share.save}
          </Button>
        ) : (
          shown.id &&
          editStart && (
            <EditDetailsButton
              key={`${shown.id}${editOnArrival === shown.id ? ":edit" : ""}`}
              t={t}
              start={editStart}
              editing={{ id: shown.id, name: shown.name }}
              draft={editDraft(shown.id)}
              startOpen={editOnArrival === shown.id && phone === onPhone}
              onDone={edited}
              className="details-btn"
            />
          )
        )}
        {ready && owner && <DownloadButton result={ready} birth={shown.birth} owner={owner} t={t} className="details-btn" />}
      </>
    );

  return (
    <main className="chart-main page-frame w-full max-w-[1168px] flex-1 px-4 py-6 sm:px-6 lg:pt-2">
      <noscript>
        <p className="card-outer p-4 text-[15px]">{p.noScript}</p>
      </noscript>

      {/* Phones (0.7.5.1, spec §6.13): the sticky section bar under the header, once the sections exist. */}
      {ready && ctx && <SectionBar t={p.contents} active={phone ? tab : active} />}

      {/* Phones: no details bar (the sample since 0.7.5.1, every chart since 0.9.7b.2); the name, date line
          and buttons are at the top of the Chart tab instead (spec §6.13, §6.14). */}
      {shown && names && (
        <div ref={barRef} className="details-sticky max-sm:hidden">
          <GapStars />
          <section aria-label={p.details.label} className="details-bar card-outer">
            {/* Phones (0.9.7b.2, D-298, spec §6.14): the bar is slimmer: no name and no date line (both are
                at the top of the Chart tab instead), only a received chart's "Shared chart" tag and the buttons */}
            <div className={shown.source.kind === "shared" && owner?.kind === "named" ? "min-w-0" : "min-w-0 max-sm:hidden"}>
              {/* Phones: the name is the chart section's h1 right below, so it is not shown twice (0.7.5.1);
                  a received chart's "Shared chart" tag stays visible there, above that name (0.8.7a) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-display text-[22px] leading-7 break-words max-sm:sr-only">{names.barName}</p>
                {shown.source.kind === "shared" && owner?.kind === "named" && (
                  <span className="shared-tag max-sm:mb-1" data-shared-tag="">
                    {p.share.tag}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[14px] leading-[22px] text-muted break-words max-sm:hidden">
                {detailsLine(shown.birth, t, timeFormat)}
                {ready && <span className="hidden lg:inline"> · {coordinatesLine(ready, p)}</span>}
                {ready && typedOffsetLine(ready) && <span> · {typedOffsetLine(ready)}</span>}
              </p>
              {shown.source.kind === "sample" && <p className="mt-1 text-[13px] leading-5 text-muted">{p.details.sampleNote}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">{detailButtons(false)}</div>
          </section>
        </div>
      )}

      {/* A chart link that cannot be read (0.8.7a, spec §13.6) */}
      {broken && (
        <section className="broken-link card-outer" aria-labelledby="broken-link-heading" data-broken-link="">
          <h1 id="broken-link-heading" className="font-display text-[28px] leading-[34px]">
            {p.share.brokenHeading}
          </h1>
          <p className="mt-3 text-[15px] leading-6 text-muted">{p.share.brokenText}</p>
          <ButtonLink href="/" className="mt-6">
            {p.share.brokenButton}
          </ButtonLink>
        </section>
      )}

      {/* "Saved to your charts." after "Save to my charts" (0.8.7a) */}
      <div role="status" aria-live="polite">
        {toast && (
          <p className="toast" data-toast="">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3.5 9.4l3.6 3.6 7.4-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{toast}</span>
          </p>
        )}
      </div>

      {/* State B: calculating (spec §6.12) */}
      <div aria-live="polite">
        {status.kind === "loading" && !broken && (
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
            {!status.message && <p className="field-hint mt-1">{p.unreachableText}</p>}
            <Button variant="quiet" className="mt-3" onClick={() => void calculate(shown.birth, wantedDashaYear(shown.source, currentDashaYear()))}>
              {t.form.unreachable.retry}
            </Button>
          </div>
        )}
      </div>

      {ready && ctx && shown && names && shownBirth && (
        <CardHost result={ready} t={t}>
          <div className="chart-layout">
            <ContentsPanel t={p.contents} active={active} />
            <div className="min-w-0">
              {/* A calculation setting that is not the default, named at the top (0.8.2, spec §12.1) */}
              <NotDefaultNotice dashaYear={ready.settings.dashaYear} shared={shown.source.kind === "shared"} t={p.notDefault} />
              {/* Keyed by the calculation moment: a new or edited chart starts on Rasi with Navamsa on the
                  right (D-143 item 2, D-167 item 4) */}
              <TabPane id="chart" tab={tab} t={p.contents}>
                <BirthChartSection
                  key={`c-${ready.dashas.asOf}`}
                  result={ready}
                  birth={shownBirth}
                  heading={names.heading}
                  place={shortPlace(birthPlaceLabel(shown.birth, t))}
                  t={t}
                  titleBlock={
                    shown.source.kind === "sample" ? (
                      <div className="chart-title-block sm:hidden">
                        <p className="text-[14px] leading-[22px] text-muted">{detailsLine(shown.birth, t, timeFormat)}</p>
                        <p className="mt-1 text-[13px] leading-5 text-muted">{p.details.sampleNote}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <NewChartButton t={t} label={p.details.makeOwn} onDone={openOwnChart} />
                          {owner && <DownloadButton result={ready} birth={shown.birth} owner={owner} t={t} className="details-btn" />}
                        </div>
                      </div>
                    ) : (
                      // Phones: the date line under the name, then the buttons as a plain row (no card), only
                      // here on the Chart tab (0.9.7b.2, founder's option A); a received chart's tag above them
                      <div className="chart-title-block sm:hidden" data-phone-details="">
                        <p className="text-[14px] leading-[22px] text-muted break-words">
                          {detailsLine(shown.birth, t, timeFormat)}
                          {typedOffsetLine(ready) && <span> · {typedOffsetLine(ready)}</span>}
                        </p>
                        {shown.source.kind === "shared" && owner?.kind === "named" && (
                          <span className="shared-tag mt-3" data-shared-tag="">
                            {p.share.tag}
                          </span>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2" data-phone-buttons="">
                          {detailButtons(true)}
                        </div>
                      </div>
                    )
                  }
                />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="right-now" tab={tab} t={p.contents}>
                {/* Keyed by the calculation moment: a new result starts with every opener closed */}
                <RightNow key={`r-${ready.dashas.asOf}`} ctx={ctx} />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="dashas" tab={tab} t={p.contents}>
                <DashaList key={`d-${ready.dashas.asOf}`} ctx={ctx} />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="life-areas" tab={tab} t={p.contents}>
                <LifeAreaList ctx={ctx} />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="panchanga" tab={tab} t={p.contents}>
                <PanchangaSection ctx={ctx} birthDate={shown.birth.date} />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="sade-sati" tab={tab} t={p.contents}>
                <SadeSatiSection key={`s-${ready.dashas.asOf}`} ctx={ctx} />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="transits" tab={tab} t={p.contents}>
                <TransitList key={`t-${ready.dashas.asOf}`} ctx={ctx} />
              </TabPane>
              <Divider className="chart-divider" />
              <TabPane id="planets" tab={tab} t={p.contents}>
                <PlanetsSection result={ready} t={t} />
              </TabPane>
            </div>
          </div>
        </CardHost>
      )}
    </main>
  );
}

/**
 * One section as a phone tab (0.9.7b.2, spec §6.14): the section, then "Next: {section} ›" (all but the
 * last; phones only). From 640 px the pane is no box at all (CSS display: contents) and the button is not
 * drawn, so the long page is unchanged; below 640 px only the shown tab's pane is drawn.
 */
function TabPane({ id, tab, t, children }: { id: SectionId; tab: SectionId; t: Messages["chartPage"]["contents"]; children: ReactNode }) {
  const next = nextTab(id);
  return (
    <div className="tab-pane" data-tab={id} data-tab-off={id === tab ? undefined : ""}>
      {children}
      {next && (
        <button type="button" className="next-tab" data-next-tab={next} onClick={() => goToSection(next)}>
          {fill(t.next, { section: t.chips[next] })}
        </button>
      )}
    </div>
  );
}

export function PlanetsSection({ result, t }: { result: ChartResponse; t: Messages }) {
  const p = t.chartPage.planets;
  const host = useCardHost();
  // A name opens the D1 house card of the house it sits in, with its opener open (the Lagna: the 1st
  // house, no opener), growing from the name; focus comes back to the name (spec §6.9, D-158).
  const onPlanet = (code: BodyCode, button: HTMLButtonElement) => {
    host?.openHouse({
      kind: "d1",
      house: result.chart.bodies[code].house,
      planet: code === "La" ? null : code,
      origin: "table",
      source: () => {
        const r = button.getBoundingClientRect();
        return r.width ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
      },
      focusBack: () => button,
    });
  };
  // Phones (0.7.5.1, spec §6.13): the table sits behind "Show the table" / "Hide the table"; not remembered.
  const [open, setOpen] = useState(false);
  const tableId = useId();
  return (
    <ChartSection id="planets" eyebrow={p.eyebrow} heading={p.heading} intro={p.oneLiner} infoLabel={t.chartPage.aboutSection}>
      <button type="button" className="phone-opener mt-5 sm:hidden" aria-expanded={open} aria-controls={tableId} onClick={() => setOpen((o) => !o)} data-fold-button="planets">
        <span>{open ? p.hideTable : p.showTable}</span>
        <Chevron open={open} />
      </button>
      <div id={tableId} className={open ? "mt-6 max-sm:mt-3" : "mt-6 max-sm:hidden"} data-fold={open ? "open" : "folded"}>
        <PlanetTable result={result} t={t} labelledBy={headingId("planets")} onPlanet={onPlanet} />
      </div>
    </ChartSection>
  );
}
