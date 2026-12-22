"use client";

// The full birth form (step 0.4.6, design spec §5.2, D-134), grown out of the 0.2.13 / 0.2.15 form.
// Face of the card: Name · Date of birth (+ the old-clock "i" when it applies) · Time of birth ·
// Place of birth · Chart style · the "Advanced settings" link · "Generate my chart" · the privacy line.
// No visible heading (a hidden one names the form). Advanced settings opens inside the card
// (advanced-settings.tsx): coordinates · "Which clock?" (only when it applies) · seconds (the
// birth-time certainty block is hidden until 1.1.12, D-299).
//
// One component, two places (step 0.5.1, D-138 Q4 B): the home page (BirthForm) and the "Edit details"
// panel of the chart page (BirthFormCard in edit mode, filled with a profile). "Generate my chart" sends the
// details to POST /api/chart (lib/chart-request.ts); the NAME is never sent to the server. On success the
// inputs are kept as a saved profile (D-136; components/profiles-store.ts, never the results) and the
// chart style under localStorage "chartStyle" (FR-IN-10), then `onDone` gets the result:
// - home: the result goes to /chart?profile=<id> in this page's memory (components/chart-handoff.ts);
// - edit: the chart page shows the new result in place and closes the panel.
// Errors (states C and E, the API's field messages) stay in the form, as before.
//
// Old links "/?profile=<id>" and "/?edit=<id>" (0.4.7) are sent on to /chart (replace, so Back does not loop).
//
// Date and time are typed boxes since 0.9.7a2.1 (D-305, app/typed-boxes.tsx, lib/typed-entry.ts); a box's
// range error ("Day goes from 1 to 31.") shows once that box is left, never while typing.
// Checks show as the user goes (once the date is complete or a field is left), and "Generate my chart"
// never calculates while something is wrong: it moves focus to the first field to fix instead,
// opening Advanced settings when that field is inside it.

import { PrivacyNotice } from "@/components/privacy-notice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type FocusEvent } from "react";
import type { ChartResponse, PlaceSuggestion } from "@jathag/api";
import { chartAnswerProblem, readChartAnswer, type FieldError, type FormField } from "@/lib/api-errors";
import { earlyClockNote } from "@/lib/clock-note";
import { chosenClockNote, clockChoiceView, effectiveClock } from "@/lib/clock-choice";
import type { ClockId } from "@/lib/clock-rule";
import { birthDate, isUsableDate, usableYear } from "@/lib/birth-date";
import type { RepeatedTime } from "@/lib/chart-request";
import { chartHref, SAMPLE_HREF } from "@/lib/chart-page";
import { currentDashaYear } from "@/components/calc-settings-store";
import { birthFromForm, EMPTY_FORM, requestFromForm, toggleAdvanced, typedCoordinates, type FormValues } from "@/lib/form-values";
import type { ChartStyle } from "@/lib/chart-style";
import { formatUtcOffset } from "@/lib/chart-format";
import { dmsToDecimal, switchFormat, type CoordFormat, type DmsParts, type DmsValues } from "@/lib/coordinates";
import { checkDate, checkTime, firstProblem, type DatePart, type TimePart } from "@/lib/form-checks";
import { ErrorIcon } from "@/components/icons";
import { shownOffsetSeconds } from "@/lib/place-offset";
import { profileFromUrl } from "@/lib/profile-link";
import type { BirthInputs } from "@/lib/profiles";
import { to24h, type Period } from "@/lib/time-12h";
import {
  boxesFromValues, boxText, dateRangeBad, dateRangeCheck, dayFull, dayOutOfRange, hourFull, hourOutOfRange, hourTo24, monthLabel, pastedDate,
  sixtyOutOfRange, timeRangeBad, timeRangeCheck, twoDigitsFull, valuesFromBoxes, yearFull, type Box, type DateBox, type TimeBox,
} from "@/lib/typed-entry";
import type { Messages } from "@/lib/i18n";
import { Button, buttonClass } from "@/components/button";
import { leaveHandoff } from "@/components/chart-handoff";
import { setChartStyle, useChartStyle } from "@/components/chart-style-store";
import { lookupNearest, nearestForProfile } from "@/components/nearest-place";
import { saveFromForm } from "@/components/profiles-store";
import { Toggle } from "@/components/toggle";
import { AdvancedSettings, dmsBoxId, type DmsError } from "./advanced-settings";
import { ChartStyleChoice } from "./chart-style-choice";
import { ClockNoteButton } from "./clock-note-button";
import { PlaceSearch } from "./place-search";
import { focusBox, MonthBox, NumberBox } from "./typed-boxes";
import { currentTimeFormat, useTimeFormat } from "@/components/time-format-store";
import { useEarlyText, useFormStarted } from "@/components/use-early-input";

type Errors = Partial<Record<FormField, string>>;
type Group = "date" | "time" | "place" | "lat" | "lng";

function ErrorText({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="field-error mt-2">
      <ErrorIcon />
      <span>{text}</span>
    </p>
  );
}

