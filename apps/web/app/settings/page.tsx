import { PlaceholderPage, placeholderMetadata } from "@/components/placeholder-page";
import { ThemeChoiceCard } from "@/components/theme-choice";
import { getMessages } from "@/lib/i18n";

export const metadata = placeholderMetadata("settings");

export default function Page() {
  return (
    <PlaceholderPage page="settings">
      <ThemeChoiceCard t={getMessages().header.theme} />
    </PlaceholderPage>
  );
}
