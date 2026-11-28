// The "i" pop-up's rules (step 0.5.1, D-139 item 2), pure so they can be tested without a browser:
// - where the floating panel goes (under its "i", kept inside the screen edges);
// - how it opens and closes: hover on pointer devices, click / tap / Enter everywhere.
// The component is components/info-popup.tsx.

/** Gap between the "i" and the panel, and the margin kept from the screen edges (px). */
export const POPUP_GAP = 6;
export const POPUP_EDGE = 12;
/** Widest panel (spec §3.8: 320–360 px). */
export const POPUP_MAX_WIDTH = 340;
/**
 * How long a hover-opened panel stays after the mouse has left both its trigger and the panel: just
 * enough to cross the gap between them (D-148 item 4: "about 0.1 s", was 220 ms).
 */
export const HOVER_CLOSE_DELAY = 100;

/** A timer source (the browser's by default; tests pass their own). */
export interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

const browserTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/**
 * Hover for a trigger and its floating panel (D-148 item 4). The component calls `enter` when the mouse
 * moves onto the trigger or the panel themselves (not onto a wider wrapper around them) and `leave`
 * when it moves off one of them; `onAway` runs once the mouse has been off both for `delay` ms, so
 * crossing the small gap between them never closes it.
 */
export function hoverCloser(onAway: () => void, delay = HOVER_CLOSE_DELAY, timers: Timers = browserTimers) {
  let handle: unknown;
  let pending = false;
  const cancel = () => {
    if (pending) timers.clear(handle);
    pending = false;
  };
  return {
    enter: cancel,
    leave() {
      cancel();
      pending = true;
      handle = timers.set(() => {
        pending = false;
        onAway();
      }, delay);
    },
    cancel,
  };
}

export interface Rect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * The panel's place on the screen (position: fixed): just under the trigger, its left edge at the
 * trigger's left ("start") or its right edge at the trigger's right ("end"), then moved so it stays
 * inside the screen; never wider than the screen minus its margins.
 */
export function popupPosition(trigger: Rect, viewportWidth: number, align: "start" | "end"): { top: number; left: number; width: number } {
  const width = Math.min(POPUP_MAX_WIDTH, viewportWidth - 2 * POPUP_EDGE);
  const wanted = align === "end" ? trigger.right - width : trigger.left;
  const left = Math.min(Math.max(wanted, POPUP_EDGE), viewportWidth - POPUP_EDGE - width);
  return { top: Math.round(trigger.bottom + POPUP_GAP), left: Math.round(left), width };
}

/** Closed, opened by the mouse resting on it ("hover"), or opened on purpose ("click": click, tap, Enter). */
export type PopupState = "closed" | "hover" | "click";

export type PopupEvent =
  | "pointer-enter" // a mouse moves onto the "i" (or its panel)
  | "pointer-leave-timeout" // the mouse has been away for HOVER_CLOSE_DELAY
  | "trigger" // click, tap, Enter or Space on the "i"
  | "escape"
  | "outside"; // a click, tap or focus outside the "i" and the panel

export function nextPopupState(state: PopupState, event: PopupEvent): PopupState {
  switch (event) {
    case "pointer-enter":
      return state === "closed" ? "hover" : state;
    case "pointer-leave-timeout":
      return state === "hover" ? "closed" : state;
    case "trigger":
      // Opened by hover, a click keeps it open; opened by a click, a second click closes it.
      return state === "click" ? "closed" : "click";
    case "escape":
    case "outside":
      return "closed";
  }
}

/** The index card's widest size (step 0.5.2.1: three columns of "Ari Aries"-style pairs). */
export const INDEX_CARD_MAX_WIDTH = 400;

/**
 * Where the index card floats (step 0.5.2.1, D-146 item 2): under its button like the "i" panel, its
 * right edge at the button's right ("end"); but above the button when it would run off the bottom of
 * the screen and there is more room above. `minTop` keeps it clear of what is fixed at the top (header,
 * details bar). `height` is the card's measured height at that width.
 */
export function floatingPosition(
  trigger: Rect,
  viewport: { width: number; height: number },
  height: number,
  { maxWidth = POPUP_MAX_WIDTH, align = "start", minTop = 0 }: { maxWidth?: number; align?: "start" | "end"; minTop?: number } = {},
): { top: number; left: number; width: number } {
  const width = Math.min(maxWidth, viewport.width - 2 * POPUP_EDGE);
  const wanted = align === "end" ? trigger.right - width : trigger.left;
  const left = Math.min(Math.max(wanted, POPUP_EDGE), viewport.width - POPUP_EDGE - width);
  const below = trigger.bottom + POPUP_GAP;
  const above = trigger.top - POPUP_GAP - height;
  const fitsBelow = below + height <= viewport.height - POPUP_EDGE;
  const roomAbove = trigger.top - POPUP_GAP - Math.max(minTop, POPUP_EDGE);
  const roomBelow = viewport.height - POPUP_EDGE - below;
  const top = !fitsBelow && roomAbove > roomBelow ? Math.max(above, Math.max(minTop, POPUP_EDGE)) : below;
  return { top: Math.round(top), left: Math.round(left), width };
}
