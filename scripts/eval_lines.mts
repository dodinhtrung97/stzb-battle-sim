/**
 * Pure logic for the line-based team search (scripts/eval_evolve.mts). No engine calls, no files.
 *
 * A LINE is one hero trio that is being developed. It starts from any build and keeps a champion:
 * the best build found so far. Every try changes the champion and must beat it to replace it.
 *   incubating  fewer than INCUBATE tries: guaranteed attention, whatever the score
 *   open        still improvable; it may wait for attention, but it is never called ineffective.
 *               At each stage (STAGES) the better half goes on, compared at the same number of tries
 *   peaked      PATIENCE tries in a row failed to beat the champion: this is the line's potential
 * Only peaked lines count as evidence about a hero or a hero pair (see judge).
 */

export type StatKey = 'attack' | 'defense' | 'strategy' | 'speed';
export const STATS: StatKey[] = ['attack', 'defense', 'strategy', 'speed'];
export type Free = Record<StatKey, number>;

export interface Slot {
  heroId: string;
  skillIds: string[];
  /** Weapon option: '-' or '<treasureId>' or '<treasureId>~<affix>~<value>' */
  weapon: string;
  /** Secondary troop, '' when the hero has none */
  troop: string;
  traits: string[];
  free: Free;
  /** Trần Thọ effect: '' or '<featureId>~<value>[~<alliance> or ~<a.d.s.sp>]' */
  feature: string;
}
export type Team = Slot[];

export interface Tally {
  runs: number;
  victory: number;
  edgeDraw: number;
  deficitDraw: number;
  defeat: number;
  /** Sum over battles of the enemy's share of all permanent losses (0.5 = even trade) */
  share: number;
  /** Sum of the values of the drawn battles (see drawValue). This and the two counts are missing in records from before 2027-01-02 */
  drawPoints?: number;
  /** Draws that left the enemy worse off, and draws that left us worse off */
  crippling?: number;
  crippled?: number;
}

/** A general with this share of its troops or less is nearly dead and unlikely to fight again */
export const NEARLY_DEAD = 0.2;
const SEVERITY = { dead: 1, nearly: 0.7, fit: 0 };
/** How far a draw can move from an even 0.5: a win stays worth more than any draw, and a loss less */
const DRAW_SWING = 0.4;
/**
 * Value of a drawn battle, 0.1–0.9, from the share of troops each general has left. A team with a dead general cannot
 * attack again. Measured on 4,126 draws fought on with the troops that were left: we win 98% when only the enemy has a
 * dead general, 90% when it has a nearly dead one, 47% when both have a dead one, and 6% when only we have.
 */
export function drawValue(mine: number[], enemy: number[]): number {
  const severity = (left: number[]): number => (left.some((x) => x <= 0) ? SEVERITY.dead : left.some((x) => x <= NEARLY_DEAD) ? SEVERITY.nearly : SEVERITY.fit);
  return 0.5 + DRAW_SWING * (severity(enemy) - severity(mine));
}
/** Average draw values, for records that only know which side had more troops left */
const UNKNOWN_DRAW = { edge: 0.68, deficit: 0.26 };
export const knowsDraws = (t: Tally): boolean => t.drawPoints !== undefined;
const drawPointsOf = (t: Tally): number => t.drawPoints ?? UNKNOWN_DRAW.edge * t.edgeDraw + UNKNOWN_DRAW.deficit * t.deficitDraw;

export const emptyTally = (): Tally => ({ runs: 0, victory: 0, edgeDraw: 0, deficitDraw: 0, defeat: 0, share: 0, drawPoints: 0, crippling: 0, crippled: 0 });
export function addTally(a: Tally, b: Tally): Tally {
  return {
    runs: a.runs + b.runs,
    victory: a.victory + b.victory,
    edgeDraw: a.edgeDraw + b.edgeDraw,
    deficitDraw: a.deficitDraw + b.deficitDraw,
    defeat: a.defeat + b.defeat,
    share: a.share + b.share,
    ...(knowsDraws(a) && knowsDraws(b) ? { crippling: a.crippling! + b.crippling!, crippled: a.crippled! + b.crippled! } : {}),
    drawPoints: drawPointsOf(a) + drawPointsOf(b),
  };
}

/**
 * Search score, 0–1. Unlike the win rate it still moves when a team loses every battle, so a losing
 * team can be improved step by step.
 * Never used for the final ranking.
 */
export function grade(t: Tally): number {
  if (t.runs === 0) return 0;
  return 0.5 * resultRate(t) + 0.5 * (t.share / t.runs);
}

/**
 * Tung hoành cards (Trần Thọ effect that moves a hero to another alliance) are scarce: the operator owns two
 * for all teams together. The battles do not know that, so each card a team uses is charged against it.
 * Missing alignment is not charged: the battles already withhold the alliance bonus.
 */
export const ALLIANCE = 'cs_106003~0~';
export const CARD_LIMIT = 2;
/** Charge per card, in win rate and in score (the two move about one for one) */
export const CARD_PRICE = 0.02;
export const cardsOf = (team: Team): number => team.filter((s) => s.feature.startsWith(ALLIANCE)).length;
const cardCharge = (team: Team): number => CARD_PRICE * cardsOf(team);

const lessWins = (t: Tally, charge: number): Tally => ({ ...t, victory: Math.max(0, t.victory - charge * t.runs) });
/** Search score of a build: its grade less the charge for its cards */
export const score = (t: Tally, team: Team): number => grade(t) - cardCharge(team);
/** Result with the charge taken off the wins, for ranking and for the bar. The real win rate is always shown next to it. */
export const charged = (t: Tally, team: Team): Tally => lessWins(t, cardCharge(team));

