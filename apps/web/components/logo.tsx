// The Jathag logo's shapes as inline SVG (design spec §3.13, D-278). © Jathag. All rights reserved; not
// covered by the AGPL-3.0 (see lib/logo.ts and README, Licence). Always decorative (aria-hidden): the
// word "Jathag" beside it carries the name. Filled with currentColor, so the parent's text colour
// (`text-accent`) colours it.

import { DOT_R, LOGO_GRID, MARK_DOTS, MARK_PATH, STAR_PATH } from "@/lib/logo";

export function LogoShape({ kind, size, className }: { kind: "mark" | "star"; size: number; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${LOGO_GRID} ${LOGO_GRID}`}
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
      data-logo={kind}
    >
      <path d={kind === "mark" ? MARK_PATH : STAR_PATH} />
      {kind === "mark" && MARK_DOTS.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={DOT_R} />)}
    </svg>
  );
}
