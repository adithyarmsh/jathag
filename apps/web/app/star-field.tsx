"use client";

// Background stars (step 0.3.7.2, D-117 item 4; amends D-065). One SVG behind the whole page: one star
// shape in <defs>, reused by a <use> per star. Made in the browser after the page has loaded, so every
// load differs and the server HTML never disagrees with the browser (nothing is rendered on the server).
// The layer covers the body, scrolls with the page, takes no clicks, is hidden from screen readers and
// grows with the page (new stars only in the new area, nothing moves). Every text on the page
// sits on solid surfaces (cards, the header, the Beta band and the footer). Nothing is stored.
// The stars are grouped under SKY_ID so the chart page's desktop gap (app/gap-stars.tsx, D-140) can
// show the very same stars without drawing them twice.
// Since 0.6.3.4 (D-213, spec §1.6) a few stars at a time twinkle (lib/twinkle.ts): Web Animations on
// the stars' own <use> (transform and opacity only, no layout work, no React state per frame), about one
// new twinkle every 0.2 s (0.6 s until 0.6.3.4.A, D-216), only stars on the screen, paused while the tab is hidden, none with reduced
// motion. So that a star can really double its brightness, each star carries its full opacity (its own
// brightness × the theme's --star-strength) instead of the whole layer being dimmed.

import { useEffect, useRef, useState } from "react";
import { runTwinkles, TWINKLE_MS, twinkleKeyframes } from "@/lib/twinkle";

/** The id of the group holding every star (re-used by app/gap-stars.tsx). */
export const SKY_ID = "jathag-sky";
const REDUCED = "(prefers-reduced-motion: reduce)";
import { emptySky, extendSky, STAR_PATH, type StarSky } from "@/lib/stars";

export function StarField() {
  const layer = useRef<HTMLDivElement>(null);
  const group = useRef<SVGGElement>(null);
  const [sky, setSky] = useState<StarSky>(emptySky);
  const skyNow = useRef(sky);
  useEffect(() => {
    skyNow.current = sky;
  }, [sky]);

  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const grow = () => setSky((s) => extendSky(s, Math.ceil(el.clientWidth), Math.ceil(el.clientHeight), Math.random));
    grow();
    const observer = new ResizeObserver(grow);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The twinkles (D-213). Only stars on the screen; the page's scroll position is the view (the layer
  // covers the body from the page's top-left corner).
  useEffect(() => {
    const reduced = window.matchMedia(REDUCED);
    const glowing = new Map<number, Animation>();
    const runner = runTwinkles({
      random: Math.random,
      reduced: () => reduced.matches,
      hidden: () => document.hidden,
      view: () => ({ left: window.scrollX, top: window.scrollY, width: window.innerWidth, height: window.innerHeight }),
      stars: () => skyNow.current.stars,
      busy: (i) => glowing.has(i),
      start: (i) => {
        const el = group.current?.children[i] as SVGElement | undefined;
        const star = skyNow.current.stars[i];
        if (!el || !star || typeof el.animate !== "function") return;
        const strength = parseFloat(getComputedStyle(el).getPropertyValue("--star-strength")) || 0.5;
        const a = el.animate(twinkleKeyframes(star, strength), { duration: TWINKLE_MS });
        glowing.set(i, a);
        a.onfinish = a.oncancel = () => {
          if (glowing.get(i) === a) glowing.delete(i);
        };
      },
    });
    const change = () => {
      for (const a of glowing.values()) {
        if (reduced.matches) a.cancel();
        else if (document.hidden) a.pause();
        else a.play();
      }
      runner.wake();
    };
    reduced.addEventListener("change", change);
    document.addEventListener("visibilitychange", change);
    return () => {
      runner.stop();
      for (const a of glowing.values()) a.cancel();
      reduced.removeEventListener("change", change);
      document.removeEventListener("visibilitychange", change);
    };
  }, []);

  return (
    <div ref={layer} aria-hidden="true" className="star-field">
      {sky.stars.length > 0 && (
        <svg width={sky.width} height={sky.height} className="star-field-svg" focusable="false">
          <defs>
            <path id="jathag-star" d={STAR_PATH} />
          </defs>
          <g id={SKY_ID} ref={group}>
            {sky.stars.map((s, i) => (
              <use
                key={i}
                href="#jathag-star"
                transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) scale(${(s.size / 2).toFixed(3)})`}
                style={{ opacity: `calc(var(--star-strength) * ${s.opacity.toFixed(2)})` }}
              />
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