/** Final ranking: result, then win rate, then fewer losses. Positive when a is better. */
export function compareRank(a: Tally, b: Tally): number {
  const v = (t: Tally): number[] => [resultRate(t), winRate(t), -t.defeat / Math.max(1, t.runs)];
  const [x, y] = [v(a), v(b)];
  for (let i = 0; i < x.length; i += 1) if (Math.abs(x[i] - y[i]) > 1e-12) return x[i] - y[i];
  return 0;
}

export const winRate = (t: Tally): number => (t.runs > 0 ? t.victory / t.runs : 0);
export function winSE(t: Tally): number {
  if (t.runs === 0) return 1;
  // One pseudo-battle each way, so a 0% or 100% result does not report zero error
  const p = (t.victory + 1) / (t.runs + 2);
  return Math.sqrt((p * (1 - p)) / t.runs);
}

/** The result of a team, 0–1: a win counts 1, a loss 0 and a draw its value. Decides the ranking, the bar and the sharing plan. */
export const resultRate = (t: Tally): number => (t.runs > 0 ? (t.victory + drawPointsOf(t)) / t.runs : 0);
const BEST_DRAW = 0.5 + DRAW_SWING;
export function resultSE(t: Tally): number {
  if (t.runs === 0) return 1;
  // No draw is worth more than BEST_DRAW, which bounds the variance from above
  const variance = (t.victory + BEST_DRAW * drawPointsOf(t)) / t.runs - resultRate(t) ** 2;
  return Math.sqrt(Math.max(variance, 1 / (t.runs + 2)) / t.runs);
}

export type BarVerdict = 'beats' | 'level' | 'below';
/** A finding only beats the bar when the gap is more than two combined standard errors */
export function versusBar(t: Tally, bar: Tally): BarVerdict {
  const gap = resultRate(t) - resultRate(bar);
  const se = Math.sqrt(resultSE(t) ** 2 + resultSE(bar) ** 2);
  if (gap > 2 * se) return 'beats';
  return gap < -2 * se ? 'below' : 'level';
}

export type Standing = 'holds' | 'unclear' | 'falls short';
/** Against the Team meta teams a team holds its own when its result is clearly above an even 50% (two standard errors) */
export function standing(t: Tally): Standing {
  if (t.runs === 0) return 'unclear';
  const ahead = resultRate(t) - 0.5;
  if (ahead > 2 * resultSE(t)) return 'holds';
  return ahead < -2 * resultSE(t) ? 'falls short' : 'unclear';
}

// ─── Keys ───

export const lineIdOf = (team: Team): string => team.map((s) => s.heroId).sort().join('+');

/** A build without a Trần Thọ effect keeps the key it had before those were added, so old records still match */
export function teamKey(team: Team): string {
  return team
    .map((s) =>
      [s.heroId, [...s.skillIds].sort().join('+'), s.weapon, `${s.troop}/${[...s.traits].sort().join('+')}`, STATS.map((k) => s.free[k]).join('.'), ...(s.feature ? [s.feature] : [])].join(':')
    )
    .join('|');
}

export function parseKey(key: string): Team {
  return key.split('|').map((part) => {
    const [heroId, skills, weapon, troop, free, feature = ''] = part.split(':');
    const [t, traits] = troop.split('/');
    const f = free.split('.').map(Number);
    return {
      heroId,
      skillIds: skills ? skills.split('+') : [],
      weapon,
      troop: t,
      traits: traits ? traits.split('+') : [],
      free: { attack: f[0], defense: f[1], strategy: f[2], speed: f[3] },
      feature,
    };
  });
}

export const cloneTeam = (t: Team): Team => t.map((s) => ({ ...s, skillIds: [...s.skillIds], traits: [...s.traits], free: { ...s.free } }));

// ─── What the account can field ───

export interface Catalog {
  heroes: string[];
  skills: string[];
  /** Weapon options, '-' excluded */
  weapons: string[];
  groupOf(heroId: string): string | null;
  mainSkillOf(heroId: string): string | null;
  /** True when the strategem recovers troops somewhere in its output */
  recoversTroops(skillId: string): boolean;
  budgetOf(heroId: string): number;
  troopsOf(heroId: string): string[];
  traitsOf(troop: string): string[];
  factionOf(heroId: string): string;
  /** Trần Thọ effects that matter in battle for this hero, the cost discount included */
  featuresOf(heroId: string): string[];
  costOf(heroId: string, feature: string): number;
  costLimit: number;
  /** Tung hoành cards a team may use, when other teams already hold some; CARD_LIMIT when absent */
  cardLimit?: number;
}

const cardLimitOf = (cat: Catalog): number => cat.cardLimit ?? CARD_LIMIT;

/** Lowers a hero's cost by 0.5 and does nothing else */
export const DISCOUNT = 'cs_106002~0.5';

export const teamCost = (team: Team, cat: Catalog): number => team.reduce((a, s) => a + cat.costOf(s.heroId, s.feature), 0);

/** Bring a team within the card and cost limits with as few changes as possible, on heroes without an effect first. Null when impossible. */
export function fitCost(team: Team, cat: Catalog): Team | null {
  const t = cloneTeam(team);
  while (cardsOf(t) > cardLimitOf(cat)) t.find((s) => s.feature.startsWith(ALLIANCE))!.feature = '';
  while (teamCost(t, cat) > cat.costLimit) {
    const s = t.find((x) => x.feature === '') ?? t.filter((x) => x.feature !== DISCOUNT).sort((a, b) => cat.costOf(b.heroId, b.feature) - cat.costOf(b.heroId, '') - (cat.costOf(a.heroId, a.feature) - cat.costOf(a.heroId, '')))[0];
    if (!s) return null;
    s.feature = DISCOUNT;
  }
  return t;
}

