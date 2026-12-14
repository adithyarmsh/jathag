"use client";

// The home page's five smaller feature cards on phones (step 0.9.7b.1, D-309, FR-HOME-09, design spec §5.6):
// one row of slim boxes that scrolls sideways (CSS scroll snap, `.feature-row`), with five dots under it
// showing where the row is (decoration, aria-hidden). The row itself is a list, reachable by keyboard (it
// takes focus, so arrow keys scroll it) and by screen readers. From 640 px the row, its items and this
// wrapper take no box of their own (`display: contents`), so the cards sit in the bento grid exactly as
// before, and the dots are not shown. Which dot is current: lib/feature-row.ts.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { rowDot } from "@/lib/feature-row";

export function FeatureRow({ count, labelledBy, children }: { count: number; labelledBy: string; children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const [dot, setDot] = useState(0);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const first = el.firstElementChild as HTMLElement | null;
        const second = first?.nextElementSibling as HTMLElement | null;
        const step = first && second ? second.offsetLeft - first.offsetLeft : 0;
        setDot(rowDot(el.scrollLeft, step, el.scrollWidth - el.clientWidth, count));
      });
    };
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  return (
    <div className="feature-row-wrap">
      {/* Scrollable on phones, so it takes focus there (arrow keys scroll it); a list of articles. */}
      <ul ref={row} className="feature-row" aria-labelledby={labelledBy} tabIndex={0}>
        {children}
      </ul>
      <div className="feature-dots" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="feature-dot" data-on={i === dot || undefined} />
        ))}
      </div>
    </div>
  );
}
