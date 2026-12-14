// The sample chart slideshow of "An accurate chart" (step 0.9.8, D-292, design spec §5.5): four frames
// (Rasi South, Rasi North, Navamsa South, Navamsa North), one every 7 s with a 0.5 s cross-fade. A click on
// the chart shows the next frame, a click on a dot that frame; both restart the timer bar. A click on the
// running bar stops the slideshow (the bar shows full) and a second click starts it again (WCAG 2.2.2).
// With reduced motion the first frame stays: nothing advances on its own. Since 0.9.7b.1 (D-309, spec
// §5.6) a sideways swipe on the chart (any touch screen) or the ‹ › buttons (phones) show the previous /
// next frame and restart the bar (swipeStep decides what counts as a swipe). Pure state + one timer, so the
// rules are tested with fake timers (slideshow.test.ts); app/chart-slideshow.tsx only draws the state.

export const FRAME_MS = 7_000;
export const FADE_MS = 500;
export const FRAME_COUNT = 4;

export interface SlideState {
  /** The frame shown, 0–3. */
  index: number;
  /** Advancing on its own (false: stopped by the bar, or reduced motion). */
  running: boolean;
  /** Counts every (re)start of the bar, so its fill animation starts again from the left. */
  run: number;
}

export const initialSlide = (reducedMotion: boolean): SlideState => ({ index: 0, running: !reducedMotion, run: 0 });

/** The next frame (a click or tap on the chart, or the timer); restarts the bar. */
export const nextSlide = (s: SlideState): SlideState => ({ ...s, index: (s.index + 1) % FRAME_COUNT, run: s.run + 1 });

/** The ‹ button or a swipe to the right: the frame before (the last one before the first); restarts the bar. */
export const prevSlide = (s: SlideState): SlideState => ({ ...s, index: (s.index + FRAME_COUNT - 1) % FRAME_COUNT, run: s.run + 1 });

/** A finger must move at least this far sideways (px) for a swipe. */
export const SWIPE_MIN_PX = 40;
/** …and within this angle of horizontal (degrees), so scrolling the page up or down never changes the frame. */
export const SWIPE_MAX_ANGLE = 30;

/**
 * What a finger's move on the chart does: +1 (swiped left: the next frame), −1 (swiped right: the one
 * before) or 0 (too short, or not clearly sideways: nothing; a short tap stays the chart's click).
 */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_MIN_PX) return 0;
  if (Math.abs(dy) > Math.abs(dx) * Math.tan((SWIPE_MAX_ANGLE * Math.PI) / 180)) return 0;
  return dx < 0 ? 1 : -1;
}

/** A dot: that frame, the bar restarted. */
export const goToSlide = (s: SlideState, index: number): SlideState => ({ ...s, index: ((index % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT, run: s.run + 1 });

/** The running bar: stop, or start again (from an empty bar). */
export const toggleSlides = (s: SlideState): SlideState => ({ ...s, running: !s.running, run: s.run + 1 });

/** One slideshow with its timer. `onChange` gets every new state (React's setState in the component). */
export class Slideshow {
  state: SlideState;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    reducedMotion: boolean,
    private readonly onChange: (s: SlideState) => void = () => {},
  ) {
    this.state = initialSlide(reducedMotion);
    this.arm();
  }

  /** Tells the page the starting state (on mount: stopped with reduced motion, unlike the server's first paint). */
  sync() {
    this.onChange(this.state);
  }
  next() {
    this.set(nextSlide(this.state));
  }
  prev() {
    this.set(prevSlide(this.state));
  }
  go(index: number) {
    this.set(goToSlide(this.state, index));
  }
  /** The bar: on the current frame, stop or start; another dot shows its frame. */
  toggle() {
    this.set(toggleSlides(this.state));
  }
  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private set(s: SlideState) {
    this.state = s;
    this.onChange(s);
    this.arm();
  }
  private arm() {
    this.dispose();
    if (this.state.running) this.timer = setTimeout(() => this.next(), FRAME_MS);
  }
}
