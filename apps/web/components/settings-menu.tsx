"use client";

// The header's settings menu (step 0.6.2.A, D-181, design spec §4; FR-UI-07): the Settings button (round
// on desktop, a 44 × 44 icon button on phones) opens a small popover anchored right under it at the top
// right, not a page and not a full-screen dialog: a "Theme" row with the light/dark switch, a hairline,
// then "Advanced settings ›" (the Settings page, §12). It grows from the button (reduced motion: a fade).
// Closes on a click or tap outside, Esc, Tab out of it, or choosing the link. Focus moves to the switch
// on open and back to the Settings button on close (Esc, or a click outside on nothing focusable).

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Messages } from "@/lib/i18n";
import { SHELL_HREF } from "@/lib/shell";
import { MoonIcon, SettingsIcon, SunIcon } from "./icons";
import { setThemeChoice, useShownTheme } from "./theme-store";

export function SettingsMenu({
  t,
  round = false,
  onOpen,
  defaultOpen = false,
}: {
  t: Messages["header"];
  /** Desktop: the round icon button with a 1 px line. */
  round?: boolean;
  /** Runs when the menu opens (the header closes its phone menu). */
  onOpen?: () => void;
  /** For the render tests. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const s = t.settingsMenu;

  const close = useCallback((focusButton: boolean) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    wrapRef.current?.querySelector<HTMLElement>('[role="switch"]')?.focus({ preventScroll: true });
    // On the click itself (not the pointer going down), so the browser has already moved focus by then.
    const onPointer = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (wrapRef.current?.contains(target)) return;
      // Focus goes back to the button unless the click lands on something that takes focus itself.
      close(!target?.closest('a[href], button, input, select, textarea, [tabindex]'));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close(true);
    };
    const onFocus = (e: FocusEvent) => {
      const to = e.target as Node | null;
      if (to && to !== document.body && !wrapRef.current?.contains(to)) close(false);
    };
    document.addEventListener("click", onPointer, true);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("click", onPointer, true);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open, close]);

  return (
    <div ref={wrapRef} className="settings-menu-wrap">
      <button
        ref={buttonRef}
        type="button"
        aria-label={s.button}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (open) return close(false);
          onOpen?.();
          setOpen(true);
        }}
        className={`icon-button ${round ? "icon-button-round" : ""}`.trim()}
        data-settings-button=""
      >
        <SettingsIcon />
      </button>
      {open && (
        <div id={panelId} role="dialog" aria-label={s.label} className="settings-menu" data-settings-menu="">
          <div className="settings-menu-row">
            <span aria-hidden="true">{s.theme}</span>
            <ThemeSwitch label={s.darkMode} />
          </div>
          <hr className="settings-menu-line" />
          <Link href={SHELL_HREF.settings} className="settings-menu-link" onClick={() => close(false)}>
            {s.advanced} <span aria-hidden="true">›</span>
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * The light/dark switch (D-181 Q4: the look and motion of the toggle on yoloadithya.com, rebuilt in
 * Jathag's tokens): a pill with a sun on the left and a moon on the right; a round gold knob slides
 * (motion 3, 240 ms) to the chosen side and carries that side's icon. role="switch", "Dark mode".
 */
export function ThemeSwitch({ label }: { label: string }) {
  const shown = useShownTheme();
  const dark = shown === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      className="theme-switch"
      data-on={dark ? "" : undefined}
      onClick={() => setThemeChoice(dark ? "light" : "dark")}
    >
      <SunIcon className="theme-switch-icon theme-switch-sun" />
      <MoonIcon className="theme-switch-icon theme-switch-moon" />
      <span className="theme-switch-knob" aria-hidden="true">
        <SunIcon className="theme-switch-knob-icon theme-switch-knob-sun" />
        <MoonIcon className="theme-switch-knob-icon theme-switch-knob-moon" />
      </span>
    </button>
  );
}
