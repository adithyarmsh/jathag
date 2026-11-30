// "Card grows from its source" (design spec §2 motion 6, D-154): the house card opens out of the tapped
// box of the chart and shrinks back into it (Material "container transform"). Transform and opacity only:
// the card is laid out at its open size and a transform maps it onto the box's rectangle; the animation
// runs from that transform to none (opening) or back (closing). The pure part, tested in
// house-card.test.ts; the component is app/house-card.tsx.

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Opening and closing take about 300 ms with the site's ease-out; reduced motion is a 150 ms fade. */
export const GROW_MS = 300;
export const FADE_MS = 150;

/**
 * The transform (origin: the card's top-left corner) that puts a card laid out at `card` exactly over
 * `box`. Never a zero scale (a box is never empty, but the card must stay invertible).
 */
export function growTransform(box: Rect, card: Rect): string {
  const sx = Math.max(box.width / Math.max(card.width, 1), 0.01);
  const sy = Math.max(box.height / Math.max(card.height, 1), 0.01);
  const dx = box.left - card.left;
  const dy = box.top - card.top;
  return `translate(${round(dx)}px, ${round(dy)}px) scale(${round(sx, 4)}, ${round(sy, 4)})`;
}

const round = (n: number, digits = 2) => {
  const k = 10 ** digits;
  return Math.round(n * k) / k;
};

/** A box of the 400 × 400 drawing, on the screen, given the drawing's rectangle on the screen. */
export function boxOnScreen(box: { x: number; y: number; width: number; height: number }, svg: Rect, drawing = 400): Rect {
  const k = svg.width / drawing;
  return { left: svg.left + box.x * k, top: svg.top + box.y * k, width: box.width * k, height: box.height * k };
}
