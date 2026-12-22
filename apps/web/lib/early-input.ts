// What a visitor types, picks or ticks before the page's own code has started counts exactly as if they had
// done it after (step 1.0.1.d, D-316). The pages arrive drawn by the server, so their boxes can be used a
// moment before React has taken them over; React then keeps its own empty values and never hears of it.
//
// Two halves:
//  - EARLY_SCRIPT (in <head>, app/layout.tsx) notes what the page itself does not keep: a pick on a button
//    that acts as a radio (AM | PM, the Settings choices) and a click on a real radio that was already on. It
//    also stops Enter or "Generate my chart" from reloading the page, which would empty every box.
//  - components/use-early-input.ts: each control, as it starts, takes over what is in the page.
//
// The notes are properties on the elements (never attributes, storage or anything sent), dropped once used.

/** On a radiogroup: the option picked early (its index). On a radio input: true = clicked early. */
export const EARLY_PICK = "jathagEarly";
/** On a radiogroup or form: its code has started, the script leaves it alone. */
export const STARTED = "jathagStarted";

/** Runs in <head> before the page is drawn. Written small and old-fashioned: it is sent as it is. */
export const EARLY_SCRIPT = `(function(){try{var d=document,P="${EARLY_PICK}",S="${STARTED}";function at(e){var b=e.target&&e.target.closest?e.target.closest('button[role="radio"]'):null,g=b?b.closest('[role="radiogroup"]'):null;if(!g||g[S])return null;var l=[].slice.call(g.querySelectorAll('button[role="radio"]'));return{g:g,l:l,i:l.indexOf(b)}}d.addEventListener("click",function(e){var x=at(e),t=e.target;if(x)x.g[P]=x.i;else if(t&&t.type==="radio"&&t.tagName==="INPUT"&&!t[S])t[P]=true},true);d.addEventListener("keydown",function(e){var k=e.key,s=k==="ArrowRight"||k==="ArrowDown"?1:k==="ArrowLeft"||k==="ArrowUp"?-1:0,x=s?at(e):null;if(!x)return;e.preventDefault();var n=(x.i+s+x.l.length)%x.l.length;x.g[P]=n;x.l[n].focus()},true);d.addEventListener("submit",function(e){if(e.target&&!e.target[S])e.preventDefault()},true)}catch(e){}})();`;

/** The option of a group picked before its code started (null = none). Marks the group as started. */
export function takeEarlyPick(group: object): number | null {
  const g = group as Record<string, unknown>;
  const pick = g[EARLY_PICK];
  delete g[EARLY_PICK];
  g[STARTED] = true;
  return typeof pick === "number" && pick >= 0 ? pick : null;
}

/** Closed panels: the Settings page's advanced card and the form's "More settings" (hidden by CSS). */
export const CLOSED = "[hidden], [inert], .advanced-panel:not([data-open])";

/** The parts of a radio or checkbox used here. */
export interface CheckedBox {
  checked: boolean;
  closest(selector: string): unknown;
}

/**
 * What a radio or checkbox does with what the page shows as it starts:
 *  - "apply": the visitor chose it (clicked it, or the page shows something else than the code thinks);
 *  - "reset": it sits in a closed panel nobody could reach, so the difference is the browser's own (Firefox
 *    and Chrome bring back old ticks on a reload): the code's value is shown again;
 *  - "none": nothing to do.
 */
export function earlyChecked(el: CheckedBox, checked: boolean): "apply" | "reset" | "none" {
  const e = el as unknown as Record<string, unknown>;
  const clicked = e[EARLY_PICK] === true;
  delete e[EARLY_PICK];
  e[STARTED] = true;
  if (el.checked === checked && !clicked) return "none";
  if (el.closest(CLOSED)) return "reset";
  return "apply";
}
