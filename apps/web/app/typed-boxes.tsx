"use client";

// The typed date and time boxes of the birth form (step 0.9.7a2.1, D-299 item 8, D-305 item 4, spec §5.2).
// `NumberBox`: Day, Year, Hour, Minute, Seconds; `MonthBox`: the Month combobox (WAI-ARIA combobox with a
// listbox popup). The rules (what is kept, when focus moves on, the month matcher, the pasted date) are in
// lib/typed-entry.ts; the form (birth-form.tsx) holds the texts and decides when errors show.
// Shared behaviour: the number keypad on phones (inputmode="numeric"); focusing a filled box selects its
// contents so typing replaces them; Backspace in an empty box goes to the previous box (caret at its end).

import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { useEarlyText } from "@/components/use-early-input";
import { matchMonth, monthLabel, monthOnLeave, monthOptions, type MonthOption } from "@/lib/typed-entry";

/** Focus a box; `caretEnd` puts the caret after its text instead of selecting it (Backspace from the next box). */
export function focusBox(id: string, caretEnd = false) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (!el) return;
  if (caretEnd) el.dataset.caretEnd = "1";
  el.focus();
}

/** On focus: select a filled box's text (so typing replaces it), or put the caret at the end when asked. */
function selectOnFocus(el: HTMLInputElement) {
  if (el.dataset.caretEnd) {
    delete el.dataset.caretEnd;
    const n = el.value.length;
    el.setSelectionRange(n, n);
    return;
  }
  if (!el.value) return;
  el.select();
  // A mouse or tap focus would place the caret on mouse-up and undo the selection: select once more after
  // it, unless something was typed in the meantime.
  const before = el.value;
  requestAnimationFrame(() => {
    if (document.activeElement === el && el.value === before) el.select();
  });
}

interface BoxBase {
  id: string;
  label: string;
  placeholder?: string;
  invalid: boolean;
  describedBy?: string;
  /** Backspace in the empty box goes here. */
  previousId?: string;
  onLeave: () => void;
  className?: string;
}

/** A typed number box (Day, Year, Hour, Minute, Seconds). */
export function NumberBox({
  id,
  label,
  placeholder,
  value,
  max,
  full,
  nextId,
  onText,
  onPaste,
  invalid,
  describedBy,
  previousId,
  onLeave,
  className = "",
}: BoxBase & {
  value: string;
  /** Most digits it takes. */
  max: number;
  /** When the typed text is complete: focus moves to `nextId`. */
  full?: (text: string) => boolean;
  nextId?: string;
  onText: (text: string) => void;
  /** A paste handler that may take the whole paste (the Day box: "14/08/1992"); true = handled. */
  onPaste?: (text: string) => boolean;
}) {
  const clean = (text: string) => text.replace(/\D/g, "").slice(0, max);
  // Typed before the page's code started (D-316): the same digits; focus stays where the visitor put it.
  const ref = useRef<HTMLInputElement>(null);
  useEarlyText(ref, value, (text, focused) => {
    onText(clean(text));
    if (!focused) onLeave();
    return clean(text);
  });
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={max}
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy || undefined}
        onFocus={(e) => selectOnFocus(e.currentTarget)}
        onBlur={onLeave}
        onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
          if (onPaste && onPaste(e.clipboardData.getData("text"))) e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (e.key === "Backspace" && previousId && e.currentTarget.value === "") {
            e.preventDefault();
            focusBox(previousId, true);
          }
        }}
        onChange={(e) => {
          const text = clean(e.target.value);
          onText(text);
          // Moves on only when a digit was added (not on deleting) and the box is complete.
          if (nextId && full && text.length > value.length && full(text)) focusBox(nextId);
        }}
        className="form-input typed-box tabular-nums"
      />
    </div>
  );
}

/** What the Month box keeps of the text typed into it. */
const monthTyped = (text: string) => text.replace(/[^a-zA-Z0-9]/g, "").slice(0, 9);

/** The list's room: about six rows (44 px each) plus its padding. */
const ROW = 44;
const LIST_MAX = ROW * 6.5 + 8;

/**
 * The Month box: a combobox (D-299 item 8). Typing 8 or 08 picks August; letters filter by the start of
 * the name ("J" → Jan, Jun, Jul); one match left is chosen and focus moves on; a click or tap opens the
 * list "01 Jan" … "12 Dec"; arrows move, Enter picks, Esc closes; a chosen month shows "08 · Aug".
 * `text` is what the box shows (a chosen month = its label); the form reads the month back from it.
 */
