import { describe, expect, it } from 'vitest';
import {
  ALLIANCE, CARD_PRICE, Credit, DISCOUNT, JUDGE_MIN, STAGES, advancing, breed, buildSlot, cardVariants, cardsOf, challenger, charged, discountVariants, emptyTally, fitCost, grade, judge, lineIdOf, owedLine, parseKey, pickLine, recordTry, remeasure, keepBuilds, score, statusOf,
  adapt, isCopyOf, standing, isClearlyWorth, learnSwaps, loadoutKeys, popularityOf, pairValues, startTeam, skillValues,
  addTally, compareRank, drawValue, knowsDraws, resultRate, teamCost, teamKey, teamProblem, versusBar, type Swap, type SwapRecord, type Catalog, type Line, type ScoredBuild, type Tally, type Team,
} from '../scripts/eval_lines.mts';

const RULES = { incubate: 30, patience: 60 };
const cat: Catalog = {
  heroes: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  skills: Array.from({ length: 12 }, (_, i) => `s${i}`),
  weapons: ['1', '2~x~5', '3', '4'],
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

describe('what counts as a discovery', () => {
  const known = [{ heroId: 'a', skillIds: ['s1', 's2'] }, { heroId: 'c', skillIds: ['s3', 's4'] }, { heroId: 'd', skillIds: ['s5', 's6'] }];
  const withSkills = (...ids: string[]): typeof known => known.map((s, i) => ({ ...s, skillIds: ids.slice(2 * i, 2 * i + 2) }));

  it('the same heroes with mostly the same strategems are a copy, wherever the strategems sit', () => {
    expect(isCopyOf(withSkills('s3', 's4', 's1', 's2', 's7', 's8'), known)).toBe(true);
    expect(isCopyOf(withSkills('s1', 's2', 's3', 's7', 's8', 's9'), known)).toBe(false);
    expect(isCopyOf([{ ...known[0], heroId: 'e' }, known[1], known[2]], known)).toBe(false);
  });

  it('a team holds its own only when its result is clearly above even', () => {
    expect(standing(tally({ runs: 1000, victory: 450, defeat: 350, edgeDraw: 200, drawPoints: 100 }))).toBe('holds');
    expect(standing(tally({ runs: 100, victory: 45, defeat: 40, edgeDraw: 15, drawPoints: 7.5 }))).toBe('unclear');
    expect(standing(tally({ runs: 1000, victory: 350, defeat: 450, edgeDraw: 200, drawPoints: 100 }))).toBe('falls short');
    expect(standing(emptyTally())).toBe('unclear');
  });
});

describe('what a draw is worth', () => {
  const fit = [0.6, 0.5, 0.7];
  const nearly = [0.6, 0.2, 0.7];
  const dead = [0.6, 0, 0.7];

  it('depends on which side can still attack, and never reaches a win or a loss', () => {
    const order = [drawValue(dead, fit), drawValue(nearly, fit), drawValue(fit, fit), drawValue(fit, nearly), drawValue(fit, dead)];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(5);
    expect(order[0]).toBeGreaterThan(0);
    expect(order[4]).toBeLessThan(1);
  });

  it('is even when both sides are hurt alike', () => {
    for (const s of [fit, nearly, dead]) expect(drawValue(s, s)).toBeCloseTo(0.5);
  });

  it('a tanky team that cripples the enemy holds its own, one that gets crippled does not', () => {
    const draws = { runs: 1000, victory: 200, defeat: 200, edgeDraw: 600 };
    expect(standing(tally({ ...draws, drawPoints: 540 }))).toBe('holds');
    expect(standing(tally({ ...draws, drawPoints: 300 }))).toBe('unclear');
    expect(standing(tally({ ...draws, drawPoints: 60 }))).toBe('falls short');
    expect(compareRank(tally({ victory: 30, edgeDraw: 60, drawPoints: 54 }), tally({ victory: 50, defeat: 50 }))).toBeGreaterThan(0);
  });

  it('old records without the state after a draw use an average value and stay recognisable', () => {
    const old: Tally = { runs: 100, victory: 20, edgeDraw: 10, deficitDraw: 10, defeat: 60, share: 40 };
    expect(knowsDraws(old)).toBe(false);
    expect(resultRate(old)).toBeGreaterThan(0.2);
    const sum = addTally(old, tally({ victory: 20, defeat: 80 }));
    expect(sum.crippling).toBeUndefined();
    expect(resultRate(sum)).toBeCloseTo((resultRate(old) + 0.2) / 2);
  });
});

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

  it('every open or new hypothesis line gets its share of tries, whatever its score', () => {
    const hyp = (id: string, from: string, g: number, tries: number, since: number): Line => ({ ...line(id, g, tries, since), origin: 'hypothesis', from });
    const lines = [
      line('a+c+d', 0.9, 80, 10), hyp('a+c+e', 'h1', 0.01, 45, 10), hyp('a+c+f', 'h1', 0.5, 80, 5),
      hyp('a+c+g', 'h1', 0.5, 200, 60), hyp('b+c+d', 'dropped', 0.5, 80, 5), hyp('b+c+e', 'h1', 0.5, 3, 3),
    ];
    const given = new Map<string, number>();
    for (let l = owedLine(lines, new Set(['h1']), given, 20, RULES); l; l = owedLine(lines, new Set(['h1']), given, 20, RULES)) {
      given.set(l.id, (given.get(l.id) ?? 0) + 1);
    }
    expect([...given.entries()].sort()).toEqual([['a+c+e', 20], ['a+c+f', 20], ['b+c+e', 30]]);
  });

  it('a new hypothesis line gets its guaranteed tries in its first run, a peaked one gets none', () => {
    const fresh: Line = { ...line('a+c+g', 0.1, 0, 0), origin: 'hypothesis', from: 'h1' };
    const peaked: Line = { ...line('a+d+e', 0.1, 200, 60), origin: 'hypothesis', from: 'h1' };
    const given = new Map<string, number>();
    for (let l = owedLine([fresh, peaked], new Set(['h1']), given, 20, RULES); l; l = owedLine([fresh, peaked], new Set(['h1']), given, 20, RULES)) {
      given.set(l.id, (given.get(l.id) ?? 0) + 1);
    }
    expect([...given.entries()]).toEqual([['a+c+g', 30]]);
  });

  it('a hypothesis that names all three heroes serves their line whoever founded it', () => {
    const older: Line = { ...line('a+b+c', 0.1, 45, 10), origin: 'hypothesis', from: 'dropped' };
    const bred: Line = { ...line('a+b+d', 0.1, 45, 10), origin: 'bred', from: 'x+y+z' };
    const owed = (l: Line, named: string[]): string | undefined => owedLine([l], new Set(named), new Map(), 20, RULES)?.id;
    expect(owed(older, ['h1', 'a+b+c'])).toBe('a+b+c');
    expect(owed(bred, ['h1', 'a+b+d'])).toBe('a+b+d');
    expect(owed(bred, ['h1'])).toBeUndefined();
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

  it('measuring a line again reopens it only when its score moved', () => {
    const l = { ...line('c+d+e', 0.5, 200, 60), marks: [0.3, 0.5] };
    expect(remeasure(l, [], scored(0.505), scored(0.505))).toBe(false);
    expect(statusOf(l, RULES)).toBe('peaked');
    expect(remeasure(l, [], scored(0.4), scored(0.4))).toBe(true);
    expect(statusOf(l, RULES)).toBe('open');
    expect(l.tries).toBe(200);
    expect(l.marks).toEqual([0.3, 0.4]);
  });

  it('a former build that is better now becomes the champion and reopens the line', () => {
    const former = team(seeded(3), ['c', 'd', 'e']);
    const l = line('c+d+e', 0.5, 200, 60);
    const s = tally({ share: 100 + 200 * CARD_PRICE * cardsOf(former) });
    expect(remeasure(l, former, s, s)).toBe(true);
    expect(l.champion).toEqual(former);
    expect(statusOf(l, RULES)).toBe('open');
  });

  it('keeps the best builds of a line and replaces the result of one measured again', () => {
    const kept = [['a', 0.5], ['b', 0.4], ['c', 0.3], ['d', 0.45]].reduce<ScoredBuild[]>((k, [key, score]) => keepBuilds(k, { key: key as string, score: score as number }, 3), []);
    expect(kept.map((b) => b.key)).toEqual(['a', 'd', 'b']);
    expect(keepBuilds(kept, { key: 'a', score: 0.1 }, 3).map((b) => b.key)).toEqual(['d', 'b', 'a']);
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

describe('strategem worth', () => {
  const slot = (heroId: string, skillIds: string[]): Team[number] => ({ heroId, skillIds, weapon: { a: '1', c: '3' }[heroId] ?? '4', troop: 'T1', traits: ['t1'], free: { attack: 40, defense: 0, strategy: 0, speed: 0 }, feature: 'stat~5' });
  const build = (...skills: string[]): Team => [slot('a', skills.slice(0, 2)), slot('c', skills.slice(2, 4)), slot('d', skills.slice(4, 6))];
  const base = build('s1', 's2', 's3', 's4', 's5', 's6');
  const attempt = (t: Team, more: Partial<SwapRecord> = {}): SwapRecord => ({ k: 'try', e: 'now', line: 'a+c+d', key: teamKey(t), features: ['skill:s7'], delta: -0.1, ...more });
  const swapsOf = (out: string, trios: number, each: number, loss: number, rest: string[] = []): Swap[] =>
    Array.from({ length: trios * each }, (_, i) => ({ line: `${out}${rest.join('')}${i % trios}`, out, in: 'plain', rest, loss }));

  it('learns only from tries that replaced one strategem of a decent champion', () => {
    const found = (g: number): SwapRecord => ({ k: 'found', e: 'now', line: 'a+c+d', key: teamKey(base), confirm: scored(g) });
    const one = build('s7', 's2', 's3', 's4', 's5', 's6');
    const two = build('s7', 's8', 's3', 's4', 's5', 's6');
    const otherWeapon = one.map((s, i) => (i === 0 ? { ...s, weapon: '-' } : s));
    expect(learnSwaps([found(0.5), attempt(one)])).toEqual([{ line: 'a+c+d', out: 's1', in: 's7', rest: ['s2', 's3', 's4', 's5', 's6'], loss: 0.1 }]);
    expect(learnSwaps([found(0.5), attempt(two), attempt(otherWeapon), attempt(one, { features: [] })])).toEqual([]);
    expect(learnSwaps([found(0.1), attempt(one)])).toEqual([]);
  });

  it('compares a try with the champion of that moment', () => {
    const next = build('s7', 's2', 's3', 's4', 's5', 's6');
    const swaps = learnSwaps([
      { k: 'found', e: 'now', line: 'a+c+d', key: teamKey(base), confirm: scored(0.5) },
      attempt(next, { won: true, confirm: scored(0.6), delta: 0.1 }),
      attempt(build('s8', 's2', 's3', 's4', 's5', 's6')),
    ]);
    expect(swaps.map((s) => s.out)).toEqual(['s1', 's7']);
  });

  it('learns from a try for the set by comparing it with the build it came from', () => {
    const start = build('s8', 's2', 's3', 's4', 's5', 's6');
    const one = build('s7', 's2', 's3', 's4', 's5', 's6');
    const found: SwapRecord = { k: 'found', e: 'now', line: 'a+c+d', key: teamKey(base), confirm: scored(0.5) };
    const seat = (from?: string): SwapRecord => attempt(one, { k: 'seat', from });
    expect(learnSwaps([found, { ...seat(), key: teamKey(start), confirm: scored(0.45) }, seat(teamKey(start))]).map((s) => [s.out, s.in])).toEqual([['s8', 's7']]);
    expect(learnSwaps([found, seat()])).toEqual([]);
  });

  /** Each strategem is swapped with every other one in 8 trios, and the score follows the true worths less a fixed cost of change */
  const roundRobin = (truth: Record<string, number>, cost = 0.1): Swap[] =>
    Object.keys(truth).flatMap((out) => Object.keys(truth).filter((x) => x !== out).flatMap((put) => Array.from({ length: 24 }, (_, i) => ({ line: `t${i % 8}`, out, in: put, rest: [], loss: truth[out] - truth[put] + cost }))));

  it('learns the worth from both sides of a swap, whatever a change costs by itself', () => {
    const values = skillValues(roundRobin({ s1: 0.1, s2: 0.04, s3: 0, s4: -0.04, s5: -0.1 }));
    expect(values.map((v) => v.id)).toEqual(['s1', 's2', 's3', 's4', 's5']);
    expect(Math.abs(values[2].worth)).toBeLessThan(0.005);
    expect(values[0].worth - values[4].worth).toBeGreaterThan(0.12);
    // Only ever put in, never taken out: still evidence
    const putIn = skillValues(Array.from({ length: 40 }, (_, i) => ({ line: `t${i % 8}`, out: `s${i % 4}`, in: i % 2 ? 'good' : 'bad', rest: [], loss: i % 2 ? -0.1 : 0.2 })));
    const worth = (id: string): number => putIn.find((v) => v.id === id)!.worth;
    expect(worth('good')).toBeGreaterThan(worth('bad') + 0.05);
  });

  it('popularity is a small head start that evidence replaces, and never makes a strategem clearly valuable', () => {
    const loadout = (heroId: string, ...skillIds: string[]) => ({ heroId, skillIds });
    const popular = popularityOf([loadout('a', 's1', 's2'), loadout('a', 's2', 's1'), loadout('b', 's1', 's3')]);
    expect([...popular].sort()).toEqual([['s1', 2], ['s2', 1], ['s3', 1]]);
    const thin = skillValues([...roundRobin({ s8: 0.05, s9: -0.05 }), { line: 't0', out: 's1', in: 's9', rest: [], loss: 0.1 }], new Map([['s1', 10]]));
    const s1 = thin.find((v) => v.id === 's1')!;
    expect(s1.worth).toBeGreaterThan(0.01);
    expect(isClearlyWorth(s1)).toBe(false);
    const plenty = skillValues(roundRobin({ s1: -0.1, s2: 0, s3: 0.1 }), new Map([['s1', 10]]));
    expect(plenty.find((v) => v.id === 's1')!.worth).toBeLessThan(-0.03);
  });

  it('a planned starting build keeps its order and every given part, and the rest is filled in', () => {
    const build = [{ heroId: 'd', skillIds: ['s1', 's2'], weapon: '1', free: { attack: 0, defense: 0, strategy: 40, speed: 0 } }, { heroId: 'c', skillIds: ['s3', 's4'], feature: 'stat~5' }, { heroId: 'e', skillIds: ['s5', 's6'] }];
    for (let seed = 1; seed < 30; seed += 1) {
      const t = startTeam(seeded(seed), build, cat, new Credit());
      expect(teamProblem(t, cat)).toBeNull();
      expect(t.map((s) => [s.heroId, ...s.skillIds])).toEqual([['d', 's1', 's2'], ['c', 's3', 's4'], ['e', 's5', 's6']]);
      expect(t[0]).toMatchObject(build[0]);
      expect(t[1].feature).toBe('stat~5');
    }
  });

  it('a hero leans towards what it carries in popular teams', () => {
    const credit = new Credit(loadoutKeys([{ heroId: 'a', skillIds: ['s1'] }]));
    const estimate = (hero: string): number => credit.estimate('skill:s1', `skill:${hero}:s1`);
    expect(estimate('a')).toBeGreaterThan(estimate('b') + 0.03);
  });

  it('a pair is listed only with enough trios with and without the partner', () => {
    const swaps = [...swapsOf('s1', 4, 5, 0.3, ['s2']), ...swapsOf('s1', 4, 5, 0.1), ...swapsOf('s2', 4, 5, 0.2, ['s1'])];
    const pairs = pairValues(swaps, skillValues(swaps));
    expect(pairs.map((p) => [p.id, p.partner])).toEqual([['s1', 's2']]);
    expect(pairs[0].loss - pairs[0].lossWithout).toBeCloseTo(0.2);
  });
});

describe('adapting a team to what is left', () => {
  it('replaces only the strategems that are missing, and keeps a weapon two heroes share', () => {
    const base = team(seeded(21), ['c', 'd', 'e']).map((s) => ({ ...s, weapon: '1' }));
    expect(teamProblem(base, cat)).toBeNull();
    for (let seed = 1; seed < 40; seed += 1) {
      const gone = base[0].skillIds[0];
      const left: Catalog = { ...cat, skills: cat.skills.filter((id) => id !== gone), cardLimit: 0 };
      const t = adapt(seeded(seed), base.map((s) => ({ ...s, feature: `${ALLIANCE}X` })), left, new Credit())!;
      expect(teamProblem(t, left)).toBeNull();
      expect(t.map((s) => s.weapon)).toEqual(['1', '1', '1']);
      expect(cardsOf(t)).toBe(0);
      expect(t[0].skillIds).not.toContain(gone);
      expect([t[0].skillIds[1], ...t[1].skillIds, ...t[2].skillIds]).toEqual([base[0].skillIds[1], ...base[1].skillIds, ...base[2].skillIds]);
    }
    expect(adapt(seeded(1), base, { ...cat, heroes: ['c', 'd'] }, new Credit())).toBeNull();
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
