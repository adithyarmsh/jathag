// Life-area windows (step 0.3.4, D-028, D-104; twelve one-house areas since 0.6.3.3, D-194): hand-made checks of the rule and the period helper.
// The check on all 29 reference births is in tests/reference/life-areas.test.ts.
import { describe, expect, it } from 'vitest';
import {
  calculateChart,
  DashaInputError,
  dashaRefs,
  GRAHAS,
  LIFE_AREA_HOUSES,
  LIFE_AREAS,
  LifeAreaInputError,
  lifeAreaLinks,
  lifeAreasForChart,
  periodsForLifeArea,
  signsRuledBy,
  vimshottariTimeline,
  type DashaLevel,
  type GrahaCode,
  type LifeAreaId,
  type LifeAreaLinks,
} from '../src/index.ts';

type Signs = Record<GrahaCode, number>;
/** All grahas in Aries unless overridden. */
const signs = (over: Partial<Signs> = {}): Signs => ({ Su: 1, Mo: 1, Ma: 1, Me: 1, Ju: 1, Ve: 1, Sa: 1, Ra: 1, Ke: 7, ...over });
const areasOf = (links: LifeAreaLinks, g: GrahaCode) => links[g].map((l) => l.area);
const linkOf = (links: LifeAreaLinks, g: GrahaCode, a: LifeAreaId) => links[g].find((l) => l.area === a);

/** The one area of each house (Requirements §6.6 v1.24, D-194), written out by hand. */
const AREA_OF_HOUSE: Record<number, LifeAreaId> = {
  1: 'self', 2: 'wealth', 3: 'communication', 4: 'home', 5: 'education', 6: 'health',
  7: 'relationships', 8: 'transformation', 9: 'fortune', 10: 'career', 11: 'gains', 12: 'solitude',
};

describe('the life-area table (Requirements §6.6 v1.24, D-194)', () => {
  it('has twelve areas in house order, exactly one house each', () => {
    expect(LIFE_AREAS).toEqual([
      'self', 'wealth', 'communication', 'home', 'education', 'health',
      'relationships', 'transformation', 'fortune', 'career', 'gains', 'solitude',
    ]);
    expect(LIFE_AREA_HOUSES).toEqual({
      self: [1], wealth: [2], communication: [3], home: [4], education: [5], health: [6],
      relationships: [7], transformation: [8], fortune: [9], career: [10], gains: [11], solitude: [12],
    });
    LIFE_AREAS.forEach((a, i) => expect(LIFE_AREA_HOUSES[a]).toEqual([i + 1]));
  });

  it('sign lords are the standard Parashari ones; Rahu and Ketu rule nothing', () => {
    expect(Object.fromEntries(GRAHAS.map((g) => [g, signsRuledBy(g)]))).toEqual({
      Su: [5], Mo: [4], Ma: [1, 8], Me: [3, 6], Ju: [9, 12], Ve: [2, 7], Sa: [10, 11], Ra: [], Ke: [],
    });
  });
});