/**
 * Every way to bring a team within the cost limit by giving one hero the discount. Used for presets over the limit:
 * the discount replaces that hero's own effect, so which hero carries it matters and each way is measured.
 */
export function discountVariants(team: Team, cat: Catalog): Team[] {
  const one = team.map((_, i) => {
    const t = cloneTeam(team);
    t[i].feature = DISCOUNT;
    return t;
  }).filter((t, i) => team[i].feature !== DISCOUNT && teamCost(t, cat) <= cat.costLimit);
  if (one.length > 0) return one;
  const fitted = fitCost(team, cat);
  return fitted ? [fitted] : [];
}

/** Every way to bring a team with too many Tung hoành cards down to the limit by taking them off heroes */
export function cardVariants(team: Team): Team[] {
  if (cardsOf(team) <= CARD_LIMIT) return [team];
  return team.flatMap((s, i) => {
    if (!s.feature.startsWith(ALLIANCE)) return [];
    const t = cloneTeam(team);
    t[i].feature = '';
    return cardVariants(t);
  });
}

export function trioProblem(heroIds: string[], cat: Catalog): string | null {
  if (new Set(heroIds).size !== heroIds.length) return 'the same hero appears twice';
  const groups = heroIds.map((h) => cat.groupOf(h)).filter((g): g is string => Boolean(g));
  return new Set(groups).size !== groups.length ? 'two heroes share a mutual-exclusion group' : null;
}

/** Cứu Thế works through the main strategem, so it is wasted on a hero whose main strategem never recovers troops */
export function weaponProblem(s: Slot, cat: Catalog): string | null {
  const affix = s.weapon.split('~')[1];
  return affix === '济世' && !cat.recoversTroops(cat.mainSkillOf(s.heroId) ?? '') ? `${s.heroId} carries Cứu Thế, but its main strategem never recovers troops` : null;
}

export function teamProblem(team: Team, cat: Catalog): string | null {
  if (team.length !== 3) return 'needs 3 heroes';
  const trio = trioProblem(team.map((s) => s.heroId), cat);
  if (trio) return trio;
  for (const s of team) {
    const weapon = weaponProblem(s, cat);
    if (weapon) return weapon;
  }
  const skills = team.flatMap((s) => s.skillIds);
  if (new Set(skills).size !== skills.length) return 'a strategem appears twice';
  for (const s of team) {
    if (!cat.heroes.includes(s.heroId)) return `hero ${s.heroId} is not owned`;
    if (s.skillIds.length !== 2) return `${s.heroId} needs 2 strategems`;
    for (const id of s.skillIds) {
      if (!cat.skills.includes(id)) return `strategem ${id} is not owned`;
      if (id === cat.mainSkillOf(s.heroId)) return `${s.heroId} already has ${id} as its own skill`;
    }
    if (STATS.reduce((a, k) => a + s.free[k], 0) !== cat.budgetOf(s.heroId)) return `free points for ${s.heroId} do not match the budget`;
  }
  if (cardsOf(team) > cardLimitOf(cat)) return `uses more than ${cardLimitOf(cat)} Tung hoành cards`;
  const cost = teamCost(team, cat);
  if (cost > cat.costLimit) return `cost ${cost} is over the limit of ${cat.costLimit}`;
  return null;
}

// ─── Credit: what each option did to a champion when it was put in ───

interface Stat { n: number; sum: number }
/** Pseudo-tries behind a prior: a couple of bad results never sink an option */
const PRIOR_N = 6;
/** Bonus for options with few tries, in grade points */
const NOVELTY = 0.04;
/** Head start for a strategem on a hero that carries it in popular teams. Measured in the ledger: 4.4 ±2.4 points over 29 trios */
const LOADOUT_LEAD = 0.04;
/** Share of picks that ignore credit entirely */
const UNIFORM_PICK = 0.25;
const TEMPERATURE = 0.025;

export class Credit {
  private readonly m = new Map<string, Stat>();
  private total: Stat = { n: 0, sum: 0 };
  /** `loadouts`: strategems heroes carry in popular teams. They get a head start on that hero. */
  constructor(private readonly loadouts: ReadonlySet<string> = new Set()) {}
  /** `delta` = challenger score − score of the build it was changed from, on the same seeds */
  add(features: string[], delta: number): void {
    for (const f of features) {
      const s = this.m.get(f) ?? { n: 0, sum: 0 };
      s.n += 1;
      s.sum += delta;
      this.m.set(f, s);
    }
    this.total.n += 1;
    this.total.sum += delta;
  }
  get(f: string): { n: number; mean: number } {
    const s = this.m.get(f);
    return s ? { n: s.n, mean: s.sum / s.n } : { n: 0, mean: 0 };
  }
  entries(): Array<{ feature: string; n: number; mean: number }> {
    return [...this.m.entries()].map(([feature, s]) => ({ feature, n: s.n, mean: s.sum / s.n }));
  }
  /** Expected effect: specific record (hero + option) shrunk to the general one, plus the novelty bonus */
  estimate(general: string, specific: string): number {
    const all = this.total.n ? this.total.sum / this.total.n : 0;
    const g = this.m.get(general) ?? { n: 0, sum: 0 };
    const prior = (g.sum + PRIOR_N * all) / (g.n + PRIOR_N);
    const s = this.m.get(specific) ?? { n: 0, sum: 0 };
    const lead = this.loadouts.has(specific) ? LOADOUT_LEAD : 0;
    return (s.sum + PRIOR_N * (prior + lead)) / (s.n + PRIOR_N) + NOVELTY / Math.sqrt(1 + s.n);
  }
}

// ─── What each strategem is worth ───

