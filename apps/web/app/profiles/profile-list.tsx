"use client";

// The saved profiles on /profiles (step 0.4.7, design spec §11, the Profiles board, D-136). The page
// itself is drawn on the server (title, notice, "New chart"); this part fills in from the browser's
// storage. Until storage has been read it shows nothing visible (no flash of the empty state when
// there are profiles). Then: empty state A, or one card per profile, most recently used first, with
// Open (primary link) · Edit · Delete.
//
// Delete asks inside the card (role="alertdialog"): focus starts on "Keep it", Esc = Keep it (focus
// back on that card's Delete), and after deleting focus moves to the next card (or the one before),
// or to the empty card's "Make a chart" when none is left (the top "New chart" is hidden then, D-268).
// Since 0.6.2.A (D-181): a click or tap on a card's upper part (name, date · time, place) opens the chart
// like Open (no extra tab stop: keyboard users use Open); Delete has the red `danger` accent on hover and
// focus; in the check "Keep it" is the filled button and Delete the plain one with the same accent; a
// click or tap anywhere outside the check cancels it like Esc.
// Since 0.6.3.4.A (D-216, FR-UI-17): "Edit" opens the "Edit details" pop-up on this page (the chart page's
// own pop-up, app/profiles/new-chart.tsx), filled with that profile; nothing is calculated or opened behind
// it. "Update chart" saves the SAME profile and only then opens its chart (with the result just calculated,
// as from the home form). ✕, Esc or a click outside leave the visitor here with nothing saved; what was
// typed is kept per profile while the page is open (page memory only, as D-197); focus returns to that
// Edit. Old "/chart?profile=<id>&edit" links still open the pop-up over the chart.

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { fill } from "@/lib/chart-format";
import type { Messages } from "@/lib/i18n";
import { draftKeeper, type DraftKeeper } from "@/lib/form-draft";
import type { Profile } from "@/lib/profiles";
import { formFromBirth } from "@/lib/form-values";
import { profileHref } from "@/lib/profile-link";
import { focusAfterDelete, profileCardView, type ProfileCardView } from "@/lib/profiles-view";
import { Button, buttonClass } from "@/components/button";
import { STAR_D } from "@/components/icons";
import { removeProfile, useProfileCount, useProfiles } from "@/components/profiles-store";
import { useTimeFormat } from "@/components/time-format-store";
import type { FormDraft } from "../birth-form";
import { EditDetailsButton, NewChartButton } from "./new-chart";

type ProfilesText = Messages["profiles"];

/** Element ids inside the list (also used to move focus). */
export const profileIds = {
  name: (id: string) => `profile-${id}-name`,
  open: (id: string) => `profile-${id}-open`,
  remove: (id: string) => `profile-${id}-delete`,
  question: (id: string) => `profile-${id}-question`,
  text: (id: string) => `profile-${id}-text`,
  keep: (id: string) => `profile-${id}-keep`,
};

/** The empty card's "Make a chart" (focus goes there when the last chart is deleted). */
export const MAKE_CHART_ID = "profiles-make-chart";

/** The top "New chart": only once storage is read and at least one chart is saved (D-268). */
export function TopNewChart({ t, id }: { t: Messages; id: string }) {
  return <TopNewChartFor t={t} id={id} count={useProfileCount()} />;
}

/** The same for a known count (null = storage not read yet): shown only from one saved chart up. */
export function TopNewChartFor({ t, id, count }: { t: Messages; id: string; count: number | null }) {
  return count ? <NewChartButton t={t} id={id} /> : null;
}

/**
 * State A (spec §6.12): gold star, heading, one line, "Make a chart". Since 0.8.4.2.A (D-268) "Make a chart"
 * opens the "New chart" pop-up on this page, as the top button does, instead of going home.
 */
export function ProfilesEmpty({ t, messages }: { t: ProfilesText; messages: Messages }) {
  return (
    <section aria-labelledby="profiles-empty-title" className="card-outer flex flex-col items-center gap-2.5 px-5 py-8 text-center">
      <svg aria-hidden="true" focusable="false" width="28" height="28" viewBox="0 0 24 24" className="profile-empty-star">
        <path d={STAR_D} />
      </svg>
      <h2 id="profiles-empty-title" className="font-display text-[22px] leading-7">
        {t.empty.heading}
      </h2>
      <p className="text-[14px] leading-[22px] text-muted">{t.empty.text}</p>
      <NewChartButton t={messages} id={MAKE_CHART_ID} label={t.empty.action} className="mt-1.5" />
    </section>
  );
}

/** A click on a card's upper part: the chart opens, as with Open (not when text is being selected). */
function openFromCard(e: MouseEvent<HTMLElement>, id: string) {
  if (window.getSelection()?.toString()) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(profileHref("open", id), "_blank", "noopener");
  else window.location.assign(profileHref("open", id));
}