describe('the rule (rules or occupies the area house)', () => {
  it('a planet that rules and sits in the same house: one area, two reasons', () => {
    // Aries Lagna, Mars in Aries: rules + occupies house 1 (Self), also rules Scorpio = house 8.
    const l = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Ma: 1 }) });
    expect(l.Ma).toEqual([
      { area: 'self', reasons: [{ kind: 'rules', house: 1, sign: 1 }, { kind: 'occupies', house: 1 }] },
      { area: 'transformation', reasons: [{ kind: 'rules', house: 8, sign: 8 }] },
    ]);
  });

  it('a planet ruling two signs links two areas (plus the one it sits in)', () => {
    // Aries Lagna, Venus in Cancer: rules Taurus (2, Wealth) and Libra (7, Relationships), sits in 4 (Home).
    const l = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Ve: 4 }) });
    expect(l.Ve).toEqual([
      { area: 'wealth', reasons: [{ kind: 'rules', house: 2, sign: 2 }] },
      { area: 'home', reasons: [{ kind: 'occupies', house: 4 }] },
      { area: 'relationships', reasons: [{ kind: 'rules', house: 7, sign: 7 }] },
    ]);
    // Leo Lagna, Jupiter in Leo: rules Sagittarius (5) and Pisces (8), sits in 1.
    const j = lifeAreaLinks({ lagnaSign: 5, signs: signs({ Ju: 5 }) });
    expect(areasOf(j, 'Ju')).toEqual(['self', 'education', 'transformation']);
    // Aries Lagna, Mercury in Virgo: rules Gemini (3) and Virgo (6), sits in 6.
    const m = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Me: 6 }) });
    expect(m.Me).toEqual([
      { area: 'communication', reasons: [{ kind: 'rules', house: 3, sign: 3 }] },
      { area: 'health', reasons: [{ kind: 'rules', house: 6, sign: 6 }, { kind: 'occupies', house: 6 }] },
    ]);
  });

  it('each house links one area only: house 6 is Health alone, house 1 is Self alone', () => {
    const l = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Sa: 1, Ra: 6, Ke: 12 }) });
    expect(areasOf(l, 'Sa')).toEqual(['self', 'career', 'gains']);
    expect(areasOf(l, 'Ra')).toEqual(['health']);
    expect(areasOf(l, 'Ke')).toEqual(['solitude']);
  });

  it('Rahu and Ketu are linked by occupation only, never as a sign lord', () => {
    // Aries Lagna, Rahu in Leo (5), Ketu in Aquarius (11).
    const l = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Ra: 5, Ke: 11 }) });
    expect(l.Ra).toEqual([{ area: 'education', reasons: [{ kind: 'occupies', house: 5 }] }]);
    expect(l.Ke).toEqual([{ area: 'gains', reasons: [{ kind: 'occupies', house: 11 }] }]);
    // Over every Lagna and every sign: exactly one area, by "occupies", the house they sit in.
    for (let lagna = 1; lagna <= 12; lagna++) {
      for (let s = 1; s <= 12; s++) {
        const ke = ((s + 5) % 12) + 1;
        const x = lifeAreaLinks({ lagnaSign: lagna, signs: signs({ Ra: s, Ke: ke }) });
        for (const [g, sign] of [['Ra', s], ['Ke', ke]] as const) {
          const house = ((sign - lagna + 12) % 12) + 1;
          expect(x[g]).toEqual([{ area: AREA_OF_HOUSE[house], reasons: [{ kind: 'occupies', house }] }]);
        }
      }
    }
  });

  it('the Sun and the Moon rule one sign each', () => {
    // Aries Lagna. Sun in Aries: sits in 1, rules Leo (5). Moon in Cancer: rules + sits in 4.
    const l = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Su: 1, Mo: 4 }) });
    expect(l.Su).toEqual([
      { area: 'self', reasons: [{ kind: 'occupies', house: 1 }] },
      { area: 'education', reasons: [{ kind: 'rules', house: 5, sign: 5 }] },
    ]);
    expect(l.Mo).toEqual([{ area: 'home', reasons: [{ kind: 'rules', house: 4, sign: 4 }, { kind: 'occupies', house: 4 }] }]);
  });

  it('no karaka links: Venus is not linked to Relationships unless it rules or sits in house 7', () => {
    // Gemini Lagna, Venus in Taurus: rules Taurus (12) and Libra (5), sits in 12.
    const l = lifeAreaLinks({ lagnaSign: 3, signs: signs({ Ve: 2 }) });
    expect(areasOf(l, 'Ve')).toEqual(['education', 'solitude']);
    // Capricorn Lagna, Jupiter in Gemini (6): rules Pisces (3) and Sagittarius (12).
    const j = lifeAreaLinks({ lagnaSign: 10, signs: signs({ Ju: 3 }) });
    expect(areasOf(j, 'Ju')).toEqual(['communication', 'health', 'solitude']);
  });

  it('for every Lagna and placement, an area\'s links are exactly its house lord and its occupants', () => {
    // Spread the grahas over different signs for each Lagna, so occupants vary.
    for (let lagna = 1; lagna <= 12; lagna++) {
      for (let shift = 0; shift < 12; shift++) {
        const sg = Object.fromEntries(GRAHAS.map((g, i) => [g, ((i * 5 + shift) % 12) + 1])) as Signs;
        const l = lifeAreaLinks({ lagnaSign: lagna, signs: sg });
        for (let house = 1; house <= 12; house++) {
          const sign = ((lagna - 1 + house - 1) % 12) + 1;
          const lord = GRAHAS.find((g) => signsRuledBy(g).includes(sign as never));
          const occupants = GRAHAS.filter((g) => sg[g] === sign);
          const expected = new Set<GrahaCode>([lord!, ...occupants]);
          const linked = GRAHAS.filter((g) => l[g].some((a) => a.area === AREA_OF_HOUSE[house]));
          expect(new Set(linked), `Lagna ${lagna}, house ${house}`).toEqual(expected);
          for (const g of linked) {
            const reasons = l[g].find((a) => a.area === AREA_OF_HOUSE[house])!.reasons;
            expect(reasons.every((r) => r.house === house)).toBe(true);
          }
        }
      }
    }
  });

  it('a graha with no matching house has an empty list, never a missing key', () => {
    const l = lifeAreaLinks({ lagnaSign: 1, signs: signs() });
    expect(Object.keys(l)).toEqual([...GRAHAS]);
    // Every graha sits somewhere, and every house is an area, so none is empty.
    for (const g of GRAHAS) expect(l[g].length).toBeGreaterThan(0);
  });

  it('refuses bad input', () => {
    expect(() => lifeAreaLinks({ lagnaSign: 0, signs: signs() })).toThrow(LifeAreaInputError);
    expect(() => lifeAreaLinks({ lagnaSign: 13, signs: signs() })).toThrow(LifeAreaInputError);
    expect(() => lifeAreaLinks({ lagnaSign: 1, signs: signs({ Sa: 1.5 }) })).toThrow(LifeAreaInputError);
    const { Ke: _k, ...missing } = signs();
    expect(() => lifeAreaLinks({ lagnaSign: 1, signs: missing as Signs })).toThrow(LifeAreaInputError);
  });
});

