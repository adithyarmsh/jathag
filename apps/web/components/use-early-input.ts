"use client";

// The control's side of lib/early-input.ts (step 1.0.1.d, D-316): as a control starts, it takes over what
// the visitor already typed, picked or ticked in the page the server drew. Every control that can be in the
// server's HTML uses one of these; a control made in the browser (a pop-up, the chart page) finds nothing to
// take over. Layout effects, so it happens before the first event and before anything is drawn again.

import { useEffectEvent, useLayoutEffect, type RefObject } from "react";
import { earlyChecked, STARTED, takeEarlyPick } from "@/lib/early-input";

/**
 * A text box. `take` gets the text found in the page when it is not the box's value and gives back what the
 * box shows for it (letters dropped from a number box, for instance); `focused` = still being typed in.
 */
export function useEarlyText(ref: RefObject<HTMLInputElement | null>, value: string, take: (text: string, focused: boolean) => string) {
  const start = useEffectEvent(() => {
    const el = ref.current;
    if (!el || el.value === value) return;
    const shown = take(el.value, document.activeElement === el);
    // The same text needs no writing (the caret stays where it is).
    if (el.value !== shown) el.value = shown;
  });
  useLayoutEffect(() => start(), []);
}

/** A group of radio buttons (components/toggle.tsx). */
export function useEarlyPick(ref: RefObject<HTMLElement | null>, onPick: (index: number) => void) {
  const start = useEffectEvent(() => {
    if (!ref.current) return;
    const i = takeEarlyPick(ref.current);
    if (i !== null) onPick(i);
  });
  useLayoutEffect(() => start(), []);
}

/** Real radios and checkboxes inside `ref`; `checkedOf` = what the code thinks of each. */
export function useEarlyChecked(
  ref: RefObject<HTMLElement | null>,
  checkedOf: (el: HTMLInputElement) => boolean,
  onApply: (el: HTMLInputElement) => void,
) {
  const start = useEffectEvent(() => {
    const boxes = [...(ref.current?.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]') ?? [])];
    // All decided first: putting one radio back changes the others of its group.
    const todo = boxes.map((el) => ({ el, what: earlyChecked(el, checkedOf(el)) }));
    for (const { el, what } of todo) {
      if (what === "reset") el.checked = checkedOf(el);
      // A radio that went off needs nothing: the one that went on says it all.
      else if (what === "apply" && (el.type === "checkbox" || el.checked)) onApply(el);
    }
  });
  useLayoutEffect(() => start(), []);
}

/** The form: from here on its own code answers Enter and the submit button. */
export function useFormStarted(ref: RefObject<HTMLFormElement | null>) {
  useLayoutEffect(() => {
    if (ref.current) (ref.current as unknown as Record<string, unknown>)[STARTED] = true;
  }, [ref]);
}
