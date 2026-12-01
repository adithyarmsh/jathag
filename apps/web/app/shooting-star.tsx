"use client";

// The shooting star (step 0.5.5.1, D-164 item 8, design spec §2): a faint gold streak about once every
// 20–40 s, about 1 s long, in a random direction, starting and ending anywhere except the top and bottom
// 10% of the screen (lib/shooting-star.ts). It sits in a fixed layer BEHIND everything, just above the
// background stars (app/star-field.tsx; the same z-index, later in the page, so it is drawn over them),
// so every card, band and section with a solid background covers it: it never crosses text. No clicks,
// hidden from screen readers, nothing stored, no dependency (the browser's Web Animations).
// - With prefers-reduced-motion it is not rendered at all (and it goes away if that setting is switched
//   on while the page is open).
// - While the tab is hidden nothing runs: the wait starts again when the tab is shown.

import { useEffect, useRef, useState } from "react";
import { FLIGHT_MS, flightKeyframes, flightStyle, nextGap, planFlight } from "@/lib/shooting-star";

const REDUCED = "(prefers-reduced-motion: reduce)";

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
      const f = planFlight(window.innerWidth, window.innerHeight, Math.random);
      Object.assign(el.style, flightStyle(f));
      flight = el.animate(flightKeyframes(f), { duration: FLIGHT_MS, easing: "cubic-bezier(0.3, 0, 0.7, 1)" });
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
