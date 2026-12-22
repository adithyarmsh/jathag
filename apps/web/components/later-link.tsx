"use client";

// The shell's links (header, phone menu, footer), step 1.0.1.a. Next loads the page behind every link on
// the screen in the background ("prefetch") as soon as the page starts. On /chart that downloaded the home
// and About pages while the visitor was still waiting for the chart, about 0.4 s of the first screen on a
// 4G phone. These links start that background loading a few seconds later instead; everything else is a
// normal Next link (same markup, same in-app navigation), and following one before that simply loads the page.

import Link from "next/link";
import { useSyncExternalStore, type ComponentProps } from "react";

/** How long after the first page starts the shell's links may load their pages in the background. */
export const PREFETCH_AFTER_MS = 4000;

let ready = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const waiting = new Set<() => void>();

function subscribe(onReady: () => void) {
  waiting.add(onReady);
  if (!ready) {
    timer ??= setTimeout(() => {
      ready = true;
      for (const f of [...waiting]) f();
    }, PREFETCH_AFTER_MS);
  }
  return () => {
    waiting.delete(onReady);
  };
}

export function LaterLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const now = useSyncExternalStore(subscribe, () => ready, () => false);
  return <Link {...props} prefetch={now ? null : false} />;
}