/** The parts of a ledger record that the strategem values are learned from */
export interface SwapRecord { k: string; /** Parent build of a try for the set of teams */ from?: string; e: string; line?: string; key?: string; features?: string[]; delta?: number; won?: boolean; confirm?: Tally }
/** One strategem of a decent champion was replaced by another and nothing else changed. `loss` is how far the score fell. */
export interface Swap { line: string; out: string; in: string; rest: string[]; loss: number }
/** `worth` is the score a strategem adds compared with an ordinary one. `tries` and `trios` count swaps that took it out or put it in. */
export interface SkillValue { id: string; trios: number; tries: number; worth: number; se: number }
export interface PairValue { id: string; partner: string; trios: number; loss: number; triosWithout: number; lossWithout: number }

/** Champions below this grade teach little: most changes leave a losing team losing */
const DECENT = 0.35;
/** On its first engine the ledger holds results the next engine could not reproduce with the same builds and seeds */
const UNRELIABLE_ENGINES = new Set(['f1a781bb7bf7cc48']);
/** Evidence needed before the worth of a strategem counts as known */
export const VALUE_MIN = { trios: 4, tries: 20 };
/** Trios needed on each side, with and without the partner, before a pair is listed */
const PAIR_MIN_TRIOS = 4;

const withoutSkills = (t: Team): string => teamKey(t.map((s) => ({ ...s, skillIds: [] })));

/** Every single-strategem swap in the ledger, in the order the records were written */
export function learnSwaps(records: SwapRecord[]): Swap[] {
  const champions = new Map<string, { key: string; grade: number }>();
  /** Grade of every build, for tries that started from another build than the champion */
  const grades = new Map<string, number>();
  const swaps: Swap[] = [];
  for (const r of records) {
    if (!r.line || !r.key) continue;
    const champion = champions.get(r.line);
    const c = r.k === 'seat' ? (r.from ? { key: r.from, grade: grades.get(r.from) ?? 0 } : undefined) : champion;
    if (r.confirm) grades.set(r.key, grade(r.confirm));
    if ((r.k === 'try' || r.k === 'seat') && c && c.grade >= DECENT && r.features?.[0]?.startsWith('skill:') && !UNRELIABLE_ENGINES.has(r.e)) {
      const [before, after] = [parseKey(c.key), parseKey(r.key)];
      const had = before.flatMap((s) => s.skillIds);
      const has = after.flatMap((s) => s.skillIds);
      const out = had.filter((id) => !has.includes(id));
      const put = has.filter((id) => !had.includes(id));
      if (out.length === 1 && put.length === 1 && withoutSkills(before) === withoutSkills(after)) swaps.push({ line: r.line, out: out[0], in: put[0], rest: had.filter((id) => id !== out[0]), loss: -(r.delta ?? 0) });
    }
    const replaces = r.k === 'found' ? !champion : r.k === 'repair' || r.k === 'rescore' || (r.k === 'try' && r.won);
    if (replaces && r.confirm) champions.set(r.line, { key: r.key, grade: grade(r.confirm) });
  }
  return swaps;
}

const meanOf = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
/** Average loss per trio, so that one trio with hundreds of tries does not decide the value alone */
function lossByTrio(swaps: Swap[]): number[] {
  const trios = new Map<string, number[]>();
  for (const s of swaps) trios.set(s.line, [...(trios.get(s.line) ?? []), s.loss]);
  return [...trios.values()].map(meanOf);
}

