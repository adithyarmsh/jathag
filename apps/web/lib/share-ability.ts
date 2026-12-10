// What the Share pop-up offers on this device (step 0.8.7a, D-284, design spec §13.6, FR-DL-08):
// - "phone": the browser can open the device's share sheet (navigator.share) AND the main pointer is
//   coarse (a touch screen). Then "Share link", and "Share image" / "Share PDF" where the browser can hand
//   that kind of file to the share sheet (navigator.canShare({ files })); otherwise that button is left out
//   and the download stays.
// - "desktop": everything else (laptops, desktops, a touch laptop's browser without the share sheet):
//   "Copy link", "WhatsApp", "Email", and the downloads only (most laptop browsers cannot hand files to
//   other apps, D-284).
// Pure: the browser bits are passed in, so the choice is tested without a browser (share-ability.test.ts).

export type ShareMode = "phone" | "desktop";

export interface ShareEnv {
  /** navigator.share exists. */
  hasShare: boolean;
  /** matchMedia("(pointer: coarse)").matches */
  coarsePointer: boolean;
}

export function shareMode(env: ShareEnv): ShareMode {
  return env.hasShare && env.coarsePointer ? "phone" : "desktop";
}

/** Which files this phone can pass to the share sheet (only asked on phones). */
export interface FileShare {
  image: boolean;
  pdf: boolean;
}

type NavLike = { share?: unknown; canShare?: (data: { files: File[] }) => boolean };

/** Reads the environment from the browser (false for both on the server or in old browsers). */
export function browserShareEnv(nav: NavLike | undefined = globalThis.navigator, win: Pick<Window, "matchMedia"> | undefined = globalThis.window): ShareEnv {
  let coarse = false;
  try {
    coarse = !!win?.matchMedia?.("(pointer: coarse)").matches;
  } catch {
    coarse = false;
  }
  return { hasShare: typeof nav?.share === "function", coarsePointer: coarse };
}

/** Whether a PNG and a PDF can go to the share sheet, tested with tiny stand-in files of those types. */
export function browserFileShare(nav: NavLike | undefined = globalThis.navigator): FileShare {
  const can = (name: string, type: string) => {
    try {
      return typeof nav?.canShare === "function" && typeof File === "function" && nav.canShare({ files: [new File([""], name, { type })] });
    } catch {
      return false;
    }
  };
  return { image: can("chart.png", "image/png"), pdf: can("chart.pdf", "application/pdf") };
}

/** A share sheet closed without choosing anything is not an error (the browser says "AbortError"). */
export function isCancelledShare(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { name?: unknown }).name === "AbortError";
}

/**
 * The browser refused because the tap is too long ago (the file took a while to make): "NotAllowedError".
 * The made file is then kept, and the next tap of the same button shares it at once.
 */
export function isActivationRefusal(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { name?: unknown }).name === "NotAllowedError";
}
