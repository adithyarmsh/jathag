// /settings (step 0.8.2, design spec §12): the server shell; the page itself is app/settings/settings-page.tsx
// (everything on it lives in this browser). Its title and description come from en.json pages.settings;
// noindex like every personal page (D-275).

import { placeholderMetadata } from "@/components/placeholder-page";
import { getMessages } from "@/lib/i18n";
import { SettingsPage } from "./settings-page";

export const metadata = placeholderMetadata("settings");

export default function Page() {
  const m = getMessages();
  return <SettingsPage t={{ page: m.pages.settings, s: m.settingsPage, theme: m.header.theme }} />;
}
