// The home page itself (moved out of app/(home)/page.tsx in 0.8.7c, so the page can decide the Privacy notice on
// the server and tests can render the view).
import { getMessages, richText } from "@/lib/i18n";
import { goodToKnowQuestions } from "@/lib/good-to-know";
import type { HomeSample } from "@/lib/home-sample";
import { BirthForm } from "./birth-form";
import { GoodToKnow } from "./good-to-know";
import { HomeFeatures } from "./home-features";
import { SamplePanel } from "./sample-panel";
import { SkyNow } from "./sky-now";


// "Birth chart" in Indian languages, ordered by number of first-language
// speakers (Census of India 2011). These stay the same in every page language.
const nativeWords = [
  { lang: "hi", name: "Hindi", word: "कुंडली" },
  { lang: "bn", name: "Bengali", word: "কোষ্ঠী" },
  { lang: "te", name: "Telugu", word: "జాతకం" },
  { lang: "ta", name: "Tamil", word: "ஜாதகம்" },
  { lang: "kn", name: "Kannada", word: "ಜಾತಕ" },
  { lang: "ml", name: "Malayalam", word: "ജാതകം" },
];

/** The whole home page (design spec §5.5, D-292): hero with the form → feature section → questions section.
 *  `privacyNotice`: the 30-day Privacy-update line under the form (D-289 item 5); `sample`: the sample
 *  chart's values for the current moment (app/home-sample-cached.ts; null when they could not be worked
 *  out: then no sky card, no floating panel and no sample pictures, and nothing else moves). Both decided
 *  on the server by app/(home)/page.tsx. */
export function HomeView({ privacyNotice = false, sample = null }: { privacyNotice?: boolean; sample?: HomeSample | null }) {
  const t = getMessages();

  return (
    <>
      {/* Three sections between the header and the footer (spec §5.5): the hero with the form, the feature
          section, the questions section; 72 px apart from 1024 px, 48 px below (spacing tokens). The chart
          itself opens on its own page, /chart (step 0.5.1, D-138). */}
      <main className="home-main page-frame flex w-full max-w-[1168px] flex-1 flex-col px-4 pt-3 pb-6 sm:px-6 sm:pt-4 sm:pb-8 lg:pt-8 lg:pb-16">
        {/* B2 split from 1024 px (spec §1.5): form column 440 px with a 48 px gap, from 1200 px 480 px and
            80 px. Below 1024 px one column: words + heading + intro → form. */}
        <div className="home-grid grid grid-cols-1 items-start gap-6">
        {/* Left on desktop: the words, heading and intro, and from 1024 px "Sky right now". No solid fill
            since 0.8.4.2.A (D-268): the stars, their twinkles and the shooting star show behind the hero text,
            in front of the sky colour. */}
        <section aria-labelledby="hero-title" className="hero lg:pt-3" data-star-through="">
          <div className="hero-intro pt-1 lg:pt-0">
            <ul
              aria-label={t.hero.nativeWordsLabel}
              className="flex flex-wrap gap-x-3.5 gap-y-1 text-[14px] leading-[22px] text-muted lg:gap-x-[18px] lg:text-base lg:leading-6"
            >
              {nativeWords.map((w) => (
                <li key={w.lang}>
                  <span lang={w.lang} title={w.name}>
                    {w.word}
                  </span>
                </li>
              ))}
            </ul>

            <h1 id="hero-title" className="type-display type-hero mt-4 max-w-[540px] text-balance lg:mt-6">
              {richText(t.hero.title, (part, key) => (
                <em key={key} className="hero-em">
                  {part}
                </em>
              ))}
            </h1>

            <p className="type-body-lg mt-4 max-w-[500px] text-pretty text-muted lg:mt-6">
              {richText(t.hero.intro, (part, key) => (
                <span key={key} className="soft-highlight">
                  {part}
                </span>
              ))}
            </p>
          </div>

          {/* From 1024 px only (CSS); left out when the values could not be worked out (FR-HOME-08). */}
          {sample?.sky && <SkyNow sky={sample.sky} t={t} />}
        </section>

        {/* Right on desktop: the birth form; "Generate my chart" opens /chart */}
        <BirthForm t={t} privacyNotice={privacyNotice} />
        </div>

        <HomeFeatures sample={sample} t={t} />

        {/* Last, above the footer: the questions, and from 1024 px the floating sample cards. */}
        <GoodToKnow
          heading={t.hero.goodToKnow}
          more={t.hero.moreQuestions}
          start={t.hero.makeOwnChart}
          explore={t.home.panel.explore}
          newTab={t.about.newTab}
          questions={goodToKnowQuestions()}
          panel={sample ? <SamplePanel v={sample.panel} t={t} /> : null}
        />
      </main>
    </>
  );
}
