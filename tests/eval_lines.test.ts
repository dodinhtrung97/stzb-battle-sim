import { describe, expect, it } from 'vitest';
import {
  ALLIANCE, CARD_PRICE, Credit, DISCOUNT, JUDGE_MIN, STAGES, advancing, breed, buildSlot, cardVariants, cardsOf, challenger, charged, discountVariants, emptyTally, fitCost, grade, judge, lineIdOf, owedLine, parseKey, pickLine, recordTry, remeasure, score, statusOf,
  teamCost, teamKey, teamProblem, usesWeapon, versusBar, type Catalog, type Line, type Tally, type Team,
} from '../scripts/eval_lines.mts';

const RULES = { incubate: 30, patience: 60 };
const cat: Catalog = {
  heroes: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  skills: Array.from({ length: 12 }, (_, i) => `s${i}`),
  weapons: ['1', '2~x~5'],
  groupOf: (h) => (h === 'a' || h === 'b' ? 'same' : null),
  mainSkillOf: (h) => (h === 'c' ? 's0' : null),
  recoversTroops: (s) => s === 's0',
  budgetOf: () => 40,
  troopsOf: () => ['T1', 'T2'],
  traitsOf: () => ['t1', 't2', 't3'],
  factionOf: (h) => (h === 'c' || h === 'd' ? 'X' : 'Y'),
  featuresOf: () => [DISCOUNT, 'up~0.5', 'stat~5', `${ALLIANCE}X`, `${ALLIANCE}Y`, `${ALLIANCE}Z`],
  costOf: (h, f) => (h === 'g' ? 5 : 3) + (f === DISCOUNT ? -0.5 : f === 'up~0.5' ? 0.5 : 0),
  costLimit: 10,
};
function seeded(seed: number): () => number {
  let a = seed;
  return () => ((a = (a * 1103515245 + 12345) % 2147483648) / 2147483648);
}
const tally = (p: Partial<Tally>): Tally => ({ ...emptyTally(), runs: 100, ...p });
/** A tally whose grade is `g` */
const scored = (g: number): Tally => tally({ share: 200 * g });
const line = (id: string, g: number, tries: number, since: number): Line => ({
  id, origin: 'fresh', champion: [], quick: scored(g), confirm: scored(g), startGrade: 0, tries, sinceImproved: since, improvements: 0,
});
const team = (rng: () => number, ids: string[]): Team => {
  const used = new Set<string>();
  return ids.map((h) => buildSlot(rng, h, cat, new Credit(), used));
};

