"use client";

// Toggle (segmented, design spec §3.3): a pill with 1 px field-border and 3 px padding, options 38 px
// high; the selected option is filled gold and the fill slides (motion 3, 240 ms; instant with reduced
// motion). role="radiogroup" + role="radio" with arrow keys (one Tab stop, as a radio group).
// `value` may be null: nothing selected yet (AM / PM, D-094), then there is no fill.
// For forms (0.4.6): `firstId` names the first option (the focus target for an error), `describedBy`
// links hints and errors, `invalid` draws the 2 px error edge (spec §3.4).
// `extras` (step 0.6.1.1.A, D-170): per option, something drawn inside it after the label (the ▾ of the
// chart-type switch) and a click handler that runs after the usual onChange (its double-tap); since 0.6.1.2
// also a label node to show instead of the plain label (the chart name, maybe on two lines).

import { useEarlyPick } from "./use-early-input";
import { useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

export interface ToggleOption<V extends string> {
  value: V;
  label: string;
}

export interface ToggleExtra {
  /** Shown instead of the plain label (same words; e.g. the chart name split over two lines). */
  label?: ReactNode;
  /** Drawn inside the option after its label (decoration: mark it aria-hidden). */
  after?: ReactNode;
  className?: string;
  /** Runs after onChange on every click of this option. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
}

export function Toggle<V extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
  firstId,
  describedBy,
  invalid = false,
  extras,
}: {
  label: string;
  options: readonly ToggleOption<V>[];
  value: V | null;
  onChange: (v: V) => void;
  className?: string;
  firstId?: string;
  describedBy?: string;
  invalid?: boolean;
  extras?: Partial<Record<V, ToggleExtra>>;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = options.findIndex((o) => o.value === value);
  const n = options.length;
  // Picked before the page's code started (D-316).
  const groupRef = useRef<HTMLDivElement>(null);
  useEarlyPick(groupRef, (i) => {
    if (options[i]) onChange(options[i].value);
  });

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + n) % n;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy || undefined}
      aria-invalid={invalid || undefined}
      data-invalid={invalid || undefined}
      className={`toggle ${className}`.trim()}
    >
      {index >= 0 && (
        <span
          aria-hidden="true"
          className="toggle-fill"
          style={{
            width: `calc((100% - 6px - ${(n - 1) * 2}px) / ${n})`,
            transform: `translateX(calc(${index} * (100% + 2px)))`,
          }}
        />
      )}
      {options.map((o, i) => {
        const on = i === index;
        const extra = extras?.[o.value];
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={i === 0 ? firstId : undefined}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index < 0 && i === 0) ? 0 : -1}
            onClick={(e) => {
              onChange(o.value);
              extra?.onClick?.(e);
            }}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={extra?.className ? `toggle-option ${extra.className}` : "toggle-option"}
          >
            {extra?.label ?? o.label}
            {extra?.after}
          </button>
        );
      })}
    </div>
  );
}
