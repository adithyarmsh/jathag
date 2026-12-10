// Step 0.8.5 "About and Privacy text fixes" (D-271, FR-UI-06): the new texts from docs/content/about-page.md
// reach the About page and its pop-ups, nothing on the site still says downloads are coming, each legal part
// shows its own "Last updated" date (section and full-text pop-up), and the home "Good to know" is unchanged.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutPage, LegalFullText } from "../app/about/about-page";
import en from "../messages/en.json";
import about from "../messages/en-about.json";
import { LEGAL_IDS, legalPart, updatedDate, updatedLine, type LegalId } from "./about";
import { goodToKnowQuestions } from "./good-to-know";

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
const page = decode(renderToStaticMarkup(createElement(AboutPage, { start: "about" })));
const full = (id: LegalId) => decode(renderToStaticMarkup(createElement(LegalFullText, { part: legalPart(id), newTab: en.about.newTab })));
const section = (id: LegalId, heading: string) => legalPart(id).sections.find((s) => s.heading.startsWith(heading))!;
const text = (v: unknown) => JSON.stringify(v);

describe("About: what you can do today and what is coming (D-271 item 2)", () => {
  const { today, coming } = about.intro;

  it("\"What you can do today\" has the download and share line (0.8.7a, D-284), on the page", () => {
    const line = "Download or share your chart as an image or as a PDF report with the parts you choose, or send someone a link to it.";
    expect(today.items).toContain(line);
    expect(page).toContain(line);
  });

  it("\"Coming\" no longer lists downloads or a report link next to each explanation", () => {
    expect(coming.items.join(" ")).not.toMatch(/download|report/i);
    expect(page).not.toContain("Downloads of your chart and report.");
    expect(page).not.toContain("report an issue right next to each explanation");
  });

  it("the FAQ download answer is the new text (0.8.7a: \"Share\" and the link, D-284)", () => {
    const q = about.faq.groups.flatMap((g) => g.questions).find((x) => x.id === "faq-download")!;
    expect(q.blocks).toEqual([
      { p: 'Yes. Press "Share" above your chart to save it as an image, or to make a PDF report with the parts you choose. Both are made on your own device, and you can print the PDF. The same button gives you a link to the chart that you can send to someone.' },
    ]);
  });
});

describe("Privacy (D-271 item 2)", () => {
  const privacy = legalPart("privacy");

  it("\"In short\" names the Gmail mailbox", () => {
    expect(privacy.inShort).toContain("If you email us, your message is kept in our mailbox at Gmail (run by Google) for at most 12 months.");
  });

  it("§3 has the \"Emails you send us\" row (in the pop-up's table) and the new \"What we do not collect\"", () => {
    expect(text(section("privacy", "3."))).toContain("Emails you send us: your email address and what you write (including any birth details you choose to add)");
    expect(full("privacy")).toContain("Our mailbox, run by Google (Gmail)");
    expect(full("privacy")).toContain("no account, phone number or password; no email address unless you write to us;");
  });

  it("§4 says downloads are made on the device; §8 has the Google (Gmail) bullet; §16 no longer lists downloads", () => {
    expect(text(section("privacy", "4."))).toContain("Downloads (the chart image and the PDF report) are made by your browser on your device; nothing is sent to us when you download.");
    expect(text(section("privacy", "8."))).toContain("**Google** (Gmail) holds our mailbox, jathagapp@gmail.com.");
    expect(full("privacy")).toContain("apart from any you chose to put in an email to us.");
    expect(text(section("privacy", "16."))).not.toMatch(/download/i);
  });
});

describe("nothing on the site says downloads are coming", () => {
  it("en.json and en-about.json", () => {
    for (const texts of [en, about]) {
      const all = text(texts);
      expect(all).not.toMatch(/downloads? (are|is) coming/i);
      expect(all).not.toMatch(/downloads? of your chart/i);
    }
  });
});

describe("\"Last updated\": one date per legal part (D-271 item 3)", () => {
  it("Privacy = the 0.8.5 merge date; Terms of use, Disclaimer, Sources and credits stay 10 December 2026", () => {
    expect(updatedDate("privacy")).toBe("10 December 2026");
    for (const id of ["terms", "disclaimer", "sources"] as const) expect(updatedDate(id)).toBe("10 December 2026");
    expect(Object.keys(en.about.lastUpdatedDates)).toEqual([...LEGAL_IDS]);
  });

  it("each section and its full-text pop-up show the part's own date", () => {
    const html = renderToStaticMarkup(createElement(AboutPage, { start: "about" }));
    for (const id of LEGAL_IDS) {
      const line = `Last updated: ${updatedDate(id)}`;
      expect(updatedLine(legalPart(id))).toBe(line);
      const at = html.indexOf(`<section id="${id}"`);
      expect(decode(html.slice(at, html.indexOf("</section>", at)))).toContain(line);
      expect(full(id)).toContain(line);
    }
  });
});

describe("home \"Good to know\" unchanged (it shares the FAQ source)", () => {
  it("the same five Getting started questions", () => {
    expect(goodToKnowQuestions().map((q) => q.id)).toEqual(["faq-what-is-jathag", "faq-free", "faq-what-you-need", "faq-sign-up", "faq-who-for"]);
  });
});