export function MonthBox({
  id,
  label,
  placeholder,
  text,
  onText,
  full,
  short,
  nextId,
  invalid,
  describedBy,
  previousId,
  onLeave,
  className = "",
}: BoxBase & {
  text: string;
  onText: (text: string) => void;
  /** Month names, full ("August", for matching letters) and short ("Aug", shown). */
  full: readonly string[];
  short: readonly string[];
  nextId: string;
}) {
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<MonthOption[]>(() => monthOptions(short));
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<{ above: boolean; maxHeight: number }>({ above: false, maxHeight: LIST_MAX });

  const monthOf = (t: string) => {
    const i = short.findIndex((_, k) => monthLabel(k + 1, short) === t);
    return i >= 0 ? i + 1 : null;
  };
  const chosen = monthOf(text);
  // The text as last set: a choice that moves focus on blurs this box before the form re-renders.
  const latest = useRef(text);
  useEffect(() => {
    latest.current = text;
  }, [text]);
  const setText = (t: string) => {
    latest.current = t;
    onText(t);
  };

  function choose(month: number, moveOn = true) {
    setText(monthLabel(month, short));
    setOpen(false);
    setActive(-1);
    if (moveOn) focusBox(nextId);
  }

  function openWith(list: MonthOption[], activeMonth: number | null) {
    setOptions(list);
    const i = activeMonth ? list.findIndex((o) => o.month === activeMonth) : 0;
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  }

  /** The full list (a click or tap, Arrow down), the chosen month marked. */
  function openAll() {
    openWith(monthOptions(short), chosen);
  }

  // Typed before the page's code started (D-316): "8", "08" or "Aug" becomes "08 · Aug" as usual, but focus
  // stays where the visitor put it.
  useEarlyText(inputRef, text, (raw, focused) => {
    const typed = monthTyped(raw);
    const m = matchMonth(typed, full, short);
    const month = m.kind === "chosen" ? m.month : focused ? null : monthOnLeave(typed, full, short);
    if (month) choose(month, false);
    else {
      setText(typed);
      if (focused && (m.kind === "all" || m.kind === "options")) openWith(m.options, null);
    }
    if (!focused) onLeave();
    return month ? monthLabel(month, short) : typed;
  });

  function type(raw: string, deleting: boolean) {
    // Deleting from a chosen "08 · Aug" empties the box; typing after it keeps only what was typed (typing
    // over the selected label, as after a focus, is simply the new text).
    let typed = raw;
    if (chosen) typed = deleting ? "" : raw.startsWith(text) ? raw.slice(text.length) : raw;
    typed = monthTyped(typed);
    const m = matchMonth(typed, full, short);
    if (m.kind === "chosen") return choose(m.month);
    setText(typed);
    if (m.kind === "all" || m.kind === "options") openWith(m.options, null);
    else setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openAll();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + options.length) % options.length);
    } else if (e.key === "Enter") {
      if (open && options[active]) {
        e.preventDefault(); // pick the month, don't submit the form
        choose(options[active]!.month);
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault(); // closes the list only, not the pop-up around the form
        setOpen(false);
      }
    } else if (e.key === "Backspace" && previousId && e.currentTarget.value === "") {
      e.preventDefault();
      focusBox(previousId, true);
    }
  }

  // Where the list fits: below the box, or above it when the visible area (above the on-screen keypad on
  // phones, D-305 4a) has more room there; it scrolls when shorter than six rows. Measured again when the
  // keypad comes up or the page scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const box = inputRef.current?.getBoundingClientRect();
      if (!box) return;
      const vv = window.visualViewport;
      const top = (vv?.offsetTop ?? 0) + 64; // under the sticky header
      const bottom = (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight) - 8;
      const below = bottom - box.bottom - 4;
      const above = box.top - top - 4;
      const want = Math.min(LIST_MAX, options.length * ROW + 8);
      const up = below < want && above > below;
      setPlace({ above: up, maxHeight: Math.max(ROW * 2 + 8, Math.min(LIST_MAX, up ? above : below)) });
    };
    measure();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", measure);
    vv?.addEventListener("scroll", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      vv?.removeEventListener("resize", measure);
      vv?.removeEventListener("scroll", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, options.length]);

  // Keep the active row in view while arrowing through the list.
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  return (
    <div className={`relative ${className}`.trim()}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <span className="select-wrap">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          inputMode="numeric"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          value={text}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy || undefined}
          onFocus={(e) => selectOnFocus(e.currentTarget)}
          onClick={() => {
            if (!open) openAll();
          }}
          onChange={(e) => type(e.target.value, (e.nativeEvent as InputEvent).inputType?.startsWith("delete") ?? false)}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setOpen(false);
            // Left with a number still waiting ("1") or a single match: that month (no move on).
            const now = latest.current;
            if (now && !monthOf(now)) {
              const m = monthOnLeave(now, full, short);
              if (m) choose(m, false);
            }
            onLeave();
          }}
          className="form-input typed-box month-box tabular-nums"
        />
      </span>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!open}
        style={{ maxHeight: place.maxHeight }}
        className={`month-list ${place.above ? "month-list-above" : ""}`.trim()}
      >
        {options.map((o, i) => (
          <li
            key={o.month}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // mousedown would blur the box (closing the list) before the click lands
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(o.month)}
            onMouseEnter={() => setActive(i)}
            className={i === active ? "month-option month-option-active" : "month-option"}
          >
            <span className="month-number tabular-nums">{o.number}</span>{" "}
            <span>
              {o.bold > 0 ? (
                <>
                  <b>{o.short.slice(0, o.bold)}</b>
                  {o.short.slice(o.bold)}
                </>
              ) : (
                o.short
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