function ChevronIcon() {
  return (
    <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="advanced-chevron">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** True when focus has left the element (and everything inside it). */
const left = (e: FocusEvent<HTMLElement>) => !e.currentTarget.contains(e.relatedTarget as Node | null);

const DATE_BOXES: readonly Box[] = ["day", "month", "year"];
const TIME_BOXES: readonly Box[] = ["hour", "minute", "second"];

/** What a successful "Generate my chart" hands on (the profile is already saved). */
export interface FormDone {
  /** The saved profile (D-136): new, updated, or the one being edited. */
  id: string;
  /** The profile's name ("My chart" when none was typed). */
  name: string;
  birth: BirthInputs;
  result: ChartResponse;
  style: ChartStyle;
}

/** What the form starts with: empty (home) or a saved profile (the chart page's edit panel). */
export interface FormStart {
  values: FormValues;
  repeatedTime: RepeatedTime | null;
}

const EMPTY_START: FormStart = { values: EMPTY_FORM, repeatedTime: null };

/** The home page's form: after a successful calculation it opens the chart page (D-138). */
export function BirthForm({ t, privacyNotice = false }: { t: Messages; privacyNotice?: boolean }) {
  const router = useRouter();
  const openChart = useOpenChart();

  // 0.4.7 links to the home form ("?profile=<id>", "?edit=<id>") now belong to the chart page.
  useEffect(() => {
    const link = profileFromUrl(window.location.search);
    if (link) router.replace(chartHref(link.id, link.mode === "edit"));
  }, [router]);

  return (
    <BirthFormCard
      t={t}
      start={EMPTY_START}
      editing={null}
      onDone={openChart}
      privacyNotice={privacyNotice}
    />
  );
}

/** After "Generate my chart" on a new chart (home page, the Saved profiles pop-up): hand the result on and open it. */
export function useOpenChart() {
  const router = useRouter();
  return (done: FormDone) => {
    leaveHandoff({ id: done.id, name: done.name, birth: done.birth, result: done.result });
    router.push(chartHref(done.id));
  };
}

/** A new, empty form (home page and the Saved profiles pop-up). */
export const NEW_FORM_START: FormStart = EMPTY_START;

/**
 * What a visitor has typed into a pop-up form so far (step 0.6.3.3.1, D-197 Q1 A): every field, the
 * Advanced settings, the chart-format pick and the place box's text. Held ONLY in the open page's memory by
 * the pop-up (app/profiles/new-chart.tsx), never stored or sent anywhere.
 */
export interface FormDraft {
  values: FormValues;
  advancedOpen: boolean;
  styleChoice: ChartStyle | null;
  placeText: string;
}

/**
 * The form card itself. `editing`: the profile the edit panel updates (D-136 item 3), with a Cancel
 * button and "Update chart"; null on the home page (with the "See a sample chart" link).
 */
export function BirthFormCard({
  t,
  start,
  editing,
  onDone,
  onCancel,
  bare = false,
  draft = null,
  onDraft,
  privacyNotice = false,
}: {
  t: Messages;
  start: FormStart;
  editing: { id: string; name: string } | null;
  onDone: (done: FormDone) => void;
  onCancel?: () => void;
  /** Inside a pop-up (the Saved profiles "New chart", D-181): no card of its own around the form. */
  bare?: boolean;
  /** The pop-up's kept details (step 0.6.3.3.1): the form starts from them instead of `start`. */
  draft?: FormDraft | null;
  /** Called with everything typed, on every change (the pop-up keeps it in memory). */
  onDraft?: (draft: FormDraft) => void;
  /** The home page only: the 30-day Privacy-update line under the privacy line (D-289 item 5; the
   *  server decides whether it is still shown, app/privacy-notice-shown.ts). */
  privacyNotice?: boolean;
}) {
  const f = t.form;
  const a = f.advanced;
  const id = useId();
  const ids = {
    title: `${id}-title`,
    name: `${id}-name`,
    day: `${id}-day`,
    month: `${id}-month`,
    year: `${id}-year`,
    hour: `${id}-hour`,
    minute: `${id}-minute`,
    second: `${id}-second`,
    period: `${id}-am`, // the AM option: first of the AM | PM pair
    timeHint: `${id}-time-hint`,
    place: `${id}-place`,
    dateError: `${id}-date-error`,
    timeError: `${id}-time-error`,
    placeError: `${id}-place-error`,
    formError: `${id}-form-error`,
    repeated: `${id}-repeated`,
    advancedToggle: `${id}-adv-toggle`,
  };
  const advIds = {
    panel: `${id}-adv`,
    manual: `${id}-manual`,
    lat: `${id}-lat`,
    lng: `${id}-lng`,
    latError: `${id}-lat-error`,
    lngError: `${id}-lng-error`,
    clockLegend: `${id}-clock`,
    clockPrefix: `${id}-clock-opt`,
    seconds: `${id}-seconds`,
  };
  const init = draft?.values ?? start.values;

  // The remembered style (lib/chart-style.ts via components/chart-style-store.ts): the same one the
  // chart page's South / North toggle shows and changes (D-143 item 1).
  const storedStyle = useChartStyle();

  const [name, setName] = useState(init.name);
  // The typed boxes (0.9.7a2.1, D-305) hold text ("08", "08 · Aug"); the form values below are what the
  // old dropdowns gave ("8"), so requests, saved charts and links stay byte for byte the same.
  const short = f.date.monthsShort;
  // The Time format (0.9.7a2.2, FR-SET-05): 24-hour = Hour 0–23 and no AM | PM. 12-hour while the page is
  // drawn on the server; the CSS hides the AM | PM buttons and the 12-hour hint before the first paint.
  const timeFormat = useTimeFormat();
  const [initBoxes] = useState(() => boxesFromValues(init, short, timeFormat));
  const [dayText, setDayText] = useState(initBoxes.day);
  const [monthText, setMonthText] = useState(initBoxes.month);
  const [year, setYear] = useState(initBoxes.year);
  const [hourText, setHourText] = useState(initBoxes.hour);
  const [minuteText, setMinuteText] = useState(initBoxes.minute);
  const [secondText, setSecondText] = useState(initBoxes.second);
  /** The typed box being typed in (its range message waits), and the boxes left at least once. */
  const [typing, setTyping] = useState<Box | null>(null);
  const [leftBoxes, setLeftBoxes] = useState<Box[]>([]);
  /** AM | PM as picked (12-hour); in 24-hour AM / PM comes from the Hour box. */
  const [periodPick, setPeriodPick] = useState<Period | null>(init.period);
  const { day, month, hour, minute, second, period } = valuesFromBoxes(
    { day: dayText, month: monthText, year, hour: hourText, minute: minuteText, second: secondText },
    short,
    timeFormat,
    periodPick,
  );
  // The format changed while the form is open (the page arriving in 24-hour after its server render, or
  // another tab): the Hour box is shown again in the new format, the same time.
  const [hourFormat, setHourFormat] = useState(timeFormat);
  if (hourFormat !== timeFormat) {
    setHourFormat(timeFormat);
    if (timeFormat === "24") setHourText(hourTo24(hour, period));
    else {
      setHourText(boxText(hour));
      setPeriodPick(period);
    }
  }
  const [place, setPlace] = useState<PlaceSuggestion | null>(init.place);
  /** The user's own pick; null = the remembered one (South the first time). */
  const [styleChoice, setStyleChoice] = useState<ChartStyle | null>(draft?.styleChoice ?? null);
  const chartStyle = styleChoice ?? storedStyle;
  // Advanced settings: open from the start when the details were typed as coordinates (editing such a
  // chart, D-148 item 1), so coordinate entry is visible where it is switched on.
  const [advancedOpen, setAdvancedOpen] = useState(draft?.advancedOpen ?? init.manualOn);
  const [manualOn, setManualOn] = useState(init.manualOn);
  const [coordFormat, setCoordFormat] = useState<CoordFormat>(init.coordFormat);
  const [dms, setDms] = useState<DmsValues>(init.dms);
  const [lat, setLat] = useState(init.lat);
  const [lng, setLng] = useState(init.lng);
  /** The "Which clock?" pick; null = the default. Reset when the date or the place changes. */
  const [clockChoice, setClockChoice] = useState<ClockId | null>(init.clockChoice);
  const [secondsOn, setSecondsOn] = useState(init.secondsOn);

  const [ambiguous, setAmbiguous] = useState(false);
  /** Messages from the API (by field). */
  const [serverErrors, setServerErrors] = useState<Errors>({});
  /** Which groups may show their live check (left once with something in them, or after "Generate my chart"). */
  const [shown, setShown] = useState<Record<Group, boolean>>({ date: false, time: false, place: false, lat: false, lng: false });
  const [submitting, setSubmitting] = useState(false);
  /** State C: the request did not reach the server (or no answer came back). */
  const [unreachable, setUnreachable] = useState(false);
  /** The repeated-time choice of the last attempt, for "Try again". */
  const lastRepeated = useRef<RepeatedTime | null>(start.repeatedTime);
  /** The place box's text (kept by a pop-up with the rest, even before a place is chosen). */
  const [placeText, setPlaceText] = useState(draft?.placeText ?? init.place?.label ?? "");

  // A pop-up keeps what was typed (step 0.6.3.3.1): every change is handed to it.
  const onDraftRef = useRef(onDraft);
  useEffect(() => {
    onDraftRef.current = onDraft;
  });
  useEffect(() => {
    onDraftRef.current?.({
      values: { name, day, month, year, hour, minute, second, period, secondsOn, place, manualOn, coordFormat, dms, lat, lng, clockChoice },
      advancedOpen,
      styleChoice,
      placeText,
    });
  }, [name, day, month, year, hour, minute, second, period, secondsOn, place, manualOn, coordFormat, dms, lat, lng, clockChoice, advancedOpen, styleChoice, placeText]);

  const fullDate = birthDate(day, month, year);
  const date = fullDate && isUsableDate(fullDate) ? fullDate : null;
  const time = to24h(hour, minute, period);
  const yearNumber = usableYear(year);

  // Live checks (D-094 items 3–4). Range problems in a typed box (D-305 4c) show once that box is left,
  // or after "Generate my chart", and never while it is being typed in; the other checks keep their old
  // timing, except that a check which waits for the field to be left also waits while a box of its group
  // is being typed in. "February 1993 has 28 days." and the like still show at once.
  const rangeWords = {
    dayRange: t.missing.dayRange, monthChoose: t.missing.monthChoose, hourRange12: t.missing.hourRange12, hourRange24: t.missing.hourRange24,
    minuteRange: t.missing.minuteRange, secondRange: t.missing.dmsSeconds,
  };
  const dateBoxes = { day: dayText, monthBad: monthText !== "" && !month };
  const timeBoxes = { hour: hourText, minute: minuteText, second: secondsOn ? secondText : null };
  const visible = (b: Box, group: boolean) => (leftBoxes.includes(b) || group) && typing !== b;
  const dateRangeAll = dateRangeCheck(dateBoxes, () => true, rangeWords);
  const timeRangeAll = timeRangeCheck(timeBoxes, () => true, rangeWords, timeFormat);
  const dateBase = checkDate(dayOutOfRange(dayText) ? "" : day, month, year, { missing: t.missing, errors: t.errors, months: f.date.months });
  const timeBase = checkTime(hourOutOfRange(hourText, timeFormat) ? "" : hour, sixtyOutOfRange(minuteText) ? "" : minute, period, t);
  const dateCheck = dateRangeAll ?? dateBase;
  const timeCheck = timeRangeAll ?? timeBase;
  const typingDate = typing !== null && DATE_BOXES.includes(typing);
  const typingTime = typing !== null && TIME_BOXES.includes(typing);
  const typed = typedCoordinates({ coordFormat, dms, lat, lng });
  const latValue = manualOn ? typed.lat : null;
  const lngValue = manualOn ? typed.lng : null;
  const dateComplete = Boolean(day && month && year.length === 4);
  const dateLive =
    dateRangeCheck(dateBoxes, (b: DateBox) => visible(b, shown.date), rangeWords) ??
    (dateRangeBad(dateBoxes) || !dateBase
      ? null
      : dateBase.immediate || ((shown.date || dateComplete) && !typingDate)
        ? dateBase
        : null);
  const timeLive =
    timeRangeCheck(timeBoxes, (b: TimeBox) => visible(b, shown.time), rangeWords, timeFormat) ??
    (timeRangeBad(timeBoxes, timeFormat) || !timeBase || !shown.time || typingTime ? null : timeBase);

  const dateMessage = serverErrors.date ?? dateLive?.message;
  const timeMessage = serverErrors.time ?? timeLive?.message;
  const placeMessage = manualOn ? undefined : (serverErrors.place ?? (!place && shown.place ? t.missing.place : undefined));
  const latMessage = manualOn && coordFormat === "dd" && latValue === null && shown.lat ? t.missing.latitude : undefined;
  const lngMessage = manualOn && coordFormat === "dd" && lngValue === null && shown.lng ? t.missing.longitude : undefined;
  // DMS (step 0.5.2): which box is wrong and why, in plain words (spec §3.4).
  const dmsError = (axis: "lat" | "lng"): DmsError | undefined => {
    if (!manualOn || coordFormat !== "dms" || !shown[axis]) return undefined;
    const r = dmsToDecimal(dms[axis], axis);
    if ("value" in r) return undefined;
    const words = {
      degrees: axis === "lat" ? t.missing.dmsDegreesLat : t.missing.dmsDegreesLng,
      minutes: t.missing.dmsMinutes,
      seconds: t.missing.dmsSeconds,
      pole: axis === "lat" ? t.missing.dmsPoleLat : t.missing.dmsPoleLng,
    };
    return { message: words[r.problem], part: r.part };
  };
  const latDmsError = dmsError("lat");
  const lngDmsError = dmsError("lng");
  const dateBad = (p: DatePart) => Boolean(serverErrors.date || dateLive?.parts.includes(p));
  const timeBad = (p: TimePart) => Boolean(serverErrors.time || timeLive?.parts.includes(p));

  // "Which clock?" (inside Advanced settings) and the "i" note: never with typed coordinates.
  const clockView = useMemo(
    () => (manualOn ? null : clockChoiceView(place, date, a.clock, t.clockNote)),
    [manualOn, place, date, a.clock, t.clockNote],
  );
  const note = useMemo(
    () => (manualOn ? null : earlyClockNote(place, date, yearNumber, t.clockNote)),
    [manualOn, place, date, yearNumber, t.clockNote],
  );
  const noteText = note ? (chosenClockNote(clockView, clockChoice, t.clockNote, a.clock.labels) ?? note.text) : "";

  // The UTC offset under the place: the clock the chart will use in a window (the default, or the
  // one picked in Advanced settings), else the zone on that date.
  const offset = useMemo(() => {
    if (!place) return "";
    const used = effectiveClock(clockView, clockChoice);
    return formatUtcOffset(used ? used.utcOffsetSeconds : shownOffsetSeconds(place, date, time));
  }, [place, clockView, clockChoice, date, time]);

  /** Any change to the birth clears that field's API message, the "which one?" question and state C. */
  function changed(field: FormField) {
    setServerErrors((e) => ({ ...e, [field]: undefined, form: undefined }));
    setAmbiguous(false);
    setUnreachable(false);
    // A new date or place may change the clock question: back to its default (D-134).
    if (field === "date" || field === "place") setClockChoice(null);
  }

  const show = (g: Group) => setShown((s) => (s[g] ? s : { ...s, [g]: true }));

  const leave = (b: Box) => {
    setTyping((x) => (x === b ? null : x));
    setLeftBoxes((l) => (l.includes(b) ? l : [...l, b]));
  };
  /** A date box changed. */
  const typedDate = (b: DateBox, set: (v: string) => void, v: string) => {
    set(v);
    setTyping(b);
    changed("date");
  };
  /** A time box changed. */
  const typedTime = (b: TimeBox, set: (v: string) => void, v: string) => {
    set(v);
    setTyping(b);
    changed("time");
  };
  /** "14/08/1992" pasted into Day fills all three boxes (D-305 4b); the Month as typed, checked as usual. */
  const pasteDate = (text: string) => {
    const d = pastedDate(text);
    if (!d) return false;
    const m = Number(d.month);
    setDayText(d.day);
    setMonthText(m >= 1 && m <= 12 ? monthLabel(m, short) : d.month);
    setYear(d.year);
    setLeftBoxes((l) => [...new Set<Box>([...l, "day", "month"])]);
    changed("date");
    focusBox(ids.hour);
    return true;
  };

  // Move keyboard focus after the messages are on screen (so screen readers read them with the field).
  const pendingFocus = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // What was typed before this code started (1.0.1.d, D-316) is taken over by each box itself
  // (components/use-early-input.ts). Here: Enter and the button now answer to this form, and a date or time
  // already left behind gets its checks, as when it is left later.
  useFormStarted(formRef);
  const nameRef = useRef<HTMLInputElement>(null);
  useEarlyText(nameRef, name, (text) => {
    setName(text);
    return text;
  });
  const dateRef = useRef<HTMLFieldSetElement>(null);
  const timeRef = useRef<HTMLFieldSetElement>(null);
  const checkLeftEarly = useEffectEvent(() => {
    const parts = [
      ["date", dateRef, [initBoxes.day, initBoxes.month, initBoxes.year]],
      ["time", timeRef, [initBoxes.hour, initBoxes.minute, ...(secondsOn ? [initBoxes.second] : [])]],
    ] as const;
    for (const [group, ref, before] of parts) {
      const now = [...(ref.current?.querySelectorAll("input") ?? [])].map((el) => el.value);
      if (now.join("|") !== before.join("|") && !ref.current?.contains(document.activeElement)) show(group);
    }
  });
  useLayoutEffect(() => checkLeftEarly(), []);
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const el =
      target === "first-invalid"
        ? formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
        : document.getElementById(target);
    if (!el) return;
    if (!el.closest(".advanced-panel")) {
      el.focus();
      return;
    }
    // Inside Advanced settings, which may still be opening (240 ms): focus now without scrolling (the
    // panel's hidden overflow would swallow it), then bring the field into view once it is open.
    el.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }), reduce ? 0 : 260);
  });

  /** Open Advanced settings and move focus to one of its fields. */
  function openAdvancedAt(target: string) {
    setAdvancedOpen(true);
    pendingFocus.current = target;
  }

  /** The "i" note's link: to the selected option of the "Which clock?" choice. */
  function goToClock() {
    const selected = effectiveClock(clockView, clockChoice);
    if (selected) openAdvancedAt(`${advIds.clockPrefix}-${selected.id}`);
  }

  /** The first box of a coordinate to fix (DMS: the box with the problem; DD: the one field). */
  function coordinateTarget(axis: "lat" | "lng"): string {
    const axisId = axis === "lat" ? advIds.lat : advIds.lng;
    if (coordFormat !== "dms") return axisId;
    const r = dmsToDecimal(dms[axis], axis);
    return dmsBoxId(axisId, "part" in r ? r.part : "d");
  }

  /** DMS ↔ DD: what is typed is converted; text that cannot be converted is kept as typed (lib/coordinates.ts). */
  function changeFormat(to: CoordFormat) {
    if (to === coordFormat) return;
    const next = switchFormat(to, { dd: { lat, lng }, dms });
    setLat(next.dd.lat);
    setLng(next.dd.lng);
    setDms(next.dms);
    setCoordFormat(to);
    changed("form");
  }

  /**
   * The "Advanced settings" link. Closing the panel also switches coordinate entry off (D-148 item 1):
   * the place search is usable again at once and the chart uses the searched place. The typed boxes keep
   * their values (only the checkbox changes), so ticking "Enter coordinates yourself" again brings them back.
   */
  function pressAdvanced() {
    const next = toggleAdvanced({ open: advancedOpen, manualOn });
    if (next.manualOn !== manualOn) setManual(next.manualOn);
    setAdvancedOpen(next.open);
  }

  /** State D's link (and the checkbox): typed coordinates instead of the place search. */
  function setManual(on: boolean) {
    setManualOn(on);
    changed("place");
  }

  async function calculate(repeatedTime: RepeatedTime | null) {
    // Something wrong: don't calculate; show every message and go to the first field to fix.
    const problem0 = firstProblem(
      dateCheck,
      timeCheck,
      manualOn ? { manual: true, latOk: latValue !== null, lngOk: lngValue !== null } : { manual: false, placeChosen: Boolean(place) },
    );
    if (problem0 || !date || !time) {
      setShown({ date: true, time: true, place: true, lat: true, lng: true });
      setTyping(null);
      if (problem0?.inAdvanced) openAdvancedAt(coordinateTarget(problem0.field === "lat" ? "lat" : "lng"));
      else if (problem0) pendingFocus.current = ids[problem0.field as Exclude<typeof problem0.field, "lat" | "lng">];
      return;
    }
    setServerErrors({});
    setUnreachable(false);
    setSubmitting(true);
    lastRepeated.current = repeatedTime;
    const values: FormValues = { name, day, month, year, hour, minute, second, period, secondsOn, place, manualOn, coordFormat, dms, lat, lng, clockChoice };
    // The browser's dasha year setting (0.8.2): sent only when it is not the default.
    const body = requestFromForm(values, clockView, repeatedTime, currentDashaYear())!;
    // Typed coordinates: the nearest place is looked up alongside (D-144), never waited for here.
    const coords = manualOn && latValue !== null && lngValue !== null ? { lat: latValue, lng: lngValue } : null;
    if (coords) void lookupNearest(coords.lat, coords.lng);
    let problem: FieldError | null = null;
    let offline = false;
    try {
      const res = await fetch("/api/chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      const answer = await readChartAnswer(res);
      if (answer.kind === "chart") {
        const data = answer.data;
        setChartStyle(chartStyle);
        // Kept as a saved profile, in this browser only (D-136): the inputs, never the results.
        const birth = birthFromForm(values, clockView, repeatedTime)!;
        const saved = saveFromForm(birth, name, editing?.id ?? null, t.profiles.defaultName, editing?.name);
        if (coords) void nearestForProfile(saved.id, coords);
        setAmbiguous(false);
        setSubmitting(false);
        onDone({ id: saved.id, name: saved.name, birth, result: data as ChartResponse, style: chartStyle });
        return;
      } else {
        // A 429 from Vercel's Firewall (D-281) gives errors.RATE_LIMITED here, its body never read.
        problem = chartAnswerProblem(answer, t.errors);
        // With typed coordinates, place problems belong to the coordinates, not the (unused) search box.
        if (manualOn && problem.field === "place") problem = { ...problem, field: "form" };
      }
    } catch {
      offline = true;
    }
    setSubmitting(false);
    if (offline) {
      setUnreachable(true);
    } else if (problem) {
      if (problem.code === "AMBIGUOUS_LOCAL_TIME") {
        setAmbiguous(true);
      } else {
        if (problem.field !== "form") pendingFocus.current = "first-invalid";
        setServerErrors({ [problem.field]: problem.message });
      }
    }
  }

  const dateDescribedBy = dateMessage ? ids.dateError : undefined;
  const timeDescribedBy = [ids.timeHint, timeMessage ? ids.timeError : null, ambiguous ? ids.repeated : null].filter(Boolean).join(" ");

  return (
    <>
      <section className={editing || bare ? "birth-form" : "birth-form card-outer p-4 sm:p-6 lg:p-7"}>
        {/* No visible heading (D-134 item 1); this one names the form for screen readers. */}
        <h2 id={ids.title} className="sr-only">
          {f.srTitle}
        </h2>

        <form
          ref={formRef}
          noValidate
          aria-labelledby={ids.title}
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            void calculate(null);
          }}
        >
          {/* Name: not required, never sent (D-134 item 2) */}
          <div>
            <label htmlFor={ids.name} className="form-label">
              {f.name.label}
            </label>
            <input
              ref={nameRef}
              id={ids.name}
              type="text"
              autoComplete="off"
              spellCheck={false}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="form-input mt-2"
            />
          </div>

          {/* Date of birth: typed Day, Month (a combobox) and Year (0.9.7a2.1, D-305) + the old-clock "i" */}
          <fieldset
            ref={dateRef}
            aria-describedby={dateDescribedBy}
            onBlur={(e) => {
              if (left(e) && (day || month || year)) show("date");
            }}
          >
            <legend className="sr-only">{f.date.label}</legend>
            <div className="relative flex min-h-6 items-center gap-2">
              <span aria-hidden="true" className="form-label">
                {f.date.label}
              </span>
              {note && (
                <ClockNoteButton
                  label={t.clockNote.buttonLabel}
                  text={noteText}
                  more={place ? undefined : t.clockNote.choosePlaceFirst}
                  link={place && clockView ? { label: t.clockNote.changeLink, onClick: goToClock } : undefined}
                />
              )}
            </div>
            <div className="date-boxes mt-2">
              <NumberBox
                id={ids.day}
                label={f.date.day}
                placeholder={f.date.dayPlaceholder}
                value={dayText}
                max={2}
                full={dayFull}
                nextId={ids.month}
                onText={(v) => typedDate("day", setDayText, v)}
                onPaste={pasteDate}
                invalid={dateBad("day")}
                describedBy={dateDescribedBy}
                onLeave={() => leave("day")}
              />
              <MonthBox
                id={ids.month}
                label={f.date.month}
                placeholder={f.date.monthPlaceholder}
                text={monthText}
                onText={(v) => typedDate("month", setMonthText, v)}
                full={f.date.months}
                short={short}
                nextId={ids.year}
                previousId={ids.day}
                invalid={dateBad("month")}
                describedBy={dateDescribedBy}
                onLeave={() => leave("month")}
              />
              <NumberBox
                id={ids.year}
                label={f.date.year}
                placeholder={f.date.yearPlaceholder}
                value={year}
                max={4}
                full={yearFull}
                nextId={ids.hour}
                previousId={ids.month}
                onText={(v) => typedDate("year", setYear, v)}
                invalid={dateBad("year")}
                describedBy={dateDescribedBy}
                onLeave={() => leave("year")}
              />
            </div>
            <div aria-live="polite">
              <ErrorText id={ids.dateError} text={dateMessage} />
            </div>
          </fieldset>

          {/* Time of birth: typed Hour : Minute (: Second) and AM | PM, neither pre-selected (D-094 item 2, D-305) */}
          <fieldset
            ref={timeRef}
            aria-describedby={timeDescribedBy}
            onBlur={(e) => {
              if (left(e) && (hour || minute || period)) show("time");
            }}
          >
            <legend className="form-label">{f.time.label}</legend>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-3">
              <div className="flex items-center gap-1.5">
                <NumberBox
                  id={ids.hour}
                  label={f.time.hour}
                  placeholder={f.time.hourPlaceholder}
                  value={hourText}
                  max={2}
                  full={hourFull(timeFormat)}
                  nextId={ids.minute}
                  previousId={ids.year}
                  onText={(v) => {
                    typedTime("hour", setHourText, v);
                    // Typed before the code started (D-316): already in the format on screen, nothing to convert.
                    setHourFormat(currentTimeFormat());
                  }}
                  invalid={timeBad("hour")}
                  describedBy={timeDescribedBy}
                  onLeave={() => leave("hour")}
                  className="time-box"
                />
                <span aria-hidden="true" className="text-lg font-semibold">
                  :
                </span>
                {/* Minute moves on only to Seconds, never into AM | PM (D-305 4d) */}
                <NumberBox
                  id={ids.minute}
                  label={f.time.minute}
                  placeholder={f.time.minutePlaceholder}
                  value={minuteText}
                  max={2}
                  full={twoDigitsFull}
                  nextId={secondsOn ? ids.second : undefined}
                  previousId={ids.hour}
                  onText={(v) => typedTime("minute", setMinuteText, v)}
                  invalid={timeBad("minute")}
                  describedBy={timeDescribedBy}
                  onLeave={() => leave("minute")}
                  className="time-box"
                />
                {secondsOn && (
                  <>
                    <span aria-hidden="true" className="text-lg font-semibold">
                      :
                    </span>
                    <NumberBox
                      id={ids.second}
                      label={f.time.second}
                      placeholder={f.time.secondPlaceholder}
                      value={secondText}
                      max={2}
                      previousId={ids.minute}
                      onText={(v) => typedTime("second", setSecondText, v)}
                      invalid={Boolean(timeLive?.parts.includes("second"))}
                      describedBy={timeDescribedBy}
                      onLeave={() => leave("second")}
                      className="time-box"
                    />
                  </>
                )}
              </div>
              {/* AM | PM only in 12-hour; .tf-12 also hides it before the first paint in 24-hour */}
              {timeFormat === "12" && (
                <Toggle
                  label={f.time.period}
                  options={[
                    { value: "am", label: f.time.am },
                    { value: "pm", label: f.time.pm },
                  ]}
                  value={periodPick}
                  onChange={(p) => {
                    setPeriodPick(p);
                    changed("time");
                  }}
                  firstId={ids.period}
                  describedBy={timeDescribedBy}
                  invalid={timeBad("period")}
                  className="tf-12 w-[7.5rem] shrink-0"
                />
              )}
            </div>
            {/* Both hints are in the page (the home form is drawn on the server); CSS shows the one for
                the Time format on <html> (D-305 item 3). */}
            <p id={ids.timeHint} className="field-hint mt-2">
              <span className="tf-12">{f.time.hint}</span>
              <span className="tf-24">{f.time.hint24}</span>
            </p>
            <div aria-live="polite">
              <ErrorText id={ids.timeError} text={timeMessage} />
            </div>
            {/* State E. Clocks went back (AMBIGUOUS_LOCAL_TIME): which of the two? Then calculate again. */}
            <div aria-live="polite">
              {ambiguous && (
                <div id={ids.repeated} className="mt-3 rounded-md border border-line bg-raised p-4">
                  <p className="text-sm font-semibold">{f.repeatedTime.question}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(["earlier", "later"] as const).map((r) => (
                      <Button key={r} variant="quiet" disabled={submitting} onClick={() => void calculate(r)}>
                        {f.repeatedTime[r]}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </fieldset>

          <div>
            <PlaceSearch
              t={f.place}
              searchError={t.errors.search}
              rateLimitedError={t.errors.RATE_LIMITED}
              inputId={ids.place}
              place={place}
              initialText={placeText}
              onText={setPlaceText}
              offset={offset}
              onChange={(p) => {
                setPlace(p);
                changed("place");
              }}
              onLeave={(hasText) => {
                if (hasText) show("place");
              }}
              error={placeMessage ?? null}
              errorId={ids.placeError}
              disabled={manualOn}
              onEnterCoordinates={() => {
                setManual(true);
                openAdvancedAt(coordFormat === "dms" ? dmsBoxId(advIds.lat, "d") : advIds.lat);
              }}
            />
            <div aria-live="polite">
              <ErrorText id={ids.placeError} text={placeMessage} />
            </div>
          </div>

          <ChartStyleChoice t={f.chartStyle} name={`${id}-style`} value={chartStyle} onChange={setStyleChoice} />

          <div>
            {/* "Advanced settings": a small text link directly above "Generate my chart" (D-134 item 3) */}
            <button
              id={ids.advancedToggle}
              type="button"
              aria-expanded={advancedOpen}
              aria-controls={advIds.panel}
              onClick={pressAdvanced}
              className="advanced-toggle"
            >
              {a.toggle}
              <ChevronIcon />
            </button>
            <AdvancedSettings
              t={a}
              comingSoon={t.hero.comingSoon}
              ids={advIds}
              open={advancedOpen}
              manualOn={manualOn}
              onManual={setManual}
              lat={lat}
              lng={lng}
              onLat={(v) => {
                setLat(v);
                changed("form");
              }}
              onLng={(v) => {
                setLng(v);
                changed("form");
              }}
              latError={latMessage}
              lngError={lngMessage}
              onCoordLeave={(axis) => {
                if (coordFormat === "dms" || (axis === "lat" ? lat : lng).trim()) show(axis);
              }}
              coordFormat={coordFormat}
              onFormat={changeFormat}
              dms={dms}
              onDms={(axis, parts: DmsParts) => {
                setDms((d) => ({ ...d, [axis]: parts }));
                changed("form");
              }}
              latDmsError={latDmsError}
              lngDmsError={lngDmsError}
              clock={clockView}
              clockChoice={clockChoice}
              onClock={(c) => {
                setClockChoice(c);
                setServerErrors((e) => ({ ...e, form: undefined }));
                setUnreachable(false);
              }}
              secondsOn={secondsOn}
              onSeconds={(on) => {
                setSecondsOn(on);
                changed("time");
              }}
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={submitting}
              aria-describedby={serverErrors.form ? ids.formError : undefined}
              className={buttonClass("primary", true, editing ? "btn-busy w-full" : "btn-busy btn-generate w-full")}
            >
              {editing ? f.editing.submit : f.submit}
            </button>
            {editing && onCancel && (
              <Button variant="quiet" className="mt-3 w-full" onClick={onCancel}>
                {f.editing.cancel}
              </Button>
            )}
            {/* State B: calculating */}
            <div aria-live="polite">
              {submitting && (
                <div className="mt-4">
                  <p className="text-[15px] leading-6 font-semibold">{f.calculating.title}</p>
                  <div className="busy-bar mt-2" />
                  <p className="field-hint mt-2">{f.calculating.text}</p>
                </div>
              )}
            </div>
            <div role="alert">
              <ErrorText id={ids.formError} text={serverErrors.form} />
              {/* State C: the calculator could not be reached */}
              {unreachable && (
                <div className="mt-4 rounded-md border border-line bg-raised p-4">
                  <p className="text-[15px] leading-6 font-semibold">{f.unreachable.title}</p>
                  <p className="field-hint mt-1">{f.unreachable.text}</p>
                  <Button variant="quiet" className="mt-3" disabled={submitting} onClick={() => void calculate(lastRepeated.current)}>
                    {f.unreachable.retry}
                  </Button>
                </div>
              )}
            </div>
            {/* D-138 Q7: a look at a made-up chart, home page only */}
            {!editing && (
              <p className="mt-3 text-center">
                <Link href={SAMPLE_HREF} className="sample-link">
                  {f.sampleLink}
                </Link>
              </p>
            )}
            {/* The privacy line links to the Privacy policy (step 0.9.5, D-222 S2; words unchanged) */}
            <p className="tap-line mt-3 text-center text-xs leading-[18px] text-muted">
              <Link href="/privacy" className="privacy-link">
                {f.privacy}
              </Link>
            </p>
            {privacyNotice && <PrivacyNotice linked className="mt-2 text-center text-xs leading-[18px] text-muted" />}
          </div>
        </form>
      </section>

    </>
  );
}
