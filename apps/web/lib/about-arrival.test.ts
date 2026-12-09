// One Back from /sources to the chart (0.7.5.3.1 fix round, the founder's report): a reading's "Sources and
// credits" link sets a one-time flag; the About page then opens the Sources text without the pop-up's own
// history entry. Opened directly or from the footer (no flag), the pop-up keeps its entry (D-227).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { arriveWithoutPopupEntry, takeQuietArrival } from "./about-arrival";

const WEB = join(import.meta.dirname, "..");

describe("arriving at /sources from a reading", () => {
  it("the flag is one-time: set by the reading's link, read once, then cleared", () => {
    expect(takeQuietArrival()).toBe(false);
    arriveWithoutPopupEntry();
    expect(takeQuietArrival()).toBe(true);
    expect(takeQuietArrival()).toBe(false);
  });

  it("the About page opens the pop-up without an entry only when the flag is set", () => {
    // no link sets it now (the readings' "i" lost its Sources link, D-251, D-252)
    expect(readFileSync(join(WEB, "components/reading-block.tsx"), "utf8")).not.toContain("arriveWithoutPopupEntry");
    const about = readFileSync(join(WEB, "app/about/about-page.tsx"), "utf8");
    expect(about).toContain("const quiet = takeQuietArrival();");
    expect(about).toContain("if (opensPopup(start)) openPopup(start, !quiet);");
    // the pop-up's own entry stays for every other way in (the buttons on the page, a direct visit)
    expect(about).toMatch(/const openPopup = useCallback\(\(id: LegalId, entry = true\) => \{[\s\S]*?if \(!entry\) return;\n    window\.history\.pushState/);
    expect(readFileSync(join(WEB, "components/site-footer.tsx"), "utf8")).not.toContain("arriveWithoutPopupEntry");
  });
});