// Lord of houses 1–12 for each Lagna, written out by hand (not computed) so the house numbering is checked
// independently of the code.
const LORDS_BY_LAGNA: Record<number, string> = {
  1: 'Ma Ve Me Mo Su Me Ve Ma Ju Sa Sa Ju',
  2: 'Ve Me Mo Su Me Ve Ma Ju Sa Sa Ju Ma',
  3: 'Me Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve',
  4: 'Mo Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me',
  5: 'Su Me Ve Ma Ju Sa Sa Ju Ma Ve Me Mo',
  6: 'Me Ve Ma Ju Sa Sa Ju Ma Ve Me Mo Su',
  7: 'Ve Ma Ju Sa Sa Ju Ma Ve Me Mo Su Me',
  8: 'Ma Ju Sa Sa Ju Ma Ve Me Mo Su Me Ve',
  9: 'Ju Sa Sa Ju Ma Ve Me Mo Su Me Ve Ma',
  10: 'Sa Sa Ju Ma Ve Me Mo Su Me Ve Ma Ju',
  11: 'Sa Ju Ma Ve Me Mo Su Me Ve Ma Ju Sa',
  12: 'Ju Ma Ve Me Mo Su Me Ve Ma Ju Sa Sa',
};

describe('lordship → house numbering for every Lagna sign', () => {
  it.each(Object.entries(LORDS_BY_LAGNA).map(([l, s]) => [Number(l), s.split(' ')] as const))('Lagna sign %i', (lagna, lords) => {
    // Every graha sits in the Lagna sign; only "rules" reasons are looked at here.
    const l = lifeAreaLinks({ lagnaSign: lagna, signs: signs(Object.fromEntries(GRAHAS.map((g) => [g, lagna])) as Signs) });
    for (let house = 1; house <= 12; house++) {
      const sign = ((lagna - 1 + house - 1) % 12) + 1;
      const rulers = GRAHAS.filter((g) => l[g].some((a) => a.reasons.some((r) => r.kind === 'rules' && r.house === house)));
      expect(rulers, `house ${house}`).toEqual([lords[house - 1]]);
      const reason = l[rulers[0]].flatMap((a) => a.reasons).find((r) => r.kind === 'rules' && r.house === house);
      expect(reason).toEqual({ kind: 'rules', house, sign });
    }
    // The lord of each house is linked to that house's area with "rules <house>".
    for (let house = 1; house <= 12; house++) {
      const sign = ((lagna - 1 + house - 1) % 12) + 1;
      expect(linkOf(l, lords[house - 1] as GrahaCode, AREA_OF_HOUSE[house])?.reasons).toContainEqual({ kind: 'rules', house, sign });
    }
  });
});

