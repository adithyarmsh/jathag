"use client";

// Phones (< 640 px, design spec §1.5): true while the window is that narrow. Shared by the sign strip
// (0.6.3.2) and the phone declutter (0.7.5.1). On the server (and in server-rendered tests) it is false,
// so the wide layout is the default; layout differences that must also hold before any script runs are
// done in CSS instead (`max-sm:` / `sm:` classes).

import { useSyncExternalStore } from "react";

export const PHONE_QUERY = "(width < 40rem)";

const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export const usePhone = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
