// Error codes from the chart and place-search API (packages/api/src/errors.ts) → which form field
// the friendly message is shown next to (FR-IN-08). The words themselves are in
// messages/en.json under "errors" (D-063); raw codes are never shown.

import type { ApiErrorCode } from "@jathag/api";
import type { Messages } from "./i18n";

export type FormField = "date" | "time" | "place" | "form";

/** Every API error code and the field it belongs to. A new code fails the type check until added. */
export const ERROR_FIELD: Record<ApiErrorCode, FormField> = {
  INVALID_REQUEST: "form",
  REQUEST_TOO_LARGE: "form",
  INVALID_DATE: "date",
  DATE_OUT_OF_RANGE: "date",
  INVALID_TIME: "time",
  NONEXISTENT_LOCAL_TIME: "time",
  AMBIGUOUS_LOCAL_TIME: "time",
  INVALID_REPEATED_TIME: "time",
  MISSING_PLACE: "place",
  INVALID_PLACE: "place",
  INVALID_LOCATION: "place",
  INVALID_TIME_ZONE: "place",
  INVALID_UTC_OFFSET: "place",
  INVALID_CLOCK_CHOICE: "form",
  UNKNOWN_SETTING: "form",
  SETTING_NOT_SUPPORTED: "form",
  INTERNAL_ERROR: "form",
};

export interface FieldError {
  field: FormField;
  code: ApiErrorCode | "network" | "unknown" | "RATE_LIMITED";
  message: string;
}

/** An error code from the API (or none, e.g. a non-JSON reply) → field + friendly message. */
export function errorFor(code: string | undefined, t: Messages["errors"]): FieldError {
  if (code && code in ERROR_FIELD) {
    const c = code as ApiErrorCode;
    return { field: ERROR_FIELD[c], code: c, message: t[c] };
  }
  return { field: "form", code: "unknown", message: t.unknown };
}

export const networkError = (t: Messages["errors"]): FieldError => ({ field: "form", code: "network", message: t.network });

// ── Too many requests (step 0.8.6, D-281, NFR-SEC-02) ─────────────────────────────────────────────
// Vercel's Firewall answers 429 once one address has sent 300 requests to /api/ in 10 minutes. That
// answer comes from Vercel, not from our code, so its body is never read: the status alone decides.
// Nothing retries on its own.

/** True when the answer is Vercel's "Too Many Requests". */
export const isRateLimited = (res: { status: number }): boolean => res.status === 429;

export const rateLimitedError = (t: Messages["errors"]): FieldError => ({ field: "form", code: "RATE_LIMITED", message: t.RATE_LIMITED });

/** One POST /api/chart answer, read the same way by the birth form and the chart page. */
export type ChartAnswer =
  | { kind: "rateLimited" }
  | { kind: "chart"; data: { chart: unknown } }
  | { kind: "error"; data: { error?: { code?: string } } | null };

export async function readChartAnswer(res: Response): Promise<ChartAnswer> {
  if (isRateLimited(res)) return { kind: "rateLimited" };
  const data = await res.json().catch(() => null);
  if (res.ok && data?.chart) return { kind: "chart", data };
  return { kind: "error", data };
}

/** The birth form's problem for an answer that is not a chart (shown under the button, or by its field). */
export function chartAnswerProblem(answer: Exclude<ChartAnswer, { kind: "chart" }>, t: Messages["errors"]): FieldError {
  return answer.kind === "rateLimited" ? rateLimitedError(t) : errorFor(answer.data?.error?.code, t);
}

/** The chart page's error words for an answer that is not a chart; null = the "couldn't reach" box. */
export function chartPageMessage(answer: Exclude<ChartAnswer, { kind: "chart" }>, t: Messages["errors"]): string | null {
  if (answer.kind === "rateLimited") return t.RATE_LIMITED;
  return answer.data ? errorFor(answer.data.error?.code, t).message : null;
}

/** One POST /api/places/search answer: 429 → "rateLimited" (body never read); any other failure throws. */
export async function readSearchAnswer<R>(res: Response): Promise<{ kind: "rateLimited" } | { kind: "results"; results: R[] }> {
  if (isRateLimited(res)) return { kind: "rateLimited" };
  if (!res.ok) throw new Error("search failed");
  const data = (await res.json()) as { results: R[] };
  return { kind: "results", results: data.results };
}