/** The cards (exported for the render tests: no storage needed). */
export function ProfilesBoard({
  t,
  cards,
  confirmId,
  onAskDelete,
  onKeep,
  onDelete,
  edit,
}: {
  t: ProfilesText;
  cards: readonly ProfileCardView[];
  /** The card's "Edit": the button that opens the "Edit details" pop-up for that profile (D-216). */
  edit: (card: ProfileCardView) => ReactNode;
  /** The card whose delete check is open, if any. */
  confirmId: string | null;
  onAskDelete: (id: string) => void;
  onKeep: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <ul aria-label={t.listLabel} className="profile-grid">
      {cards.map((c) => (
        <li key={c.id}>
          <article aria-labelledby={profileIds.name(c.id)} className="card-outer profile-card">
            {/* The upper part opens the chart like Open (a full page load, as the link); not a tab stop. */}
            <div className="profile-card-open" data-open-area="" onClick={(e) => openFromCard(e, c.id)}>
              <h2 id={profileIds.name(c.id)} className="font-display text-[22px] leading-7 break-words">
                {c.name}
              </h2>
              <p className="mt-1 text-[14px] leading-[22px] text-muted break-words tabular-nums">
                {c.when}
                <br />
                {c.place}
              </p>
            </div>
            {confirmId === c.id ? (
              <div
                role="alertdialog"
                aria-labelledby={profileIds.question(c.id)}
                aria-describedby={profileIds.text(c.id)}
                className="profile-confirm"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    onKeep(c.id);
                  }
                }}
              >
                <p className="text-[14px] leading-[22px]">
                  <strong id={profileIds.question(c.id)} className="font-semibold">
                    {fill(t.confirm.question, { name: c.name })}
                  </strong>{" "}
                  <span id={profileIds.text(c.id)}>{t.confirm.text}</span>
                </p>
                <div className="flex gap-2">
                  <Button id={profileIds.keep(c.id)} variant="primary" className="profile-btn" onClick={() => onKeep(c.id)}>
                    {t.confirm.keep}
                  </Button>
                  <Button variant="quiet" className="profile-btn profile-delete" data-confirm-delete="" onClick={() => onDelete(c.id)}>
                    {t.confirm.delete}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                {/* Plain links (a full page load): the chart page reads the id from the address (0.5.1) */}
                <a
                  id={profileIds.open(c.id)}
                  href={profileHref("open", c.id)}
                  aria-label={fill(t.openLabel, { name: c.name })}
                  className={buttonClass("primary", false, "profile-btn")}
                >
                  {t.open}
                </a>
                {edit(c)}
                <Button
                  id={profileIds.remove(c.id)}
                  variant="quiet"
                  aria-label={fill(t.deleteLabel, { name: c.name })}
                  className="profile-btn profile-delete"
                  onClick={() => onAskDelete(c.id)}
                >
                  {t.delete}
                </Button>
              </div>
            )}
          </article>
        </li>
      ))}
    </ul>
  );
}

/**
 * A card's "Edit" (D-216): the "Edit details" pop-up for this profile, opened on this page; "Update chart"
 * saves the same profile and then opens its chart. `draft` keeps what was typed while the page is open.
 */
export function ProfileEdit({ messages, profile, draft }: { messages: Messages; profile: Profile; draft: DraftKeeper<FormDraft> }) {
  const t = messages.profiles;
  return (
    <EditDetailsButton
      t={messages}
      start={formFromBirth(profile.birth, profile.name === t.defaultName ? "" : profile.name)}
      editing={{ id: profile.id, name: profile.name }}
      draft={draft}
      label={t.edit}
      ariaLabel={fill(t.editLabel, { name: profile.name })}
      className="profile-btn"
    />
  );
}

export function ProfileList({ t, messages }: { t: ProfilesText; messages: Messages }) {
  const profiles = useProfiles();
  // Times as the Time format says (0.9.7a2.2); the cards appear only in the browser, after the setting is read.
  const timeFormat = useTimeFormat();
  const cards = useMemo(() => profiles?.map((p) => profileCardView(p, messages, timeFormat)) ?? null, [profiles, messages, timeFormat]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  /** Where focus goes after the next render (an element id). */
  const focusNext = useRef<string | null>(null);
  /** What was typed into each profile's "Edit details" pop-up, kept only while this page is open (D-216). */
  const [drafts] = useState(() => new Map<string, DraftKeeper<FormDraft>>());
  const edit = (c: ProfileCardView) => {
    const p = profiles?.find((x) => x.id === c.id);
    if (!p) return null;
    let draft = drafts.get(p.id);
    if (!draft) drafts.set(p.id, (draft = draftKeeper<FormDraft>()));
    return <ProfileEdit messages={messages} profile={p} draft={draft} />;
  };

  // The delete check: a click or tap anywhere outside it cancels it (D-181), focus back on that Delete.
  // On the click itself (not the pointer going down), so the browser has already moved focus by then.
  useEffect(() => {
    if (!confirmId) return;
    const onPointer = (e: Event) => {
      const check = document.querySelector(`[aria-labelledby="${profileIds.question(confirmId)}"]`);
      if (check?.contains(e.target as Node)) return;
      setConfirmId(null);
      focusNext.current = profileIds.remove(confirmId);
    };
    document.addEventListener("click", onPointer, true);
    return () => document.removeEventListener("click", onPointer, true);
  }, [confirmId]);

  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    document.getElementById(target)?.focus();
  });

  if (!cards) {
    // Not read yet: nothing visible (screen readers hear that it is loading).
    return (
      <p aria-live="polite" className="sr-only">
        {t.loading}
      </p>
    );
  }

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
      {cards.length === 0 ? (
        <ProfilesEmpty t={t} messages={messages} />
      ) : (
        <ProfilesBoard
          t={t}
          cards={cards}
          edit={edit}
          confirmId={confirmId && cards.some((c) => c.id === confirmId) ? confirmId : null}
          onAskDelete={(id) => {
            setConfirmId(id);
            focusNext.current = profileIds.keep(id);
          }}
          onKeep={(id) => {
            setConfirmId(null);
            focusNext.current = profileIds.remove(id);
          }}
          onDelete={(id) => {
            const next = focusAfterDelete(
              cards.map((c) => c.id),
              id,
            );
            const name = cards.find((c) => c.id === id)?.name ?? "";
            setConfirmId(null);
            removeProfile(id);
            setAnnounce(fill(t.deleted, { name }));
            focusNext.current = next ? profileIds.open(next) : MAKE_CHART_ID;
          }}
        />
      )}
    </>
  );
}
