"use client";

// The Settings page's theme choice (D-181, design spec §12; FR-UI-02): Light / Dark / Match device. The
// settings menu's switch only knows Light and Dark; "Match device" is stored as a choice of its own here,
// so the device's setting is followed only when it was chosen. Until the full Settings page (0.8.2) this
// is the one working setting on that page.

import type { Messages } from "@/lib/i18n";
import { Card } from "./card";
import { setThemeChoice, useThemeChoice } from "./theme-store";
import { Toggle } from "./toggle";

export function ThemeChoiceCard({ t }: { t: Messages["header"]["theme"] }) {
  const choice = useThemeChoice();
  return (
    <Card as="section" aria-labelledby="theme-choice" className="mt-6 flex flex-col items-start gap-3 lg:p-8" data-theme-choice="">
      <h2 id="theme-choice" className="type-h3">
        {t.label}
      </h2>
      <Toggle
        label={t.label}
        value={choice}
        onChange={setThemeChoice}
        options={[
          { value: "light", label: t.light },
          { value: "dark", label: t.dark },
          { value: "system", label: t.system },
        ]}
      />
    </Card>
  );
}
