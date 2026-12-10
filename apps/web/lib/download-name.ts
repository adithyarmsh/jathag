// File names of the downloads (step 0.8.4.1, design spec §13.5, FR-DL-05, D-259 item 7):
// `jathag_<name>_<ddmmyyyy>.png` (and `.pdf` from 0.8.4.2).
// - <name>: the chart's name in small letters with every character that is not a letter, a combining mark
//   or a digit of ANY script removed ("D'Souza" → "dsouza"; a Tamil name keeps its letters and vowel signs;
//   spaces, punctuation and emoji go). No name, the default "My chart", or nothing left → "mychart"; the
//   sample → "sample".
// - <ddmmyyyy>: the birth date as entered ("1992-08-14" → "14081992").
// Display-free and pure; never shown in the pop-up (D-260 item 7).

import type { ChartOwner } from "./chart-page";

export type DownloadKind = "png" | "pdf";

export const SAMPLE_FILE_NAME = "sample";
export const OWN_FILE_NAME = "mychart";

/** The name part: small letters, letters / marks / digits of any script only. */
export function fileNamePart(owner: ChartOwner): string {
  if (owner.kind === "sample") return SAMPLE_FILE_NAME;
  // A received chart without a name (0.8.7a) follows the "no name" rule.
  if (owner.kind === "own" || owner.kind === "shared") return OWN_FILE_NAME;
  const kept = owner.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  return kept || OWN_FILE_NAME;
}

/** "1992-08-14" → "14081992". */
export function fileDatePart(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d!.padStart(2, "0")}${m!.padStart(2, "0")}${y}`;
}

export function downloadFileName(owner: ChartOwner, birthDate: string, kind: DownloadKind): string {
  return `jathag_${fileNamePart(owner)}_${fileDatePart(birthDate)}.${kind}`;
}
