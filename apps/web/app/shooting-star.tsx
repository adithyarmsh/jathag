"use client";

// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2; tuned in 0.6.1.1, D-167 item 2): a 2 px
// gold streak in the theme's full star colour about once every 10–20 s, about 3 s long (0.6.3.4, D-213), in a random
// direction, starting and ending anywhere except the top and bottom 10% of the screen; on wide screens
// mostly in the empty side margins and the gaps between sections (lib/shooting-star.ts). It sits in a fixed layer BEHIND everything, just above the
// background stars (app/star-field.tsx; the same z-index, later in the page, so it is drawn over them),
// so every card, band and section with a solid background covers it: it never crosses text. No clicks,
// hidden from screen readers, nothing stored, no dependency (the browser's Web Animations).
// - With prefers-reduced-motion it is not rendered at all (and it goes away if that setting is switched
//   on while the page is open).
// - While the tab is hidden nothing runs: the wait starts again when the tab is shown.

import { useEffect, useRef, useState } from "react";
import { flightKeyframes, flightStyle, nextGap, planFlight, type Block } from "@/lib/shooting-star";

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * The page's blocks on the screen right now (D-167 item 2): the header, the Beta band, the fixed details
 * bar, every section of the page, every outer card and the footer. What is left is the side margins and
 * the gaps between sections, where the star prefers to fly on wide screens.
 */
export const BLOCK_SELECTOR = "header, footer, main section, .card-outer, .details-sticky, .beta-band";

function pageBlocks(): Block[] {
  const blocks: Block[] = [];
  for (const el of document.querySelectorAll(BLOCK_SELECTOR)) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.bottom > 0 && r.top < window.innerHeight) blocks.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  return blocks;
}

export function ShootingStar() {
  const [on, setOn] = useState(false);

  // Rendered only when motion is welcome (never on the server, never with reduced motion).
  useEffect(() => {
    const reduced = window.matchMedia(REDUCED);
    const update = () => setOn(!reduced.matches);
    update();
    reduced.addEventListener("change", update);
    return () => reduced.removeEventListener("change", update);
  }, []);

  return on ? <ShootingStarLayer /> : null;
}

function ShootingStarLayer() {
  const streak = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = streak.current;
    if (!el || typeof el.animate !== "function") return;
    let timer: number | undefined;
    let flight: Animation | undefined;
    const stop = () => {
      window.clearTimeout(timer);
      timer = undefined;
      flight?.cancel();
      flight = undefined;
    };
    const fly = () => {
      const f = planFlight(window.innerWidth, window.innerHeight, Math.random, pageBlocks());
      Object.assign(el.style, flightStyle(f));
      flight = el.animate(flightKeyframes(f), { duration: f.duration, easing: "cubic-bezier(0.3, 0, 0.7, 1)" });
      flight.onfinish = schedule;
    };
    const schedule = () => {
      stop();
      if (document.hidden) return;
      timer = window.setTimeout(fly, nextGap(Math.random));
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  return (
    <div aria-hidden="true" className="shooting-star-layer">
      <div ref={streak} className="shooting-star" />
    </div>
  );
}