/** One hero of a popular team with the strategems it carries there */
export interface Loadout { heroId: string; skillIds: string[] }
/** Shared strategems, of six, from which a team with the same heroes is a copy of a known team and not a discovery */
const COPY_SKILLS = 4;
export function isCopyOf(team: Loadout[], known: Loadout[]): boolean {
  const heroes = new Set(known.map((s) => s.heroId));
  const skills = new Set(known.flatMap((s) => s.skillIds));
  return team.every((s) => heroes.has(s.heroId)) && team.flatMap((s) => s.skillIds).filter((id) => skills.has(id)).length >= COPY_SKILLS;
}
/** Number of different loadouts each strategem appears in. Copies of a loadout in several teams count once. */
export function popularityOf(loadouts: Loadout[]): Map<string, number> {
  const distinct = new Map(loadouts.map((l) => [`${l.heroId}:${[...l.skillIds].sort().join('+')}`, l]));
  const counts = new Map<string, number>();
  for (const id of [...distinct.values()].flatMap((l) => l.skillIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

/** Weight of the starting estimate, in trios, against what the swaps say */
const WORTH_PRIOR = 10;
/** Starting estimate per unit of log popularity: a strategem in 10 loadouts starts about 2.4 points above an ordinary one */
const WORTH_PER_POPULARITY = 0.01;
const FIT_ROUNDS = 40;
/** Groups of trios left out one at a time to measure how much the worth depends on them */
const JACKKNIFE_GROUPS = 10;

/** `noise`: what is left uncertain by the amount of evidence alone, however well the trios agree */
interface Fit { worth: Map<string, number>; noise: Map<string, number> }

/**
 * Worth of every strategem such that, for each swap, worth(in) - worth(out) - c matches the change in score.
 * `c` is what any change costs a tuned champion, whichever strategem is involved.
 */
function fitWorth(swaps: Swap[], start: ReadonlyMap<string, number>): Fit {
  const ids = [...new Set([...start.keys(), ...swaps.flatMap((s) => [s.in, s.out])])];
  const at = new Map(ids.map((id, i) => [id, i]));
  const perTrio = new Map<string, number>();
  for (const s of swaps) perTrio.set(s.line, (perTrio.get(s.line) ?? 0) + 1);
  const xs = swaps.map((s) => ({ i: at.get(s.in)!, o: at.get(s.out)!, d: -s.loss, w: 1 / Math.sqrt(perTrio.get(s.line)!) }));
  const uses = ids.map((): number[] => []);
  xs.forEach((x, k) => {
    uses[x.i].push(k);
    uses[x.o].push(k);
  });
  const prior = ids.map((id) => start.get(id) ?? 0);
  const worth = [...prior];
  const weight = xs.reduce((a, x) => a + x.w, 0);
  for (let round = 0; round < FIT_ROUNDS && xs.length > 0; round += 1) {
    const c = xs.reduce((a, x) => a + x.w * (worth[x.i] - worth[x.o] - x.d), 0) / weight;
    uses.forEach((own, i) => {
      let sum = WORTH_PRIOR * prior[i];
      let n = WORTH_PRIOR;
      for (const k of own) {
        const x = xs[k];
        sum += x.w * (x.i === i ? x.d + c + worth[x.o] : worth[x.i] - x.d - c);
        n += x.w;
      }
      worth[i] = sum / n;
    });
  }
  const c = xs.reduce((a, x) => a + x.w * (worth[x.i] - worth[x.o] - x.d), 0) / (weight || 1);
  const spread = xs.reduce((a, x) => a + x.w * (worth[x.i] - worth[x.o] - c - x.d) ** 2, 0) / (weight || 1);
  return {
    worth: new Map(ids.map((id, i) => [id, worth[i]])),
    noise: new Map(ids.map((id, i) => [id, Math.sqrt(spread / (WORTH_PRIOR + uses[i].reduce((a, k) => a + xs[k].w, 0)))])),
  };
}

/**
 * Worth of every strategem that was swapped, most valuable first. Both sides of a swap are evidence: what the score lost
 * without a strategem, and what it did when put in. Popular strategems start with a small advantage that evidence replaces.
 */
export function skillValues(swaps: Swap[], popularity: ReadonlyMap<string, number> = new Map()): SkillValue[] {
  const start = new Map([...popularity].map(([id, n]) => [id, WORTH_PER_POPULARITY * Math.log1p(n)]));
  const { worth, noise } = fitWorth(swaps, start);
  const group = new Map([...new Set(swaps.map((s) => s.line))].sort().map((line, i) => [line, i % JACKKNIFE_GROUPS]));
  const groups = [...new Set(group.values())];
  const without = groups.map((g) => fitWorth(swaps.filter((s) => group.get(s.line) !== g), start).worth);
  const seen = new Map<string, { tries: number; trios: Set<string> }>();
  for (const s of swaps) {
    for (const id of [s.in, s.out]) {
      const x = seen.get(id) ?? { tries: 0, trios: new Set<string>() };
      x.tries += 1;
      x.trios.add(s.line);
      seen.set(id, x);
    }
  }
  return [...seen].map(([id, x]) => {
    const parts = without.map((w) => w.get(id) ?? start.get(id) ?? 0);
    const mean = meanOf(parts);
    const betweenTrios = groups.length > 1 ? Math.sqrt(((groups.length - 1) / groups.length) * parts.reduce((a, p) => a + (p - mean) ** 2, 0)) : Infinity;
    const se = Math.max(betweenTrios, noise.get(id)!);
    return { id, trios: x.trios.size, tries: x.tries, worth: worth.get(id)!, se };
  }).sort((a, b) => b.worth - a.worth);
}

export const isKnownValue = (v: SkillValue): boolean => v.trios >= VALUE_MIN.trios && v.tries >= VALUE_MIN.tries;

/** Clearly worth more than an ordinary strategem. The worth of the rest may be chance. */
export const isClearlyWorth = (v: SkillValue): boolean => isKnownValue(v) && v.worth > 2 * v.se;

/** Strategems that were missed more while a partner was in the team. The samples are small. */
export function pairValues(swaps: Swap[], values: SkillValue[]): PairValue[] {
  const ids = values.filter(isKnownValue).map((v) => v.id);
  return ids.flatMap((id) => {
    const own = swaps.filter((s) => s.out === id);
    return ids.filter((p) => p !== id).flatMap((partner) => {
      const together = lossByTrio(own.filter((s) => s.rest.includes(partner)));
      const apart = lossByTrio(own.filter((s) => !s.rest.includes(partner)));
      if (together.length < PAIR_MIN_TRIOS || apart.length < PAIR_MIN_TRIOS) return [];
      return [{ id, partner, trios: together.length, loss: meanOf(together), triosWithout: apart.length, lossWithout: meanOf(apart) }];
    });
  }).sort((a, b) => b.loss - b.lossWithout - (a.loss - a.lossWithout));
}

const pickOne = <T,>(rng: () => number, xs: T[]): T => xs[Math.floor(rng() * xs.length)];

function pickByCredit(rng: () => number, options: string[], credit: Credit, kind: string, heroId: string): string {
  if (rng() < UNIFORM_PICK) return pickOne(rng, options);
  const est = options.map((o) => credit.estimate(`${kind}:${o}`, `${kind}:${heroId}:${o}`));
  const top = Math.max(...est);
  const ws = est.map((e) => Math.exp((e - top) / TEMPERATURE));
  let r = rng() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < options.length; i += 1) {
    r -= ws[i];
    if (r <= 0) return options[i];
  }
  return options[options.length - 1];
}

/** Key under which a hero's own record with an option is kept */
export const loadoutKeys = (loadouts: Loadout[]): Set<string> => new Set(loadouts.flatMap((l) => l.skillIds.map((id) => `skill:${l.heroId}:${id}`)));
const creditOf = (kind: string, heroId: string, o: string): string[] => [`${kind}:${o}`, `${kind}:${heroId}:${o}`];

// ─── Builds and moves ───

function allIn(budget: number, stat: StatKey): Free {
  const f: Free = { attack: 0, defense: 0, strategy: 0, speed: 0 };
  f[stat] = budget;
  return f;
}

function randomTroop(rng: () => number, heroId: string, cat: Catalog): { troop: string; traits: string[] } {
  const troops = cat.troopsOf(heroId);
  if (troops.length === 0) return { troop: '', traits: [] };
  const troop = pickOne(rng, troops);
  const pool = [...cat.traitsOf(troop)];
  const traits: string[] = [];
  while (traits.length < 2 && pool.length > 0) traits.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return { troop, traits };
}

/** A fresh build for a hero. `used` holds the strategems already taken by the team and is updated. */
export function buildSlot(rng: () => number, heroId: string, cat: Catalog, credit: Credit, used: Set<string>, forced: string[] = []): Slot {
  const skillIds: string[] = [];
  const own = cat.mainSkillOf(heroId);
  for (const id of forced) {
    if (skillIds.length < 2 && !used.has(id) && id !== own) {
      skillIds.push(id);
      used.add(id);
    }
  }
  while (skillIds.length < 2) {
    const id = pickByCredit(rng, cat.skills.filter((x) => !used.has(x) && x !== own), credit, 'skill', heroId);
    skillIds.push(id);
    used.add(id);
  }
  const weapon = cat.weapons.length ? pickByCredit(rng, cat.weapons, credit, 'weapon', heroId) : '-';
  const stat: StatKey = rng() < 0.8 ? pickOne(rng, ['attack', 'strategy'] as StatKey[]) : pickOne(rng, STATS);
  return { heroId, skillIds, weapon, ...randomTroop(rng, heroId, cat), free: allIn(cat.budgetOf(heroId), stat), feature: '' };
}

/** One hero of a planned starting build. Parts that are left out are drawn like in any new line. */
export type StartSlot = Loadout & Partial<Slot>;
/** A planned starting build with its missing parts filled in. Heroes stay in the given order: Đại doanh, Trung quân, Tiên phong. */
export function startTeam(rng: () => number, build: StartSlot[], cat: Catalog, credit: Credit): Team {
  const used = new Set<string>();
  return build.map((s) => ({ ...buildSlot(rng, s.heroId, cat, credit, used, s.skillIds), ...structuredClone(s) }));
}

export type MoveKind = 'skill' | 'trade' | 'weapon' | 'stats' | 'troop' | 'order' | 'feature';
const MOVES: Array<[MoveKind, number]> = [['skill', 0.44], ['trade', 0.09], ['weapon', 0.11], ['stats', 0.11], ['troop', 0.07], ['order', 0.07], ['feature', 0.11]];
/** Share of tries that only fill an empty Trần Thọ slot, while the champion has one: an empty slot is wasted */
const FILL_SHARE = 0.35;
/** Share of tries that change two or three things at once, for builds that only work together */
const COMBO_SHARE = 0.3;

function applyMove(rng: () => number, t: Team, kind: MoveKind, cat: Catalog, credit: Credit): string[] {
  if (kind === 'feature') {
    const empty = t.filter((x) => x.feature === '');
    const x = pickOne(rng, empty.length > 0 ? empty : t);
    // Changing alliance only pays when it matches a teammate
    const allies = t.filter((o) => o !== x).map((o) => ALLIANCE + cat.factionOf(o.heroId));
    const options = cat.featuresOf(x.heroId).filter((f) => f !== x.feature && (!f.startsWith(ALLIANCE) || allies.includes(f)));
    if (options.length === 0) return [];
    x.feature = pickByCredit(rng, options, credit, 'feature', x.heroId);
    return creditOf('feature', x.heroId, x.feature);
  }
  const s = pickOne(rng, t);
  if (kind === 'skill') {
    const used = new Set(t.flatMap((x) => x.skillIds));
    const free = cat.skills.filter((id) => !used.has(id) && id !== cat.mainSkillOf(s.heroId));
    if (free.length === 0) return [];
    const id = pickByCredit(rng, free, credit, 'skill', s.heroId);
    s.skillIds[Math.floor(rng() * s.skillIds.length)] = id;
    return creditOf('skill', s.heroId, id);
  }
  if (kind === 'trade') {
    const o = pickOne(rng, t.filter((x) => x !== s));
    const [i, j] = [Math.floor(rng() * 2), Math.floor(rng() * 2)];
    [s.skillIds[i], o.skillIds[j]] = [o.skillIds[j], s.skillIds[i]];
    return [];
  }
  if (kind === 'weapon') {
    const options = cat.weapons.filter((w) => w !== s.weapon);
    if (options.length === 0) return [];
    s.weapon = pickByCredit(rng, options, credit, 'weapon', s.heroId);
    return creditOf('weapon', s.heroId, s.weapon);
  }
  if (kind === 'stats') {
    const budget = cat.budgetOf(s.heroId);
    if (rng() < 0.6) {
      s.free = allIn(budget, pickOne(rng, STATS));
    } else {
      const from = pickOne(rng, STATS.filter((k) => s.free[k] > 0));
      const to = pickOne(rng, STATS.filter((k) => k !== from));
      const amount = Math.max(1, Math.round(s.free[from] * pickOne(rng, [0.25, 0.5])));
      s.free[from] -= amount;
      s.free[to] += amount;
    }
    return [];
  }
  if (kind === 'troop') {
    Object.assign(s, randomTroop(rng, s.heroId, cat));
    return [];
  }
  const i = Math.floor(rng() * 3);
  const j = (i + 1 + Math.floor(rng() * 2)) % 3;
  [t[i], t[j]] = [t[j], t[i]];
  return [];
}

/**
 * The same heroes with only what the catalog has: strategems that are missing are replaced. Weapons may be shared, so they stay.
 * Null when a hero is missing or the team cannot be made legal.
 */
export function adapt(rng: () => number, team: Team, cat: Catalog, credit: Credit): Team | null {
  if (team.some((s) => !cat.heroes.includes(s.heroId))) return null;
  const t = cloneTeam(team);
  for (const s of t) if (weaponProblem(s, cat) !== null) s.weapon = '-';
  for (const s of t) {
    for (let i = 0; i < s.skillIds.length; i += 1) {
      if (cat.skills.includes(s.skillIds[i])) continue;
      const used = new Set(t.flatMap((x) => x.skillIds));
      const free = cat.skills.filter((id) => !used.has(id) && id !== cat.mainSkillOf(s.heroId));
      if (free.length === 0) return null;
      s.skillIds[i] = pickByCredit(rng, free, credit, 'skill', s.heroId);
    }
  }
  const fitted = fitCost(t, cat);
  return fitted && teamProblem(fitted, cat) === null ? fitted : null;
}

/** A changed copy of the champion that has not been tried before, or null when none turned up */
export function challenger(
  rng: () => number, champion: Team, cat: Catalog, credit: Credit, tried: (key: string) => boolean
): { team: Team; features: string[] } | null {
  for (let k = 0; k < 40; k += 1) {
    const team = cloneTeam(champion);
    const fill = team.some((s) => s.feature === '') && rng() < FILL_SHARE;
    const steps = !fill && rng() < COMBO_SHARE ? 2 + Math.floor(rng() * 2) : 1;
    let features: string[] = [];
    for (let i = 0; i < steps; i += 1) {
      let r = rng();
      const kind = fill ? 'feature' : (MOVES.find(([, w]) => (r -= w) <= 0)?.[0] ?? 'skill');
      features.push(...applyMove(rng, team, kind, cat, credit));
    }
    // With several changes at once the result cannot be credited to one of them
    if (steps > 1) features = [];
    if (teamProblem(team, cat) === null && !tried(teamKey(team))) return { team, features };
  }
  return null;
}

/** Swap one hero of a champion and keep the other two builds: the pair is carried into a new line */
export function breed(rng: () => number, champion: Team, newHero: string, cat: Catalog, credit: Credit): Team | null {
  const team = cloneTeam(champion);
  const i = Math.floor(rng() * 3);
  const used = new Set(team.flatMap((s, j) => (j === i ? [] : s.skillIds)));
  team[i] = buildSlot(rng, newHero, cat, credit, used);
  const fitted = fitCost(team, cat);
  return fitted && teamProblem(fitted, cat) === null ? fitted : null;
}

// ─── Lines ───

export type LineOrigin = 'fresh' | 'hypothesis' | 'bred';
export type LineStatus = 'incubating' | 'open' | 'peaked';

export interface Line {
  id: string;
  origin: LineOrigin;
  /** Hypothesis id, or the parent line id for bred lines */
  from?: string;
  champion: Team;
  /** Champion on the quick seeds and on the confirmation seeds */
  quick: Tally;
  confirm: Tally;
  startGrade: number;
  tries: number;
  sinceImproved: number;
  improvements: number;
  /** Score when the line reached each of STAGES */
  marks?: number[];
}

/**
 * Tries at which lines are compared. A new line cannot be held against a leader that has had hundreds of
 * tries, so it is compared with what other lines had scored at the same point.
 */
export const STAGES = [30, 80, 200];

/** Score of a line: its champion on the confirmation seeds */
export const lineScore = (l: Line): number => score(l.confirm, l.champion);

/** A score that moves less than this after an engine change counts as unchanged */
export const RESCORE_NOISE = 0.01;

/**
 * The line was measured again, usually after an engine change, and `team` is its best build now. A score that moved
 * reopens the line, and its stage marks may not stay above what the champion is worth now. True when it moved.
 */
export function remeasure(l: Line, team: Team, quick: Tally, confirm: Tally): boolean {
  const was = lineScore(l);
  const changed = teamKey(l.champion) !== teamKey(team) || Math.abs(score(confirm, team) - was) >= RESCORE_NOISE;
  Object.assign(l, { champion: team, quick, confirm });
  if (!changed) return false;
  l.sinceImproved = 0;
  l.marks = l.marks?.map((m) => Math.min(m, lineScore(l)));
  return true;
}

export interface ScoredBuild { key: string; score: number }
/** The best `n` builds, best first. A build measured again replaces its older result. */
export const keepBuilds = (kept: ScoredBuild[], b: ScoredBuild, n: number): ScoredBuild[] =>
  [...kept.filter((x) => x.key !== b.key), b].sort((x, y) => y.score - x.score).slice(0, n);

export interface LineRules { incubate: number; patience: number }

export function statusOf(l: Line, rules: LineRules): LineStatus {
  if (l.tries < rules.incubate) return 'incubating';
  return l.sinceImproved >= rules.patience ? 'peaked' : 'open';
}

/** Count one finished try; `win` holds the new champion when the challenger beat the current one */
export function recordTry(l: Line, win?: { team: Team; quick: Tally; confirm: Tally }): void {
  l.tries += 1;
  if (win) {
    l.champion = win.team;
    l.quick = win.quick;
    l.confirm = win.confirm;
    l.sinceImproved = 0;
    l.improvements += 1;
  } else {
    l.sinceImproved += 1;
  }
  const stage = STAGES.indexOf(l.tries);
  if (stage >= 0) (l.marks ??= [])[stage] = lineScore(l);
}

/** Last stage a line has reached: -1 before the first, STAGES.length - 1 for a leader */
export const stageOf = (l: Line): number => STAGES.filter((n) => l.tries >= n).length - 1;

/** Open lines on their way to the next stage: the better half at their last one, furthest stage first */
export function advancing(lines: Line[], rules: LineRules): Line[] {
  const out: Line[] = [];
  for (let s = STAGES.length - 2; s >= 0; s -= 1) {
    const mark = (l: Line): number => l.marks?.[s] ?? 0;
    // Peaked lines and leaders count here as well: they are what the stage usually yields
    const reached = lines.filter((l) => l.marks?.[s] !== undefined).map(mark).sort((a, b) => a - b);
    const cut = reached[Math.floor(reached.length / 2)] ?? Infinity;
    out.push(...lines.filter((l) => statusOf(l, rules) === 'open' && stageOf(l) === s && mark(l) >= cut).sort((a, b) => mark(b) - mark(a)));
  }
  return out;
}

/** Share of picks for the leaders, and for new lines inside their guaranteed tries; the rest goes to advancing lines */
const LEADER_SHARE = 0.25;
const NEW_SHARE = 0.3;

/** New lines that share the tries for new lines */
const INCUBATING_AT_ONCE = 10;

/**
 * Next line to work on. Lines advance in stages, so most attention goes to trios that are still young.
 * A group with nothing to do passes its share on. Null when no line can use a try.
 */
export function pickLine(rng: () => number, lines: Line[], rules: LineRules): Line | null {
  // The furthest ones first, so that a long queue still gets lines through their guaranteed tries
  const incubating = lines.filter((l) => statusOf(l, rules) === 'incubating').sort((a, b) => b.tries - a.tries).slice(0, INCUBATING_AT_ONCE);
  const open = lines.filter((l) => statusOf(l, rules) === 'open').sort((a, b) => lineScore(b) - lineScore(a));
  const leaders = open.filter((l) => stageOf(l) === STAGES.length - 1).slice(0, 8);
  // A few at a time, so that lines finish a stage instead of all creeping forward together
  const next = advancing(lines, rules).slice(0, 4);
  const r = rng();
  const order = r < LEADER_SHARE ? [leaders, next, incubating] : r < LEADER_SHARE + NEW_SHARE ? [incubating, next, leaders] : [next, incubating, leaders];
  const group = [...order, open.slice(0, 8)].find((g) => g.length > 0);
  if (!group) return null;
  // Part of the leaders' share goes to the one closest to a verdict, so that leaders do get finished
  if (group === leaders && rng() < 0.4) return leaders.reduce((a, b) => (b.sinceImproved > a.sinceImproved ? b : a));
  return pickOne(rng, group);
}

/**
 * Hypothesis line still owed tries this run, the least served first; null when all have their share.
 * An open line is owed `floor` tries, a new one enough to finish its guaranteed tries.
 * `hypotheses` holds hypothesis ids, and line ids for those that name all three heroes: such a line counts
 * even when it was bred or founded by an older hypothesis.
 * Without this floor a low-scoring line is never picked, so it can neither peak nor be replaced.
 * `given` counts the tries handed out this run, including the ones still being played.
 */
export function owedLine(lines: Line[], hypotheses: Set<string>, given: Map<string, number>, floor: number, rules: LineRules): Line | null {
  const n = (l: Line): number => given.get(l.id) ?? 0;
  const due = { incubating: rules.incubate, open: floor, peaked: 0 };
  const owed = lines.filter((l) => (hypotheses.has(l.id) || (l.origin === 'hypothesis' && hypotheses.has(l.from ?? ''))) && n(l) < due[statusOf(l, rules)]);
  return owed.length > 0 ? owed.reduce((a, b) => (n(b) < n(a) ? b : a)) : null;
}

// ─── Verdicts on heroes and hero pairs ───

export type Verdict = 'strong' | 'average' | 'ineffective' | 'undecided';
export interface Judgement { key: string; lines: number; peaked: number; best: number; verdict: Verdict }

/** Peaked lines needed before a combination may be called ineffective */
export const JUDGE_MIN: Record<1 | 2, number> = { 1: 6, 2: 4 };

/**
 * Judge every hero (size 1) or hero pair (size 2) by the best potential any of its peaked lines reached.
 * Too few peaked lines, or an unfinished line that already matches the median, leaves it undecided.
 */
export function judge(lines: Line[], size: 1 | 2, rules: LineRules): Judgement[] {
  const peaks = lines.filter((l) => statusOf(l, rules) === 'peaked').map((l) => lineScore(l)).sort((a, b) => a - b);
  const at = (q: number): number => peaks[Math.min(peaks.length - 1, Math.floor(q * peaks.length))] ?? 0;
  const groups = new Map<string, Line[]>();
  for (const l of lines) {
    const ids = l.id.split('+');
    const keys = size === 1 ? ids : [[0, 1], [0, 2], [1, 2]].map(([i, j]) => `${ids[i]}+${ids[j]}`);
    for (const k of keys) groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  return [...groups.entries()].map(([key, ls]) => {
    const done = ls.filter((l) => statusOf(l, rules) === 'peaked');
    const best = Math.max(...ls.map((l) => lineScore(l)));
    let verdict: Verdict = 'undecided';
    if (done.length > 0 && best >= at(0.8)) verdict = 'strong';
    else if (done.length >= JUDGE_MIN[size]) verdict = best < at(0.5) ? 'ineffective' : 'average';
    return { key, lines: ls.length, peaked: done.length, best, verdict };
  });
}

/** Weight of a hero when a new line is founded: record plus a bonus for heroes with few lines */
export function heroWeight(j: Judgement | undefined, average: number): number {
  if (!j) return 3;
  if (j.verdict === 'ineffective') return 0.1;
  return Math.exp((j.best - average) / 0.1) * (0.5 + 2 / (1 + j.lines));
}