describe('periods for one life area (all three levels)', () => {
  // Fixed timeline, no ephemeris: Moon at 0° (Ashwini) → first mahadasha Ketu, from birth.
  const timeline = vimshottariTimeline({ moonLon: 0, birthUtc: '2000-01-01T00:00:00Z', dashaYear: '365.25' });
  // Aries Lagna; Venus rules 7; Jupiter sits in Libra (7). Nobody else touches house 7.
  const links = lifeAreaLinks({ lagnaSign: 1, signs: signs({ Ju: 7, Ve: 2, Ke: 4, Ra: 10 }) });
  const rel = (level: DashaLevel) => periodsForLifeArea(timeline, links, 'relationships', level);

  it('mahadasha level: the Venus and Jupiter mahadashas, in time order, with their reasons', () => {
    const md = rel('mahadasha');
    expect(md.map((p) => [p.path, p.lord])).toEqual([[[1], 'Ve'], [[6], 'Ju']]);
    expect(md[0].start).toBe(timeline.mahadashas[1].start);
    expect(md[0].end).toBe(timeline.mahadashas[1].end);
    expect(md[0].reasons).toEqual([{ kind: 'rules', house: 7, sign: 7 }]);
    expect(md[1].reasons).toEqual([{ kind: 'occupies', house: 7 }]);
  });

  it('antardasha and pratyantardasha levels: every Venus or Jupiter period, each by its own lord', () => {
    const ad = rel('antardasha');
    const pd = rel('pratyantardasha');
    expect(ad).toHaveLength(2 * 9);
    expect(pd).toHaveLength(2 * 81);
    for (const p of [...ad, ...pd]) expect(['Ve', 'Ju']).toContain(p.lord);
    // The path points at the real period, with the same lord and dates.
    for (const p of ad) {
      const a = timeline.mahadashas[p.path[0]].antardashas[p.path[1]];
      expect([a.lord, a.start, a.end]).toEqual([p.lord, p.start, p.end]);
    }
    for (const p of pd) {
      const x = timeline.mahadashas[p.path[0]].antardashas[p.path[1]].pratyantardashas[p.path[2]];
      expect([x.lord, x.start, x.end]).toEqual([p.lord, p.start, p.end]);
    }
    // Time order, no overlaps.
    for (const list of [ad, pd]) for (let i = 1; i < list.length; i++) expect(list[i].start >= list[i - 1].end).toBe(true);
    // A Venus pratyantardasha inside the Ketu mahadasha / Saturn antardasha is flagged by Venus, not by its parents.
    const keSaVe = pd.find((p) => p.path[0] === 0 && timeline.mahadashas[0].antardashas[p.path[1]].lord === 'Sa' && p.lord === 'Ve');
    expect(keSaVe).toBeDefined();
  });

  it('counts at each level match the lords linked to the area, for every area', () => {
    for (const area of LIFE_AREAS) {
      const k = GRAHAS.filter((g) => links[g].some((l) => l.area === area)).length;
      expect(periodsForLifeArea(timeline, links, area, 'mahadasha')).toHaveLength(k);
      expect(periodsForLifeArea(timeline, links, area, 'antardasha')).toHaveLength(9 * k);
      expect(periodsForLifeArea(timeline, links, area, 'pratyantardasha')).toHaveLength(81 * k);
    }
  });

  it('dashaRefs lists 9 / 81 / 729 periods; unknown levels and areas are refused', () => {
    expect(dashaRefs(timeline, 'mahadasha')).toHaveLength(9);
    expect(dashaRefs(timeline, 'antardasha')).toHaveLength(81);
    expect(dashaRefs(timeline, 'pratyantardasha')).toHaveLength(729);
    expect(() => dashaRefs(timeline, 'sookshma' as DashaLevel)).toThrow(DashaInputError);
    expect(() => periodsForLifeArea(timeline, links, 'fame' as LifeAreaId, 'mahadasha')).toThrow(LifeAreaInputError);
  });

  it('returned reasons are copies: changing them does not change the links', () => {
    const md = rel('mahadasha');
    md[0].reasons[0].house = 99;
    expect(linkOf(links, 'Ve', 'relationships')?.reasons[0].house).toBe(7);
  });
});

describe('from a calculated chart', () => {
  it('uses the chart Lagna and signs, and is deterministic', () => {
    const chart = calculateChart({ utc: '1992-08-14T01:15:00Z', lat: 13.083333, lng: 80.283333 });
    const s = Object.fromEntries(GRAHAS.map((g) => [g, chart.bodies[g].sign])) as Signs;
    const a = lifeAreasForChart(chart);
    expect(a).toEqual(lifeAreaLinks({ lagnaSign: chart.bodies.La.sign, signs: s }));
    expect(JSON.stringify(lifeAreasForChart(chart))).toBe(JSON.stringify(a));
  });
});
