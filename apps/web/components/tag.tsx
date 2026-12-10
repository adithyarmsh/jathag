// Tag (design spec §3.11): "Coming soon" (soon colours) and "Active now" (accent-soft). Words, never
// colour alone. (The header's outline pill went with D-275.)

import type { ReactNode } from "react";

export type TagKind = "soon" | "active";

export function Tag({ kind, children, className = "" }: { kind: TagKind; children: ReactNode; className?: string }) {
  return <span className={`tag tag-${kind} ${className}`.trim()}>{children}</span>;
}
