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
}

export const emptyTally = (): Tally => ({ runs: 0, victory: 0, edgeDraw: 0, deficitDraw: 0, defeat: 0, share: 0 });
export function addTally(a: Tally, b: Tally): Tally {
  return {
    runs: a.runs + b.runs,
    victory: a.victory + b.victory,
    edgeDraw: a.edgeDraw + b.edgeDraw,
    deficitDraw: a.deficitDraw + b.deficitDraw,
    defeat: a.defeat + b.defeat,
    share: a.share + b.share,
  };
}

/**
 * Search score, 0–1. Unlike the win rate it still moves when a team loses every battle, so a losing
 * team can be improved step by step. Disadvantage draws earn nothing: they do not predict wins.
 * Never used for the final ranking.
 */
export function grade(t: Tally): number {
  if (t.runs === 0) return 0;
  const points = (t.victory + 0.5 * t.edgeDraw) / t.runs;
  return 0.5 * points + 0.5 * (t.share / t.runs);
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
/** Search score of a build: its grade less the charge for its cards */
export const score = (t: Tally, team: Team): number => grade(t) - CARD_PRICE * cardsOf(team);
/** Result with the charge taken off the wins, for ranking and for the bar. The real win rate is always shown next to it. */
export const charged = (t: Tally, team: Team): Tally => ({ ...t, victory: Math.max(0, t.victory - CARD_PRICE * cardsOf(team) * t.runs) });

/** Final ranking: win, advantage draw, disadvantage draw, then fewer losses. Positive when a is better. */
export function compareRank(a: Tally, b: Tally): number {
  const v = (t: Tally): number[] => [t.victory, t.edgeDraw, t.deficitDraw, -t.defeat].map((x) => x / Math.max(1, t.runs));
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

export type BarVerdict = 'beats' | 'level' | 'below';
/** A finding only beats the bar when the gap is more than two combined standard errors */
export function versusBar(t: Tally, bar: Tally): BarVerdict {
  const gap = winRate(t) - winRate(bar);
  const se = Math.sqrt(winSE(t) ** 2 + winSE(bar) ** 2);
  if (gap > 2 * se) return 'beats';
  return gap < -2 * se ? 'below' : 'level';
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

/** True when any hero carries one of these weapons, whatever its affix */
export const usesWeapon = (team: Team, ids: ReadonlySet<string>): boolean => ids.size > 0 && team.some((s) => ids.has(s.weapon.split('~')[0]));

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
}

/** Lowers a hero's cost by 0.5 and does nothing else */
export const DISCOUNT = 'cs_106002~0.5';

export const teamCost = (team: Team, cat: Catalog): number => team.reduce((a, s) => a + cat.costOf(s.heroId, s.feature), 0);

/** Bring a team within the card and cost limits with as few changes as possible, on heroes without an effect first. Null when impossible. */
export function fitCost(team: Team, cat: Catalog): Team | null {
  const t = cloneTeam(team);
  while (cardsOf(t) > CARD_LIMIT) t.find((s) => s.feature.startsWith(ALLIANCE))!.feature = '';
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

export function teamProblem(team: Team, cat: Catalog): string | null {
  if (team.length !== 3) return 'needs 3 heroes';
  const trio = trioProblem(team.map((s) => s.heroId), cat);
  if (trio) return trio;
  for (const s of team) {
    const affix = s.weapon.split('~')[1];
    if (affix === '济世' && !cat.recoversTroops(cat.mainSkillOf(s.heroId) ?? '')) return `${s.heroId} carries Cứu Thế, but its main strategem never recovers troops`;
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
  if (cardsOf(team) > CARD_LIMIT) return `uses more than ${CARD_LIMIT} Tung hoành cards`;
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
/** Share of picks that ignore credit entirely */
const UNIFORM_PICK = 0.25;
const TEMPERATURE = 0.025;

export class Credit {
  private readonly m = new Map<string, Stat>();
  private total: Stat = { n: 0, sum: 0 };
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
    return (s.sum + PRIOR_N * prior) / (s.n + PRIOR_N) + NOVELTY / Math.sqrt(1 + s.n);
  }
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

/**
 * The champion was measured again after an engine change. A different result reopens the line, and its stage marks
 * may not stay above what the champion is worth now.
 */
export function remeasure(l: Line, quick: Tally, confirm: Tally): void {
  const changed = JSON.stringify([l.quick, l.confirm]) !== JSON.stringify([quick, confirm]);
  l.quick = quick;
  l.confirm = confirm;
  if (!changed) return;
  l.sinceImproved = 0;
  l.marks = l.marks?.map((m) => Math.min(m, lineScore(l)));
}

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

/**
 * Next line to work on. Lines advance in stages, so most attention goes to trios that are still young.
 * A group with nothing to do passes its share on. Null when no line can use a try.
 */
export function pickLine(rng: () => number, lines: Line[], rules: LineRules): Line | null {
  const incubating = lines.filter((l) => statusOf(l, rules) === 'incubating');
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
 * Open hypothesis line still owed tries this run, the least served first; null when all have their share.
 * Without this floor a low-scoring line is never picked, so it can neither peak nor be replaced.
 * `given` counts the tries handed out this run, including the ones still being played.
 */
export function owedLine(lines: Line[], hypotheses: Set<string>, given: Map<string, number>, floor: number, rules: LineRules): Line | null {
  const n = (l: Line): number => given.get(l.id) ?? 0;
  const owed = lines.filter((l) => l.origin === 'hypothesis' && hypotheses.has(l.from ?? '') && statusOf(l, rules) === 'open' && n(l) < floor);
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
