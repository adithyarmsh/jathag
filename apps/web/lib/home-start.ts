// "Make your own chart ↑" in the home page's questions section (step 0.9.7a.1.B, D-303, FR-HOME-06,
// design spec §5.5): back up to the home page's birth form and into its first box (Name). The scroll is
// smooth, or instant with reduced motion; html's scroll-padding-top keeps the card clear of the sticky
// header. The focus moves without a second scroll of its own, so the smooth scroll is not cut short.

/** The home page's birth form card (the hero's right column); the pop-up forms are never inside it. */
export const HOME_FORM_SELECTOR = ".home-grid .birth-form";

export function goToBirthForm(doc: Document = document): boolean {
  const card = doc.querySelector<HTMLElement>(HOME_FORM_SELECTOR);
  const first = card?.querySelector<HTMLElement>("form input, form select, form textarea");
  if (!card || !first) return false;
  const win = doc.defaultView;
  const reduce = win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  card.scrollIntoView({ block: "start", behavior: reduce ? "instant" : "smooth" });
  first.focus({ preventScroll: true });
  return true;
}