describe('line search rules', () => {
  it('grade separates two teams that both lose every battle', () => {
    expect(grade(tally({ defeat: 100, share: 40 }))).toBeGreaterThan(grade(tally({ defeat: 100, share: 20 })));
  });

  it('a line is only peaked after its patience runs out, and an improvement resets it', () => {
    const l = line('a+c+d', 0.1, 0, 0);
    for (let i = 0; i < 59; i += 1) recordTry(l);
    expect(statusOf(l, RULES)).toBe('open');
    recordTry(l, { team: [], quick: scored(0.2), confirm: scored(0.2) });
    for (let i = 0; i < 59; i += 1) recordTry(l);
    expect(statusOf(l, RULES)).toBe('open');
    recordTry(l);
    expect(statusOf(l, RULES)).toBe('peaked');
    expect(l.improvements).toBe(1);
  });

  it('a weak new line keeps getting tries, and a peaked line gets none', () => {
    const lines = [line('a+c+d', 0.01, 3, 3), line('a+c+e', 0.9, 80, 10), line('a+c+f', 0.95, 200, 60)];
    const rng = seeded(7);
    const picks = Array.from({ length: 400 }, () => pickLine(rng, lines, RULES)!.id);
    expect(picks.filter((p) => p === 'a+c+d').length).toBeGreaterThan(100);
    expect(picks).not.toContain('a+c+f');
  });

  it('lines are compared at the same number of tries, and the better half goes on', () => {
    const young = [0.1, 0.2, 0.3, 0.4].map((g, i) => ({ ...line(`y${i}`, g, 35, 5), marks: [g] }));
    // A leader scores far more now, but only its score at 30 tries counts against the young lines
    const leader = { ...line('lead', 0.9, 300, 5), marks: [0.15, 0.6, 0.8] };
    const waiting = { ...line('late', 0.7, 90, 5), marks: [0.05, 0.1] };
    const lines = [...young, leader, waiting];
    expect(advancing(lines, RULES).map((l) => l.id)).toEqual(['y3', 'y2', 'y1']);
    const rng = seeded(11);
    const picks = Array.from({ length: 1000 }, () => pickLine(rng, lines, RULES)!.id);
    expect(picks.filter((p) => p === 'lead').length).toBeLessThan(320);
    expect(picks).not.toContain('y0');
  });

  it('a line records its score when it reaches a stage', () => {
    const l = line('a+c+d', 0.1, 0, 0);
    for (let i = 0; i < STAGES[0] - 1; i += 1) recordTry(l);
    recordTry(l, { team: [], quick: scored(0.3), confirm: scored(0.3) });
    recordTry(l, { team: [], quick: scored(0.5), confirm: scored(0.5) });
    expect(l.marks).toHaveLength(1);
    expect(l.marks![0]).toBeCloseTo(0.3);
  });

  it('every open hypothesis line gets its share of tries, whatever its score', () => {
    const hyp = (id: string, from: string, g: number, tries: number, since: number): Line => ({ ...line(id, g, tries, since), origin: 'hypothesis', from });
    const lines = [
      line('a+c+d', 0.9, 80, 10), hyp('a+c+e', 'h1', 0.01, 45, 10), hyp('a+c+f', 'h1', 0.5, 80, 5),
      hyp('a+c+g', 'h1', 0.5, 200, 60), hyp('b+c+d', 'dropped', 0.5, 80, 5), hyp('b+c+e', 'h1', 0.5, 3, 3),
    ];
    const given = new Map<string, number>();
    for (let l = owedLine(lines, new Set(['h1']), given, 20, RULES); l; l = owedLine(lines, new Set(['h1']), given, 20, RULES)) {
      given.set(l.id, (given.get(l.id) ?? 0) + 1);
    }
    expect([...given.entries()].sort()).toEqual([['a+c+e', 20], ['a+c+f', 20]]);
  });

  it('low scores alone never make a combination ineffective: enough peaked lines do', () => {
    const others = Array.from({ length: 10 }, (_, i) => line(`x${i}+y${i}+z${i}`, 0.5, 200, 60));
    const lows = (since: number): Line[] => Array.from({ length: JUDGE_MIN[2] }, (_, i) => line(`c+d+q${i}`, 0.05, 200, since));
    const verdict = (ls: Line[]): string => judge(ls, 2, RULES).find((j) => j.key === 'c+d')!.verdict;
    expect(verdict([...others, ...lows(10)])).toBe('undecided');
    expect(verdict([...others, ...lows(60).slice(1)])).toBe('undecided');
    expect(verdict([...others, ...lows(60)])).toBe('ineffective');
    expect(verdict([...others, ...lows(60), line('c+d+w', 0.9, 40, 5)])).not.toBe('ineffective');
  });

  it('beating the bar needs more than two standard errors', () => {
    const at = (p: number, runs: number): Tally => tally({ runs, victory: Math.round(p * runs) });
    expect(versusBar(at(0.499, 4000), at(0.491, 4000))).toBe('level');
    expect(versusBar(at(0.55, 4000), at(0.491, 4000))).toBe('beats');
    expect(versusBar(at(0.6, 40), at(0.491, 4000))).toBe('level');
  });

  it('challengers are legal, new, keep the heroes, and keys round-trip', () => {
    const rng = seeded(3);
    let champion = team(rng, ['a', 'c', 'd']);
    const seen = new Set([teamKey(champion)]);
    for (let i = 0; i < 300; i += 1) {
      const c = challenger(rng, champion, cat, new Credit(), (k) => seen.has(k))!;
      expect(teamProblem(c.team, cat)).toBeNull();
      expect(seen.has(teamKey(c.team))).toBe(false);
      expect(lineIdOf(c.team)).toBe('a+c+d');
      expect(teamKey(parseKey(teamKey(c.team)))).toBe(teamKey(c.team));
      seen.add(teamKey(c.team));
      champion = c.team;
    }
  });

  it('a team over the cost limit is refused, and gets only the discounts it needs', () => {
    const over = team(seeded(9), ['c', 'd', 'g']);
    expect(teamCost(over, cat)).toBe(11);
    expect(teamProblem(over, cat)).toMatch(/over the limit/);
    const fitted = fitCost(over, cat)!;
    expect(teamProblem(fitted, cat)).toBeNull();
    expect(fitted.filter((s) => s.feature === DISCOUNT)).toHaveLength(2);
    expect(fitCost(over, { ...cat, costLimit: 9 })).toBeNull();
  });

  it('a team over the limit gets one version per hero whose discount makes it fit', () => {
    const over = team(seeded(9), ['c', 'd', 'e']).map((s, i) => ({ ...s, feature: i === 2 ? 'stat~5' : 'up~0.5' }));
    const small = { ...cat, costLimit: 9 };
    const versions = discountVariants(over, small);
    // Only the two heroes that give up the +0.5 bring 10 down to 9; the third would leave 9.5
    expect(versions.map((t) => t.map((s) => s.feature))).toEqual([[DISCOUNT, 'up~0.5', 'stat~5'], ['up~0.5', DISCOUNT, 'stat~5']]);
    expect(versions.every((t) => teamProblem(t, small) === null)).toBe(true);
    expect(over.some((s) => s.feature === DISCOUNT)).toBe(false);
    expect(discountVariants(over, { ...cat, costLimit: 7 })).toEqual([]);
  });

  it('empty Trần Thọ slots get filled, and a new alliance always matches a teammate', () => {
    const rng = seeded(13);
    const champion = team(rng, ['a', 'c', 'd']);
    // Keys from before these effects existed must still match
    expect(teamKey(champion).split('|').every((p) => p.split(':').length === 5)).toBe(true);
    const all = Array.from({ length: 400 }, () => challenger(rng, champion, cat, new Credit(), () => false)!.team);
    expect(all.filter((t) => t.some((s) => s.feature !== '')).length).toBeGreaterThan(130);
    expect(all.flat().some((s) => s.feature.startsWith(ALLIANCE))).toBe(true);
    expect(all.flat().some((s) => s.feature === `${ALLIANCE}Z`)).toBe(false);
  });

  it('each Tung hoành card is charged in the score, the ranking and against the bar', () => {
    const plain = team(seeded(17), ['c', 'd', 'e']);
    const two = plain.map((s, i) => ({ ...s, feature: i < 2 ? `${ALLIANCE}Y` : 'stat~5' }));
    const t = tally({ runs: 4000, victory: 2200, share: 2000 });
    expect(cardsOf(plain)).toBe(0);
    expect(cardsOf(two)).toBe(2);
    expect(score(t, plain) - score(t, two)).toBeCloseTo(2 * CARD_PRICE);
    expect(charged(t, plain)).toEqual(t);
    expect(charged(t, two).victory / 4000).toBeCloseTo(0.55 - 2 * CARD_PRICE);
    // 55% beats a 51% bar, but not when it takes both cards
    const bar = tally({ runs: 4000, victory: 2040 });
    expect(versusBar(charged(t, plain), bar)).toBe('beats');
    expect(versusBar(charged(t, two), bar)).toBe('level');
    expect(charged(tally({ victory: 1 }), two).victory).toBe(0);
  });

  it('a team with three cards is refused, and is brought back to two', () => {
    const three = team(seeded(19), ['c', 'd', 'e']).map((s) => ({ ...s, feature: `${ALLIANCE}Z` }));
    expect(teamProblem(three, cat)).toMatch(/Tung hoành/);
    const fitted = fitCost(three, cat)!;
    expect(cardsOf(fitted)).toBe(2);
    expect(teamProblem(fitted, cat)).toBeNull();
    const versions = cardVariants(three);
    expect(versions.map((t) => t.findIndex((s) => s.feature === ''))).toEqual([0, 1, 2]);
    expect(versions.every((t) => cardsOf(t) === 2)).toBe(true);
    expect(cardVariants(fitted)).toEqual([fitted]);
  });

  it('finds a changed weapon whatever its affix, and only an exact id', () => {
    const t = team(seeded(7), ['c', 'd', 'e']).map((s) => ({ ...s, weapon: '-' }));
    const ids = new Set(['1087']);
    expect(usesWeapon(t, ids)).toBe(false);
    for (const [weapon, found] of [['1087', true], ['1087~x~19', true], ['108', false], ['2~x~1087', false]] as const) {
      expect(usesWeapon([{ ...t[0], weapon }, t[1], t[2]], ids)).toBe(found);
    }
    expect(usesWeapon(t, new Set())).toBe(false);
  });

  it('measuring a champion again reopens the line only when the result changed', () => {
    const l = { ...line('c+d+e', 0.5, 200, 60), marks: [0.3, 0.5] };
    remeasure(l, scored(0.5), scored(0.5));
    expect(statusOf(l, RULES)).toBe('peaked');
    remeasure(l, scored(0.4), scored(0.4));
    expect(statusOf(l, RULES)).toBe('open');
    expect(l.marks).toEqual([0.3, 0.4]);
  });

  it('breeding keeps two builds and refuses an illegal trio', () => {
    const rng = seeded(5);
    const parent = team(rng, ['c', 'd', 'e']);
    const child = breed(rng, parent, 'f', cat, new Credit())!;
    const kept = child.filter((s) => parent.some((p) => JSON.stringify(p) === JSON.stringify(s)));
    expect(kept).toHaveLength(2);
    expect(teamProblem(team(rng, ['a', 'b', 'c']), cat)).toMatch(/mutual-exclusion/);
  });
});

describe('weapon affix Cứu Thế needs a recovering main strategem', () => {
  const slot = (heroId: string, weapon: string, skillIds = ['s1', 's2']): Team[number] => ({ heroId, skillIds, weapon, troop: '', traits: [], free: { attack: 40, defense: 0, strategy: 0, speed: 0 }, feature: '' } as Team[number]);
  it('rejects Cứu Thế on a hero whose main strategem never recovers', () => {
    const bad: Team = [slot('d', '2~济世~15'), slot('e', '-', ['s3', 's4']), slot('f', '-')];
    expect(teamProblem(bad, cat)).toMatch(/never recovers/);
  });
  it('accepts Cứu Thế on a hero whose main strategem recovers, and other affixes anywhere', () => {
    const ok: Team = [slot('c', '2~济世~15'), slot('e', '2~骁锐~15', ['s3', 's4']), slot('f', '-', ['s5', 's6'])];
    expect(teamProblem(ok, cat)).toBeNull();
  });
});
