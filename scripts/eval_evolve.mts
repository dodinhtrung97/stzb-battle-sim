/**
 * Team search for one account (execution engine of the skill eval-meta).
 *
 * The search starts from anywhere, tries to beat its own best build, records every try, and only judges
 * a combination once it has stopped improving. See scripts/eval_lines.mts for the rules.
 *
 *   1. Bar      The operator's presets are measured once at full depth. They are the bar to beat and are
 *               never a starting point: no line is founded from them and no credit is learned from them.
 *   2. Develop  Found lines (fresh, hypothesis, or bred from a champion by swapping one hero) and improve
 *               them. A challenger plays the quick seeds; a promising one must also win on other seeds.
 *   3. Verify   Champions get battles on seeds the search never used. Only these numbers are reported.
 *               The leading findings get more, so that one lucky tranche does not decide the order.
 *
 * Valuable strategems are charged like Tung hoành cards. What they are worth is learned from the ledger at the start
 * of each run: how far the score of a decent build fell when one strategem was swapped out and nothing else changed.
 *
 * Usage:
 *   npx tsx scripts/eval_evolve.mts --account <account.json> [--presets <presets.json>]
 *       [--hypotheses <file>] [--budget 240] [--workers 6] [--patience 60] [--cap 4000] [--cost 10] [--hyp-tries 20] [--skill-price 2] [--ledger <dir>] [--bar-only]
 *
 * Ledger: evolve.jsonl (every try, champion and verification). Lines, tries and learnings carry over to a new engine
 * version. Its scores do not: the top lines are measured again at the start of the run and the change is recorded
 * ('rescore'), any other line when it is worked on next. Records from another opponent set or schema are ignored.
 * --recheck measures every champion again, saves the results that differ and stops.
 * All output is in English with Vietnamese game names.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { TREASURES_BY_ID } from '../src/data/treasures';
import { SKILL_REGISTRY } from '../src/data/skills';
import { HERO_SECONDARY_TROOPS } from '../src/data/secondaryTroops';
import { CHENSHOU_FEATURES, makeChenshouLoadout, type ChenshouLoadout } from '../src/data/chenshouFeatures';
import { chenshouStatPatch } from '../src/engine/chenshou';
import { CHENSHOU_VI } from '../src/localization/chenshou';
import { traitsFor, type SecondaryTroopType } from '../src/engine/secondaryTroop';
import { TREASURE_VI, AFFIX_VI } from '../src/localization/treasures';
import { HEROES, HERO_RECORDS, getHeroById, freePointBudget } from '../web/heroes';
import { LEARNABLE_SKILL_IDS } from '../web/teamConfig';
import { hotVersion } from '../web/hotPresets';
import { displayHeroName, displaySkillName } from '../web/displayNames';
import { TROOP_VI, traitVi } from '../src/localization/troops';
import { featureLoadout, featureText, loadOpponents, matchedLevel, REDNESS, type Job, type JobResult } from './eval_worker.mts';
import {
  ALLIANCE, CARD_LIMIT, CARD_PRICE, STAGES, STATS, Credit, addTally, advancing, breed, buildSlot, cardCharged, cardScore, cardsOf, challenger, chargeOf, charged, compareRank, cardVariants, discountVariants, emptyTally, fitCost, grade, heroWeight, judge, lineIdOf, lineScore, parseKey, remeasure, keepBuilds, weaponProblem, RESCORE_NOISE, SKILL_PRICE_MAX, VALUE_MIN,
  isKnownValue, learnSwaps, pairValues, setSkillPrices, skillCharge, skillPrices, skillValues, priceOf,
  owedLine, pickLine, recordTry, score, stageOf, statusOf, teamCost, teamKey, teamProblem, trioProblem, versusBar, winRate, winSE,
  type SwapRecord, type Catalog, type Free, type Judgement, type Line, type LineOrigin, type LineRules, type Slot, type Tally, type Team,
} from './eval_lines.mts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
function arg(name: string, fallback: string): string {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}
const BUDGET_S = Number(arg('budget', '240'));
const WORKERS = Math.max(1, Number(arg('workers', '6')));
const CAP = Number(arg('cap', '4000'));
/** Highest total cost a team may have */
const COST_LIMIT = Number(arg('cost', '10'));
const RULES: LineRules = { incubate: Number(arg('incubate', '30')), patience: Number(arg('patience', '60')) };
/** Tries every open hypothesis line gets in each run, however low it scores */
const HYP_TRIES = Number(arg('hyp-tries', '20'));
/** Charge in points for the most valuable strategem; 0 turns the strategem charge off */
const SKILL_PRICE = Number(arg('skill-price', String(SKILL_PRICE_MAX * 100))) / 100;
const DIR = path.resolve(root, arg('ledger', '.eval-ledger'));
const LEDGER = path.join(DIR, 'evolve.jsonl');
const REPORT = path.join(DIR, 'last-report.md');
const LEARNINGS = path.join(DIR, 'learnings.md');

const SCHEMA = 1;
const TEAMS_OUT = 10;
/** Strongest builds listed when strategems are free */
const STRONGEST_OUT = 5;
/** Pairs listed in the learnings */
const PAIRS_OUT = 10;
/** Battles per opponent for each stage */
const QUICK = 2;
const CONFIRM = 12;
const TRANCHE = 20;
/** Each stage plays its own seeds, so a lucky build cannot carry its luck into the next stage */
const QUICK_SEED = 20260922;
const CONFIRM_SEED = 31000000;
const VERIFY_SEED = 52000000;
/** A challenger this close to the champion on the quick seeds still gets a confirmation */
const QUICK_SLACK = 0.01;
/** Keep founding until this many lines are inside their guaranteed tries */
const INCUBATORS = 10;
/** Verification is cheap for teams far below the bar (one tranche), so most time goes to development */
const VERIFY_SHARE = 0.08;
/** The first few findings are verified to this many tranches: one tranche leaves about ±5 points, five about ±2.4 */
const LEADERS = 3;
const LEADER_TRANCHES = 5;
/** After an engine change this many of the best lines are measured again before anything else */
const RESCORE_TOP = 30;
/** Builds kept per line, so that a champion that got worse can be replaced by a former one */
const BUILDS_KEPT = 3;

// ─── Records ───

type Rec =
  | { k: 'found'; line: string; origin: LineOrigin; from?: string; key: string; quick: Tally; confirm: Tally }
  /** `delta` is the plain change in grade; the charge for cards is added when the ledger is read */
  | { k: 'try'; line: string; key: string; features: string[]; delta: number; quick: Tally; confirm?: Tally; won?: boolean }
  /**
   * A champion that broke a rule (cost) was adjusted and measured again; without a key the line was dropped.
   * `reused`: no battles, another build of the line that was already measured on this engine is the better one now.
   */
  | { k: 'repair'; line: string; key?: string; quick?: Tally; confirm?: Tally; reused?: boolean }
  /**
   * A rule changed and some lines have something new to look for, so they reopen when peaked.
   * No reason: Trần Thọ effects became available (every line). 'cards': Tung hoành cards are charged (lines that use them).
   * 'skills': valuable strategems are charged (lines that use them).
   */
  | { k: 'reopen'; why?: 'cards' | 'skills' }
  /** No longer written: results of older engines always carry over */
  | { k: 'import' }
  /** A champion from an older engine was measured again. `was` and `from` are its old score (strategems not charged) and build; `win` its old verified win rate */
  | { k: 'rescore'; line: string; from: string; was: number; win: number | null; key: string; quick: Tally; confirm: Tally }
  | { k: 'verify'; key: string; tranche: number; tally: Tally }
  | { k: 'run'; ts: number; battles: number; seconds: number; tries: number; improved: number; founded: number; best: number | null; bar: number | null; topPeaks: number | null; cardPrice?: number;
    /** With the strategem charge as well; `best`, `bar` and `topPeaks` leave it out, so that they compare across runs */
    skillPrice?: number; bestValue?: number | null; barValue?: number | null; topValue?: number | null };
type Stamped = Rec & { s: number; e: string; p: string };

/** Fingerprint of engine + data: any change makes old results incomparable */
function engineFingerprint(): string {
  const h = crypto.createHash('sha1');
  for (const dir of ['src/engine', 'src/data']) {
    const abs = path.join(root, dir);
    for (const f of (fs.readdirSync(abs, { recursive: true }) as string[]).filter((x) => x.endsWith('.ts')).sort()) h.update(f).update(fs.readFileSync(path.join(abs, f)));
  }
  return h.digest('hex').slice(0, 16);
}

// ─── Workers ───

class Pool {
  battles = 0;
  private next = 0;
  private readonly waiting = new Map<number, { resolve: (t: Tally) => void; reject: (e: Error) => void }>();
  private readonly load: number[];
  private readonly workers: Worker[];
  constructor(n: number) {
    this.load = Array.from({ length: n }, () => 0);
    this.workers = this.load.map(() => new Worker(new URL('./eval_worker.mts', import.meta.url), { execArgv: ['--import', 'tsx'] }));
    const fail = (e: Error): void => {
      for (const w of this.waiting.values()) w.reject(e);
      this.waiting.clear();
    };
    this.workers.forEach((w, i) => {
      w.on('error', fail);
      w.on('message', (m: JobResult) => {
        this.load[i] -= 1;
        const job = this.waiting.get(m.id);
        this.waiting.delete(m.id);
        if (!job) return;
        if (!m.tally) return job.reject(new Error(m.error));
        this.battles += m.tally.runs;
        job.resolve(m.tally);
      });
    });
  }
  /**
   * Plays the build exactly as its key records it. The order of a hero's two strategems matters in battle and the key
   * sorts them, so playing any other order would give a score that belongs to a build nobody can look up.
   */
  play(build: Team, runs: number, seed: number): Promise<Tally> {
    const team = parseKey(teamKey(build));
    const i = this.load.indexOf(Math.min(...this.load));
    this.load[i] += 1;
    this.next += 1;
    const job: Job = { id: this.next, team, runs, seed };
    return new Promise((resolve, reject) => {
      this.waiting.set(job.id, { resolve, reject });
      this.workers[i].postMessage(job);
    });
  }
  async close(): Promise<void> {
    await Promise.all(this.workers.map((w) => w.terminate()));
  }
}

// ─── Inputs ───

interface RawSlot {
  heroId?: string | null; extraSkillIds?: string[]; freePoints?: Partial<Free>;
  secondaryTroop?: string; secondaryTraits?: string[];
  treasure?: { treasureId?: number; affix?: { name: string; value: number } } | null;
  chenshou?: ChenshouLoadout | null;
}
interface RawPreset { name?: string; slots?: RawSlot[] }
interface Hypothesis { id: string; label: string; heroes: string[]; skills: string[] }

const readJson = (f: string): unknown => JSON.parse(fs.readFileSync(f, 'utf8'));

function readPresets(file: string): RawPreset[] {
  if (!file) return [];
  const raw = readJson(file);
  return (Array.isArray(raw) ? raw : ((raw as { list?: RawPreset[] }).list ?? [])) as RawPreset[];
}

const weaponOf = (t: RawSlot['treasure']): string => (t?.treasureId == null ? '-' : t.affix ? `${t.treasureId}~${t.affix.name}~${t.affix.value}` : String(t.treasureId));

/**
 * Weapons the account can use. The account export lists ids only, so affixes are read from the presets:
 * that is a record of which physical weapons exist, not of which team they belong to.
 */
function weaponOptions(ids: number[], presets: RawPreset[]): string[] {
  const seen = new Set(presets.flatMap((p) => p.slots ?? []).map((s) => weaponOf(s.treasure)).filter((w) => w.includes('~')));
  return ids.filter((id) => TREASURES_BY_ID[id]).flatMap((id) => {
    const known = [...seen].filter((w) => w.startsWith(`${id}~`));
    return known.length > 0 ? known : [String(id)];
  });
}

/** Trim to the budget from the largest stat; a shortfall goes to the largest stat */
function fitFree(raw: Partial<Free> | undefined, budget: number): Free {
  const f = Object.fromEntries(STATS.map((k) => [k, Math.max(0, Math.floor(raw?.[k] ?? 0))])) as Free;
  const largest = (): (typeof STATS)[number] => STATS.reduce((a, b) => (f[b] > f[a] ? b : a));
  let sum = STATS.reduce((a, k) => a + f[k], 0);
  if (sum < budget) f[largest()] += budget - sum;
  for (; sum > budget; sum -= 1) f[largest()] -= 1;
  return f;
}

interface SavedPreset { name: string; team: Team; /** Slots whose saved weapon is not owned; empty in `team` */ missing: number[] }

/** Presets as saved, faults included: `fixPreset` repairs weapons, cost and cards. Any other fault skips the preset. */
function savedPresets(presets: RawPreset[], cat: Catalog, owned: Set<number>): { saved: SavedPreset[]; notes: string[] } {
  const saved: SavedPreset[] = [];
  const notes: string[] = [];
  for (const p of presets) {
    const name = p.name?.trim() || 'unnamed preset';
    const slots = p.slots ?? [];
    if (slots.length !== 3 || slots.some((s) => !s.heroId)) {
      notes.push(`${name}: skipped (needs 3 heroes)`);
      continue;
    }
    const missing = slots.flatMap((s, i) => (s.treasure?.treasureId != null && !owned.has(s.treasure.treasureId) ? [i] : []));
    const team = slots.map((s, i): Slot => {
      const heroId = s.heroId as string;
      return { heroId, skillIds: [...(s.extraSkillIds ?? [])], weapon: missing.includes(i) ? '-' : weaponOf(s.treasure), troop: s.secondaryTroop ?? '', traits: s.secondaryTroop ? [...(s.secondaryTraits ?? [])] : [], free: fitFree(s.freePoints, cat.budgetOf(heroId)), feature: featureText(s.chenshou) };
    });
    const problem = teamProblem(cardVariants(team)[0], { ...cat, costLimit: Infinity });
    if (problem) notes.push(`${name}: skipped (${problem})`);
    else saved.push({ name, team, missing });
  }
  return { saved, notes };
}

function readHypotheses(file: string, cat: Catalog): { hyps: Hypothesis[]; notes: string[] } {
  const hyps: Hypothesis[] = [];
  const notes: string[] = [];
  for (const h of (file ? readJson(file) : []) as Hypothesis[]) {
    const heroes = h.heroes ?? [];
    const skills = h.skills ?? [];
    const missing = [...heroes.filter((x) => !cat.heroes.includes(x)), ...skills.filter((x) => !cat.skills.includes(x))];
    const problem = heroes.length < 1 || heroes.length > 3 ? 'needs 1–3 heroes' : skills.length > 2 ? 'at most 2 strategems' : missing.length ? `not owned: ${missing.join(', ')}` : trioProblem(heroes, cat);
    if (problem) notes.push(`${h.label ?? h.id}: skipped (${problem})`);
    else hyps.push({ id: h.id, label: h.label ?? h.id, heroes, skills });
  }
  return { hyps, notes };
}

// ─── Display ───

const FACTION: Record<string, string> = { 魏: 'Ngụy', 蜀: 'Thục', 吴: 'Ngô', 群: 'Quần', 汉: 'Hán', 晋: 'Tấn' };
const nameCount = new Map<string, number>();
for (const h of HEROES) nameCount.set(displayHeroName(h.name), (nameCount.get(displayHeroName(h.name)) ?? 0) + 1);
/** Different cards can share a name; add the faction so they are not confused */
function heroName(id: string): string {
  const h = getHeroById(id)!;
  const n = displayHeroName(h.name);
  return (nameCount.get(n) ?? 0) > 1 ? `${n} (${FACTION[h.faction] ?? id})` : n;
}
function weaponName(w: string): string {
  if (w === '-') return 'no weapon';
  const [id, affix, value] = w.split('~');
  return `${TREASURE_VI[id] ?? `Weapon #${id}`}${affix ? ` (${AFFIX_VI[affix] ?? 'affix'} ${value})` : ''}`;
}
function featureName(f: string): string {
  if (!f) return 'no Trần Thọ effect';
  const c = featureLoadout(f)!;
  const def = CHENSHOU_FEATURES.find((x) => x.id === c.featureId);
  const name = (CHENSHOU_VI[def?.name ?? ''] ?? c.featureId).replace('Trần Thọ · ', '');
  const detail = c.faction ? ` ${FACTION[c.faction] ?? '?'}` : def?.unit === 'percent' ? ` ${c.value}%` : def?.unit === 'point' ? ` ${c.value}` : '';
  return `${name}${detail}`;
}
const freeText = (f: Free): string => `{${STATS.filter((k) => f[k] > 0).map((k) => `${{ attack: 'A', defense: 'D', strategy: 'S', speed: 'Sp' }[k]}${f[k]}`).join(' ')}}`;
const teamText = (t: Team): string =>
  t.map((s) => `${heroName(s.heroId)}: ${s.skillIds.map((x) => displaySkillName(x)).join(' + ')}; ${weaponName(s.weapon)}; ${s.troop ? `${TROOP_VI[s.troop as SecondaryTroopType] ?? s.troop} [${s.traits.map((x) => traitVi(x)).join(', ')}]` : 'no conversion'}; ${freeText(s.free)}; ${featureName(s.feature)}`).join(' / ');
const comboText = (key: string): string => key.split('+').map(heroName).join(' + ');
const pct = (n: number): string => `${(n * 100).toFixed(1)}%`;
const pm = (t: Tally): string => `±${(2 * winSE(t) * 100).toFixed(1)}`;

// ─── Main ───

async function main(): Promise<void> {
  const t0 = Date.now();
  const acc = readJson(arg('account', '')) as { heroIds?: string[]; skillIds?: string[]; treasureIds?: number[] };
  const presets = readPresets(arg('presets', ''));
  const opps = loadOpponents();
  const level = matchedLevel(opps);
  const listed = new Set(HEROES.map((h) => h.id));
  const learnable = new Set(LEARNABLE_SKILL_IDS);
  const owned = new Set((acc.treasureIds ?? []).map(Number));
  const cat: Catalog = {
    heroes: [...new Set(acc.heroIds ?? [])].filter((id) => listed.has(id) && HERO_RECORDS[id]),
    skills: [...new Set(acc.skillIds ?? [])].filter((id) => learnable.has(id)),
    weapons: weaponOptions([...owned], presets),
    groupOf: (id) => getHeroById(id)?.mutualExclusionGroup ?? null,
    mainSkillOf: (id) => HERO_RECORDS[id]?.mainSkillId ?? null,
    recoversTroops: (id) => SKILL_REGISTRY[id] !== undefined && JSON.stringify(SKILL_REGISTRY[id].output ?? []).includes('"kind":"heal"'),
    budgetOf: (id) => freePointBudget(id, REDNESS, level),
    troopsOf: (id) => HERO_SECONDARY_TROOPS[id] ?? [],
    traitsOf: (t) => traitsFor(t as SecondaryTroopType),
    factionOf: (id) => HERO_RECORDS[id]?.faction ?? '',
    // Trì trọng without a stat table would only raise the cost
    featuresOf: (id) => CHENSHOU_FEATURES.filter((f) => f.combat || f.kind === 'cost_down').filter((f) => f.kind !== 'cost_up' || chenshouStatPatch(id, makeChenshouLoadout(f.id)) !== null)
      .flatMap((f) => (f.kind === 'faction' ? Object.keys(FACTION).filter((x) => x !== HERO_RECORDS[id]?.faction).map((x) => ALLIANCE + x) : [featureText(makeChenshouLoadout(f.id))])),
    costOf: (id, feature) => {
      const own = HERO_RECORDS[id]?.cost ?? 0;
      const c = featureLoadout(feature);
      const kind = CHENSHOU_FEATURES.find((f) => f.id === c?.featureId)?.kind;
      return kind === 'cost_up' ? (chenshouStatPatch(id, c)?.cost ?? own + 0.5) : kind === 'cost_down' ? own - 0.5 : own;
    },
    costLimit: COST_LIMIT,
  };
  if (cat.heroes.length < 3 || cat.skills.length < 6) throw new Error('The account needs at least 3 usable heroes and 6 strategems.');
  const { saved, notes } = savedPresets(presets, cat, owned);
  const { hyps, notes: hypNotes } = readHypotheses(arg('hypotheses', ''), cat);

  // Replay the ledger: lines, credit and battle counts continue where the last run stopped
  const stamp = { s: SCHEMA, e: engineFingerprint(), p: crypto.createHash('sha1').update(hotVersion() + JSON.stringify(opps)).digest('hex').slice(0, 12) };
  const lines = new Map<string, Line>();
  const credit = new Credit();
  /** Builds already played, per line: the search does not repeat them */
  const tried = new Map<string, Set<string>>();
  const isTried = (key: string): boolean => tried.get(lineIdOf(parseKey(key)))?.has(key) ?? false;
  const markTried = (line: string, key: string): void => void (tried.get(line) ?? tried.set(line, new Set()).get(line)!).add(key);
  /** Every build the search ever played: a verified build outside it is only a preset */
  const searched = new Set<string>();
  const spent = new Map<string, number>();
  const verified = new Map<string, { tally: Tally; tranches: number }>();
  /** Latest verification on an older engine, for comparison only */
  const verifiedBefore = new Map<string, { engine: string; tally: Tally }>();
  const runs: Array<Extract<Rec, { k: 'run' }> & { e: string }> = [];
  const rescores: Array<Extract<Rec, { k: 'rescore' }> & { e: string }> = [];
  /** Engine that measured each line's champion */
  const measuredOn = new Map<string, string>();
  /** Lines an older engine started a second time: their builds count, the first line stays */
  const restarted = new Set<string>();
  const seenTranche = new Set<string>();
  const reopened = new Set<string>();
  interface Measured { key: string; quick: Tally; confirm: Tally; score: number }
  /** Best build each line has measured on this engine, with everything charged at today's prices */
  const bestNow = new Map<string, Measured>();
  /** Same with strategems free, so that the charge never hides the strongest build of a line */
  const strongNow = new Map<string, Measured>();
  function rememberNow(line: string, key: string, quick: Tally, confirm: Tally): void {
    const team = parseKey(key);
    for (const [best, s] of [[bestNow, score(confirm, team)], [strongNow, cardScore(confirm, team)]] as const) {
      if (s > (best.get(line)?.score ?? -Infinity) && teamProblem(team, cat) === null) best.set(line, { key, quick, confirm, score: s });
    }
  }
  /** Best confirmed builds of each line, best first */
  const builds = new Map<string, Array<{ key: string; score: number }>>();
  const remember = (line: string, key: string, confirm: Tally): void => void builds.set(line, keepBuilds(builds.get(line) ?? [], { key, score: score(confirm, parseKey(key)) }, BUILDS_KEPT));
  const spend = (key: string, n: number): void => void spent.set(key, (spent.get(key) ?? 0) + n);

  function apply(r: Rec, engine = stamp.e): void {
    const current = engine === stamp.e;
    if (r.k === 'run') return void runs.push({ ...r, e: engine });
    if (r.k === 'import') return void restarted.clear();
    if (r.k === 'reopen') {
      const why = r.why ?? 'features';
      if (reopened.has(why)) return;
      reopened.add(why);
      const concerned = (l: Line): boolean => (why === 'cards' ? cardsOf(l.champion) > 0 : why === 'skills' ? skillCharge(l.champion) > 0 : true);
      for (const l of lines.values()) if (concerned(l)) l.sinceImproved = 0;
      return;
    }
    if (r.k === 'verify') {
      if (!current) {
        const b = verifiedBefore.get(r.key);
        return void verifiedBefore.set(r.key, { engine, tally: b?.engine === engine ? addTally(b.tally, r.tally) : r.tally });
      }
      if (seenTranche.has(`${r.key}#${r.tranche}`)) return;
      seenTranche.add(`${r.key}#${r.tranche}`);
      const v = verified.get(r.key) ?? { tally: emptyTally(), tranches: 0 };
      verified.set(r.key, { tally: addTally(v.tally, r.tally), tranches: Math.max(v.tranches, r.tranche + 1) });
      return spend(r.key, r.tally.runs);
    }
    const line = lines.get(r.line);
    if (r.k === 'repair' && (!r.key || !r.quick || !r.confirm)) return void lines.delete(r.line);
    const key = r.key!;
    if (current && !(r.k === 'repair' && r.reused)) spend(key, r.quick!.runs + (r.confirm?.runs ?? 0));
    searched.add(key);
    if (r.k === 'repair' || r.k === 'rescore') {
      if (r.k === 'rescore') rescores.push({ ...r, e: engine });
      restarted.delete(r.line);
      // Results moved: builds that failed against the old champion may be worth another try
      if (line && remeasure(line, parseKey(key), r.quick!, r.confirm!) && !(r.k === 'repair' && r.reused)) tried.delete(r.line);
      if (line) measuredOn.set(r.line, engine);
    }
    markTried(r.line, key);
    if (r.confirm) remember(r.line, key, r.confirm);
    if (r.confirm && current) rememberNow(r.line, key, r.quick!, r.confirm);
    if (r.k === 'found') {
      if (line) return void restarted.add(r.line);
      lines.set(r.line, { id: r.line, origin: r.origin, from: r.from, champion: parseKey(key), quick: r.quick, confirm: r.confirm, startGrade: score(r.confirm, parseKey(key)), tries: 0, sinceImproved: 0, improvements: 0 });
      return void measuredOn.set(r.line, engine);
    }
    if (r.k !== 'try') return;
    const ours = line && !restarted.has(r.line) ? line : undefined;
    credit.add(r.features, r.delta - (ours ? chargeOf(parseKey(key)) - chargeOf(ours.champion) : 0));
    if (!ours) return;
    const won = r.won && r.confirm ? { team: parseKey(key), quick: r.quick, confirm: r.confirm } : undefined;
    recordTry(ours, won);
    if (won) measuredOn.set(r.line, engine);
  }
  const rows: Stamped[] = [];
  if (fs.existsSync(LEDGER)) {
    for (const row of fs.readFileSync(LEDGER, 'utf8').split('\n')) {
      if (!row.trim()) continue;
      let r: Stamped;
      try {
        r = JSON.parse(row) as Stamped;
      } catch {
        continue; // half-written last line of an interrupted run
      }
      if (r.s === stamp.s && r.p === stamp.p) rows.push(r);
    }
  }
  // Prices come first: replaying the ledger scores every build with them
  const swaps = learnSwaps(rows as SwapRecord[]);
  const values = skillValues(swaps);
  setSkillPrices(skillPrices(values, SKILL_PRICE));
  for (const r of rows) apply(r, r.e);
  const engineChanged = rows.length > 0 && !rows.some((r) => r.e === stamp.e);
  fs.mkdirSync(DIR, { recursive: true });
  const save = (r: Rec): void => {
    fs.appendFileSync(LEDGER, `${JSON.stringify({ ...stamp, ...r })}\n`, 'utf8');
    apply(r);
  };
  const before = { lines: lines.size, tries: [...lines.values()].reduce((a, l) => a + l.tries, 0) };

  let seed = (Number(arg('sampler-seed', '20261231')) + before.tries * 7919 + runs.length) >>> 0;
  const rng = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const pool = new Pool(WORKERS);
  const deadline = t0 + BUDGET_S * 1000;
  const developUntil = deadline - BUDGET_S * 1000 * VERIFY_SHARE;

  /** Add verification battles, never past the cap for one composition */
  async function verify(key: string, tranches = 1): Promise<void> {
    const first = verified.get(key)?.tranches ?? 0;
    const room = Math.floor((CAP - (spent.get(key) ?? 0)) / (TRANCHE * opps.length));
    await Promise.all(Array.from({ length: Math.min(room, tranches) }, async (_, i) => {
      const tranche = first + i;
      const tally = await pool.play(parseKey(key), TRANCHE, VERIFY_SEED + tranche * 1000);
      save({ k: 'verify', key, tranche, tally });
    }));
  }

  if (process.argv.includes('--recheck')) {
    let changed = 0;
    let down = 0;
    await Promise.all([...lines.values()].map(async (l) => {
      const was = lineScore(l);
      const confirm = await pool.play(l.champion, CONFIRM, CONFIRM_SEED);
      if (JSON.stringify(confirm) === JSON.stringify(l.confirm)) return;
      save({ k: 'repair', line: l.id, key: teamKey(l.champion), quick: await pool.play(l.champion, QUICK, QUICK_SEED), confirm });
      changed += 1;
      if (lineScore(l) < was) down += 1;
    }));
    await pool.close();
    console.log(`${lines.size} champions measured again: ${changed} had a different result, ${down} of them lower. ${pool.battles} battles in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return;
  }

  const outdated = (l: Line): boolean => measuredOn.get(l.id) !== stamp.e || teamProblem(l.champion, cat) !== null;
  const byScore = (): Line[] => [...lines.values()].sort((a, b) => lineScore(b) - lineScore(a));
  /** Closest build the rules allow: within cost and cards, and without a weapon its hero cannot use */
  function legal(team: Team): Team | null {
    const t = fitCost(team, cat);
    if (!t) return null;
    for (const slot of t) if (weaponProblem(slot, cat) !== null) slot.weapon = '-';
    return teamProblem(t, cat) === null ? t : null;
  }
  const rescoring = new Map<string, Promise<void>>();
  /** Measure a line on this engine: its champion, and its former best builds when the champion got worse */
  function rescore(l: Line): Promise<void> {
    const running = rescoring.get(l.id);
    if (running) return running;
    const job = (async () => {
      const from = teamKey(l.champion);
      const was = lineScore(l);
      const wasUncharged = cardScore(l.confirm, l.champion);
      const old = verifiedBefore.get(from)?.tally;
      const measure = async (team: Team) => {
        const [quick, confirm] = await Promise.all([pool.play(team, QUICK, QUICK_SEED), pool.play(team, CONFIRM, CONFIRM_SEED)]);
        return { key: teamKey(team), quick, confirm, score: score(confirm, team) };
      };
      const champion = legal(l.champion);
      const results = champion ? [await measure(champion)] : [];
      if (!champion || results[0].score < was - RESCORE_NOISE) {
        const others = (builds.get(l.id) ?? []).map((b) => b.key).filter((k) => k !== from && k !== results[0]?.key && teamProblem(parseKey(k), cat) === null);
        results.push(...(await Promise.all(others.map((k) => measure(parseKey(k))))));
      }
      if (results.length === 0) return save({ k: 'repair', line: l.id });
      const top = results.reduce((a, b) => (b.score > a.score ? b : a));
      save({ k: 'rescore', line: l.id, from, was: wasUncharged, win: old ? winRate(old) : null, key: top.key, quick: top.quick, confirm: top.confirm });
    })().finally(() => rescoring.delete(l.id));
    rescoring.set(l.id, job);
    return job;
  }
  if (SKILL_PRICE > 0 && !reopened.has('skills')) save({ k: 'reopen', why: 'skills' });
  /** Lines that moved to a build they had already measured, because it is worth more after the charge */
  let repriced = 0;
  for (const l of byScore()) {
    const b = bestNow.get(l.id);
    if (outdated(l) || !b || b.score < lineScore(l) + RESCORE_NOISE) continue;
    save({ k: 'repair', line: l.id, key: b.key, quick: b.quick, confirm: b.confirm, reused: true });
    repriced += 1;
  }
  // 0. Older results: measure the best lines on this engine until the whole top is up to date
  for (;;) {
    const old = byScore().slice(0, RESCORE_TOP).filter(outdated);
    if (old.length === 0) break;
    await Promise.all(old.map(rescore));
  }

  /**
   * The best of several versions of a preset. All get one tranche; a version can only be chosen after LEADER_TRANCHES,
   * because the best of many short results is mostly luck.
   */
  async function bestVersion(versions: Team[]): Promise<Team> {
    if (versions.length === 1) return versions[0];
    const keys = [...new Set(versions.map(teamKey))];
    // A repair already chosen at this depth on an older engine is kept: choosing again would take most of the run
    const chosen = keys.filter((k) => (verifiedBefore.get(k)?.tally.runs ?? 0) >= LEADER_TRANCHES * TRANCHE * opps.length)
      .sort((a, b) => compareRank(charged(verifiedBefore.get(b)!.tally, parseKey(b)), charged(verifiedBefore.get(a)!.tally, parseKey(a))));
    if (chosen.length > 0) return parseKey(chosen[0]);
    await Promise.all(keys.filter((k) => !verified.has(k)).map((k) => verify(k)));
    const result = (k: string): Tally => charged(verified.get(k)?.tally ?? emptyTally(), parseKey(k));
    for (;;) {
      const top = [...keys].sort((a, b) => compareRank(result(b), result(a))).slice(0, LEADERS);
      const shallow = top.filter((k) => (verified.get(k)?.tranches ?? 0) < LEADER_TRANCHES && (spent.get(k) ?? 0) + TRANCHE * opps.length <= CAP);
      if (!shallow.includes(top[0])) return parseKey(top[0]);
      await Promise.all(shallow.map((k) => verify(k, LEADER_TRANCHES - (verified.get(k)?.tranches ?? 0))));
    }
  }
  /** Repair a faulty preset with the fewest changes: an owned weapon for a missing one, then Trần Thọ effects for cards and cost */
  async function fixPreset(p: SavedPreset): Promise<{ name: string; team: Team; over: boolean }> {
    let team = p.team;
    for (const i of p.missing) if (cat.weapons.length > 0) team = await bestVersion(cat.weapons.map((weapon) => team.map((s, j) => (j === i ? { ...s, weapon } : s))));
    team = await bestVersion(cardVariants(team));
    const cost = teamCost(team, cat);
    const fits = cost > cat.costLimit ? discountVariants(team, cat) : [];
    if (fits.length > 0) team = await bestVersion(fits);
    const over = teamCost(team, cat) > cat.costLimit;
    const faults = [p.missing.length ? 'a weapon is not owned' : '', cardsOf(p.team) > CARD_LIMIT ? `more than ${CARD_LIMIT} Tung hoành cards` : '', cost > cat.costLimit ? `cost ${cost} is over the limit of ${cat.costLimit}` : ''].filter(Boolean);
    const changes = team.flatMap((s, i) => [s.weapon !== p.team[i].weapon ? `${weaponName(s.weapon)} on ${heroName(s.heroId)}` : '', s.feature !== p.team[i].feature ? `${featureName(s.feature)} on ${heroName(s.heroId)}` : ''].filter(Boolean));
    if (faults.length) notes.push(`${p.name}: ${faults.join(', ')}; ${changes.length ? `fixed with ${changes.join(' and ')}` : 'no fix found'}${over ? '. Still over the cost limit: measured, but not used as the bar' : ''}`);
    return { name: changes.length ? `${p.name} (fixed)` : p.name, team, over };
  }

  // 1. The bar: every preset once, faulty ones repaired first, then the best three to full depth
  const bars = await Promise.all(saved.map(fixPreset));
  const barKeys = [...new Set(bars.map((b) => teamKey(b.team)))];
  const tallyOf = (key: string): Tally => verified.get(key)?.tally ?? emptyTally();
  await Promise.all(barKeys.filter((k) => !verified.has(k)).map((k) => verify(k)));
  /** Result with cards and strategems charged: decides every order and the comparison with the bar */
  const chargedOf = (key: string): Tally => charged(tallyOf(key), parseKey(key));
  const rankKeys = (ks: string[]): string[] => ks.filter((k) => tallyOf(k).runs > 0).sort((a, b) => compareRank(chargedOf(b), chargedOf(a)));
  const eligible = barKeys.filter((k) => bars.some((b) => !b.over && teamKey(b.team) === k));
  await Promise.all(rankKeys(eligible).slice(0, 3).map((k) => verify(k, 99)));
  const barKey = rankKeys(eligible)[0];
  const bar = barKey ? chargedOf(barKey) : null;
  /** The same order and bar when strategems are free: how strong a team is, whatever it uses up */
  const strongOf = (key: string): Tally => cardCharged(tallyOf(key), parseKey(key));
  const rankStrong = (ks: string[]): string[] => ks.filter((k) => tallyOf(k).runs > 0).sort((a, b) => compareRank(strongOf(b), strongOf(a)));
  const strongBarKey = rankStrong(eligible)[0];
  const strongBar = strongBarKey ? strongOf(strongBarKey) : null;

  if (process.argv.includes('--bar-only')) {
    await pool.close();
    console.log(`${pool.battles} battles in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const k of rankKeys(barKeys)) console.log(`${bars.find((b) => teamKey(b.team) === k)?.name}: ${pct(winRate(tallyOf(k)))} ${pm(tallyOf(k))} (${tallyOf(k).runs}), ${pct(winRate(chargedOf(k)))} after charge`);
    console.log(notes.join('\n'));
    return;
  }

  // 2. Develop lines
  let founded = 0;
  let tries = 0;
  let improved = 0;
  let founding = 0;
  const hypIds = new Set(hyps.map((h) => h.id));
  const given = new Map<string, number>();
  /** Tries by the stage the line was in: new lines, each stage, leaders */
  const byStage = STAGES.map(() => 0).concat(0);
  const reserved = new Set<string>(lines.keys());
  const pending = new Set<string>();

  function pickHero(taken: string[], judged: Map<string, Judgement>, pairs: Map<string, Judgement>, average: number): string | null {
    const options = cat.heroes.filter((h) => !taken.includes(h) && trioProblem([...taken, h], cat) === null);
    const ws = options.map((h) => {
      const pairVerdicts = taken.map((t) => pairs.get([t, h].sort().join('+'))?.verdict);
      return heroWeight(judged.get(h), average) * (pairVerdicts.includes('ineffective') ? 0.1 : pairVerdicts.includes('strong') ? 1.5 : 1);
    });
    let r = rng() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < options.length; i += 1) if ((r -= ws[i]) <= 0) return options[i];
    return options.at(-1) ?? null;
  }

  async function found(): Promise<void> {
    const all = [...lines.values()];
    const heroes = new Map(judge(all, 1, RULES).map((j) => [j.key, j]));
    const pairs = new Map(judge(all, 2, RULES).map((j) => [j.key, j]));
    const average = heroes.size ? [...heroes.values()].reduce((a, j) => a + j.best, 0) / heroes.size : 0;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      // Every hypothesis is owed three lines; after that hypotheses compete like anything else.
      // One that names all three heroes is a single line, whoever founded it: owing it more would block the queue
      const owed = hyps.find((h) => (h.heroes.length === 3 ? !reserved.has([...h.heroes].sort().join('+')) : all.filter((l) => l.from === h.id).length < 3) && ![...pending].some((p) => p === h.id));
      let team: Team | null = null;
      let origin: LineOrigin = 'fresh';
      let from: string | undefined;
      if (owed && attempt < 20) {
        origin = 'hypothesis';
        from = owed.id;
      } else if (all.length >= 10 && rng() < 0.5) {
        const parents = all.filter((l) => statusOf(l, RULES) !== 'incubating').sort((a, b) => lineScore(b) - lineScore(a)).slice(0, 12);
        const parent = parents[Math.floor(rng() ** 1.5 * parents.length)];
        if (parent) {
          origin = 'bred';
          from = parent.id;
          const hero = pickHero(parent.champion.map((s) => s.heroId), heroes, pairs, average);
          team = hero ? breed(rng, parent.champion, hero, cat, credit) : null;
          if (!team) continue;
        }
      }
      if (!team) {
        const ids = owed && origin === 'hypothesis' ? [...owed.heroes] : [];
        while (ids.length < 3) {
          const h = pickHero(ids, heroes, pairs, average);
          if (!h) break;
          ids.push(h);
        }
        if (ids.length < 3) continue;
        const used = new Set<string>(origin === 'hypothesis' ? owed!.skills : []);
        const forced = [...used];
        for (const f of forced) used.delete(f);
        team = ids.map((h, i) => buildSlot(rng, h, cat, credit, used, i === 0 ? forced : []));
        for (let i = 2; i > 0; i -= 1) {
          const j = Math.floor(rng() * (i + 1));
          [team[i], team[j]] = [team[j], team[i]];
        }
        team = fitCost(team, cat);
        if (!team) continue;
      }
      const line = lineIdOf(team);
      const key = teamKey(team);
      if (reserved.has(line) || teamProblem(team, cat) !== null) continue;
      reserved.add(line);
      if (origin === 'hypothesis') pending.add(from!);
      const [quick, confirm] = await Promise.all([pool.play(team, QUICK, QUICK_SEED), pool.play(team, CONFIRM, CONFIRM_SEED)]);
      if (origin === 'hypothesis') pending.delete(from!);
      save({ k: 'found', line, origin, from, key, quick, confirm });
      founded += 1;
      return;
    }
  }

  async function develop(line: Line): Promise<void> {
    if (outdated(line)) return rescore(line);
    const c = challenger(rng, line.champion, cat, credit, (k) => isTried(k) || pending.has(k));
    if (!c) {
      // Nothing untried turned up near this champion: that is evidence of a peak as well
      recordTry(line);
      return;
    }
    const key = teamKey(c.team);
    pending.add(key);
    const parentQuick = grade(line.quick);
    const parentScore = score(line.quick, line.champion);
    const quick = await pool.play(c.team, QUICK, QUICK_SEED);
    let confirm: Tally | undefined;
    if (score(quick, c.team) >= parentScore - QUICK_SLACK) confirm = await pool.play(c.team, CONFIRM, CONFIRM_SEED);
    pending.delete(key);
    // Compare with the champion as it is now: another try may have replaced it meanwhile
    const won = confirm !== undefined && score(confirm, c.team) > lineScore(line);
    save({ k: 'try', line: line.id, key, features: c.features, delta: Number((grade(quick) - parentQuick).toFixed(4)), quick, confirm, won });
    tries += 1;
    if (won) improved += 1;
  }

  async function developer(): Promise<void> {
    while (Date.now() < developUntil) {
      const all = [...lines.values()];
      const incubating = all.filter((l) => statusOf(l, RULES) === 'incubating').length;
      const owed = owedLine(all, hypIds, given, HYP_TRIES, RULES);
      const line = owed ?? pickLine(rng, all, RULES);
      if (!line || (!owed && incubating + founding < INCUBATORS)) {
        founding += 1;
        await found();
        founding -= 1;
      } else {
        given.set(line.id, (given.get(line.id) ?? 0) + 1);
        byStage[stageOf(line) + 1] += 1;
        await develop(line);
      }
    }
  }
  await Promise.all(Array.from({ length: WORKERS * 2 }, developer));

  // 3. Verify champions: one tranche for the best lines, then more for real contenders
  const champKeys = (): string[] => byScore().filter((l) => !outdated(l)).map((l) => teamKey(l.champion));
  const strongKeys = [...strongNow.values()].sort((a, b) => b.score - a.score).slice(0, STRONGEST_OUT).map((b) => b.key);
  await Promise.all([...new Set([...champKeys().slice(0, TEAMS_OUT * 2), ...strongKeys])].filter((k) => !verified.has(k)).map((k) => verify(k)));
  const hasRoom = (k: string): boolean => (spent.get(k) ?? 0) + TRANCHE * opps.length <= CAP;
  // Best verified build per line, including former champions. A replay of a preset is not a finding.
  function findings(rank = rankKeys): string[] {
    const seenLines = new Set<string>();
    return rank([...verified.keys()].filter((k) => searched.has(k) && !barKeys.includes(k) && lines.has(lineIdOf(parseKey(k))) && teamProblem(parseKey(k), cat) === null)).filter((k) => {
      const id = lineIdOf(parseKey(k));
      return seenLines.has(id) ? false : Boolean(seenLines.add(id));
    });
  }
  // Deepen the leaders. One that falls back is replaced by the next, until the first few all have full depth
  while (Date.now() < deadline - 2000) {
    const next = [...new Set([...findings().slice(0, LEADERS), ...findings(rankStrong).slice(0, 1)])].filter((k) => (verified.get(k)?.tranches ?? 0) < LEADER_TRANCHES && hasRoom(k));
    if (next.length === 0) break;
    await Promise.all(next.map((k) => verify(k, Math.min(2, LEADER_TRANCHES - (verified.get(k)?.tranches ?? 0)))));
  }
  // Beyond that, only a team that is not clearly below the bar earns more battles; the rest are better spent improving it
  const contender = (k: string): boolean => (bar === null || versusBar(chargedOf(k), bar) !== 'below') && hasRoom(k);
  while (Date.now() < deadline - 2000) {
    const next = rankKeys(champKeys()).filter(contender).slice(0, WORKERS);
    if (next.length === 0) break;
    await Promise.all(next.map((k) => verify(k)));
  }
  await pool.close();

  // ─── Report ───
  const all = [...lines.values()];
  const byStatus = (s: string): Line[] => all.filter((l) => statusOf(l, RULES) === s);
  const peaked = byStatus('peaked');
  const topMean = (f: (l: Line) => number): number | null => {
    const xs = all.map(f).sort((a, b) => b - a).slice(0, 10);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const top = findings().slice(0, TEAMS_OUT);
  const best = top[0] ? chargedOf(top[0]) : null;
  const strongest = findings(rankStrong).slice(0, STRONGEST_OUT);
  const seconds = (Date.now() - t0) / 1000;
  save({ k: 'run', ts: Date.now(), battles: pool.battles, seconds, tries, improved, founded, best: strongest[0] ? winRate(strongOf(strongest[0])) : null, bar: strongBar ? winRate(strongBar) : null, topPeaks: topMean((l) => cardScore(l.confirm, l.champion)), cardPrice: CARD_PRICE, skillPrice: SKILL_PRICE, bestValue: best ? winRate(best) : null, barValue: bar ? winRate(bar) : null, topValue: topMean(lineScore) });

  const presetTrio = new Map(bars.map((b) => [lineIdOf(b.team), b.name]));
  const nameOfBar = (k: string): string => bars.find((b) => teamKey(b.team) === k)?.name ?? '?';
  const rates = (t: Tally): string => `${pct(winRate(t))} ${pm(t)} | ${pct(t.edgeDraw / t.runs)} | ${pct(t.deficitDraw / t.runs)} | ${pct(t.defeat / t.runs)} | ${t.runs}`;
  const verdictText = (t: Tally, against = bar): string => (against ? { beats: '**beats the bar**', level: 'level with the bar', below: 'below the bar' }[versusBar(t, against)] : 'no bar');
  const points = (x: number): string => (x * 100).toFixed(1);
  /** Strategems whose value is not known yet, so the charge may be too low */
  const unknownIn = (t: Team): string[] => t.flatMap((s) => s.skillIds).filter((id) => !values.some((v) => v.id === id && isKnownValue(v)));
  const skillChargeText = (k: string): string => {
    const unknown = unknownIn(parseKey(k)).length;
    return `${points(skillCharge(parseKey(k)))}${unknown ? ` (${unknown} of 6 unknown)` : ''}`;
  };
  const chargeText = (k: string): string => `${cardsOf(parseKey(k))} | ${skillChargeText(k)}`;
  const out: string[] = [];
  out.push('# Team search report · your account', '');
  out.push(`- Opponents: ${opps.length} Team meta teams, level ${level}. Our redness is fixed at ${REDNESS}. Engine \`${stamp.e}\`.`);
  out.push(`- Team cost limit: ${cat.costLimit}. Account: ${cat.heroes.length} heroes, ${cat.skills.length} strategems, ${owned.size} weapons.`);
  out.push(`- This run: ${pool.battles.toLocaleString('en-US')} battles in ${seconds.toFixed(0)} s. ${founded} new lines, ${tries} tries, ${improved} improvements.`);
  const headline = (k: string, after: Tally): string => `${pct(winRate(tallyOf(k)))} ${pm(tallyOf(k))} (${tallyOf(k).runs} battles), ${pct(winRate(after))} after the charge, strategem charge ${skillChargeText(k)}`;
  out.push(`- Bar: ${bar ? `**${nameOfBar(barKey)}** at ${headline(barKey, bar)}. Presets are never used as a starting point.` : 'none (no usable presets).'}`);
  out.push(`- Best value: ${best ? `${comboText(lineIdOf(parseKey(top[0])))} at ${headline(top[0], best)}: ${verdictText(best)}.` : 'none verified yet.'}`);
  if (strongest[0]) out.push(`- Strongest, strategems not charged: ${comboText(lineIdOf(parseKey(strongest[0])))} at ${pct(winRate(tallyOf(strongest[0])))} ${pm(tallyOf(strongest[0]))} (${tallyOf(strongest[0]).runs} battles): ${verdictText(strongOf(strongest[0]), strongBar)}, which is then ${nameOfBar(strongBarKey)} at ${strongBar ? pct(winRate(strongBar)) : '-'}.`);
  out.push(`- Tung hoành cards: at most ${CARD_LIMIT} per team, and each costs ${(CARD_PRICE * 100).toFixed(0)} points of win rate and of score.`);
  out.push(`- Valuable strategems: the most valuable one costs ${points(SKILL_PRICE)} points and the others in proportion, see the table below. The order and the comparison with the bar use the win rate after both charges.${repriced ? ` ${repriced} lines moved to a build they had already measured, because it is worth more after the charge.` : ''}`);
  out.push('', `## Top ${top.length} findings`, '', 'One build per hero trio, verified on seeds the search never used. ± is two standard errors. Win and draw rates come from the battle count shown.', '');
  out.push('| # | Win | Advantage draw | Disadvantage draw | Loss | Battles | Cards | Strategem charge (points) | Win after charge | Against the bar | Line | Cost | Team (hero: strategems; weapon; troop [traits]; free points; Trần Thọ effect) |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  top.forEach((k, i) => {
    const l = lines.get(lineIdOf(parseKey(k)))!;
    const same = presetTrio.get(l.id);
    out.push(`| ${i + 1} | ${rates(tallyOf(k))} | ${chargeText(k)} | ${pct(winRate(chargedOf(k)))} | ${verdictText(chargedOf(k))} | ${l.origin}, ${statusOf(l, RULES)}${same ? `, same heroes as preset ${same}` : ''} | ${teamCost(parseKey(k), cat)} | ${teamText(parseKey(k))} |`);
  });
  const sameBuild = (k: string): string => (top.includes(k) ? `same build as #${top.indexOf(k) + 1} above` : teamText(parseKey(k)));
  out.push('', '## Strongest builds, strategems not charged', '', 'Ranked by win rate with only the cards charged. Use these when nothing else needs the same strategems.', '');
  out.push('| # | Win | Battles | Cards | Strategem charge (points) | Against the strongest preset | Team |', '| --- | --- | --- | --- | --- | --- | --- |');
  strongest.forEach((k, i) => out.push(`| ${i + 1} | ${pct(winRate(tallyOf(k)))} ${pm(tallyOf(k))} | ${tallyOf(k).runs} | ${chargeText(k)} | ${verdictText(strongOf(k), strongBar)} | ${comboText(lineIdOf(parseKey(k)))}: ${sameBuild(k)} |`));
  const known = values.filter(isKnownValue);
  const unknown = [...new Set([...top, ...strongest, ...barKeys].flatMap((k) => unknownIn(parseKey(k))))];
  out.push('', '## Valuable strategems', '', `Learned from ${swaps.length.toLocaleString('en-US')} tries that replaced one strategem in a decent build and changed nothing else. The loss is the average drop in score, each hero trio counting once. A value needs ${VALUE_MIN.trios} trios and ${VALUE_MIN.tries} tries.`, '');
  out.push('| Strategem | Trios | Tries | Score lost without it (points) | Charge (points) |', '| --- | --- | --- | --- | --- |');
  for (const v of known) out.push(`| ${displaySkillName(v.id)} | ${v.trios} | ${v.tries} | ${points(v.loss)} ±${points(2 * v.se)} | ${points(priceOf(v.id))} |`);
  if (unknown.length > 0) out.push('', `Value unknown, not charged yet, used by teams in this report: ${unknown.map((id) => displaySkillName(id)).join(', ')}. Unknown does not mean cheap.`);
  const moved = rescores.filter((r) => r.e === stamp.e && lines.has(r.line)).map((r) => ({ ...r, now: cardScore(r.confirm, parseKey(r.key)) })).sort((a, b) => b.was - a.was);
  const change = (d: number): string => `${d >= 0 ? '+' : ''}${d.toFixed(3)}`;
  const changeHead = ['| Heroes | Score, before → now | Change | Verified win, before → now | Build |', '| --- | --- | --- | --- | --- |'];
  const changeRow = (r: (typeof moved)[number]): string => {
    const now = tallyOf(r.key);
    return `| ${comboText(r.line)} | ${r.was.toFixed(3)} → ${r.now.toFixed(3)} | ${change(r.now - r.was)} | ${r.win == null ? '-' : pct(r.win)} → ${now.runs ? `${pct(winRate(now))} (${now.runs} battles)` : '-'} | ${r.key === r.from ? 'same' : 'former or adjusted build is better now'} |`;
  };
  if (moved.length > 0) {
    const count = (f: (d: number) => boolean): number => moved.filter((r) => f(r.now - r.was)).length;
    out.push('', '## Scores on the new engine', '', `${engineChanged ? 'The engine changed since the last run. ' : ''}${moved.length} lines from older engines were measured again on this one: ${count((d) => d >= RESCORE_NOISE)} higher, ${count((d) => d <= -RESCORE_NOISE)} lower, ${count((d) => Math.abs(d) < RESCORE_NOISE)} about the same (less than ${RESCORE_NOISE} apart). Best 15 by their old score:`, '', ...changeHead, ...moved.slice(0, 15).map(changeRow));
  }
  out.push('', '## Lines', '');
  out.push(`${all.length} lines: ${byStatus('incubating').length} incubating, ${byStatus('open').length} open, ${peaked.length} peaked. ${before.lines} lines and ${before.tries} tries came from earlier runs.`);
  const waiting = all.filter(outdated).length;
  if (waiting > 0) out.push(`${waiting} lines still carry a score from an older engine; each is measured again before its next try.`);
  out.push(`A line is peaked after ${RULES.patience} tries in a row without an improvement. Open lines have not reached their potential and are not judged.`, '');
  const stageNames = [`new (under ${STAGES[0]} tries)`, ...STAGES.slice(1).map((n, i) => `${STAGES[i]}–${n - 1} tries`), `leaders (${STAGES.at(-1)}+ tries)`];
  out.push(`At ${STAGES.slice(0, -1).join(' and ')} tries the better half of the lines goes on; the others wait and are not judged. ${advancing(all, RULES).length} lines are going on now. Tries this run: ${stageNames.map((n, i) => `${n} ${byStage[i]}`).join(', ')}.`, '');
  const row = (l: Line): string => `| ${comboText(l.id)} | ${l.origin} | ${statusOf(l, RULES)} | ${l.startGrade.toFixed(3)} → ${lineScore(l).toFixed(3)} | ${l.tries} | ${l.improvements} | ${l.sinceImproved} |`;
  const lineHead = ['| Heroes | Origin | Status | Score, start → now | Tries | Improvements | Tries since last improvement |', '| --- | --- | --- | --- | --- | --- | --- |'];
  out.push('### Most promising lines still improving', '', ...lineHead, ...byStatus('open').sort((a, b) => lineScore(b) - lineScore(a)).slice(0, 10).map(row), '');
  out.push('### Best peaked lines', '', ...lineHead, ...[...peaked].sort((a, b) => lineScore(b) - lineScore(a)).slice(0, 10).map(row), '');
  out.push('## Hypotheses', '');
  if (hyps.length === 0) out.push('None supplied.');
  else {
    out.push('| Hypothesis | Lines | Peaked | Tries | Best score | Best verified win |', '| --- | --- | --- | --- | --- | --- |');
    for (const h of hyps) {
      const ls = all.filter((l) => h.heroes.every((x) => l.id.split('+').includes(x)));
      const wins = rankKeys(ls.map((l) => teamKey(l.champion)));
      out.push(`| ${h.label} | ${ls.length} | ${ls.filter((l) => statusOf(l, RULES) === 'peaked').length} | ${ls.reduce((a, l) => a + l.tries, 0)} | ${ls.length ? Math.max(...ls.map((l) => lineScore(l))).toFixed(3) : '-'} | ${wins[0] ? `${pct(winRate(tallyOf(wins[0])))} (${tallyOf(wins[0]).runs} battles, ${cardsOf(parseKey(wins[0]))} cards)` : 'not verified'} |`);
    }
  }
  out.push('', '## Bar: your presets as saved (faulty ones fixed, see the input notes)', '', '| Preset | Win | Advantage draw | Disadvantage draw | Loss | Battles | Cards | Strategem charge (points) | Win after charge |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const k of rankKeys(barKeys)) out.push(`| ${nameOfBar(k)} | ${rates(tallyOf(k))} | ${chargeText(k)} | ${pct(winRate(chargedOf(k)))} |`);
  if (notes.length + hypNotes.length) out.push('', 'Input notes:', ...[...new Set([...notes, ...hypNotes])].map((n) => `- ${n}`));

  // ─── Learnings ───
  const learn: string[] = ['# Learnings · eval-meta', '', 'Generated from `evolve.jsonl` by `scripts/eval_evolve.mts`. Presets are not part of it.', ''];
  learn.push('## Runs', '', 'Scores and wins are after the charge for Tung hoành cards. Rows with "none" come from before the charge and are not comparable with later ones. "After strategems" charges the valuable strategems as well (score / best win / bar); their prices are learned again each run, so small moves in those three mean little.', '', '| When (UTC) | Battles | New lines | Tries | Improvements | Mean score of the 10 best lines | Best verified win | Bar | Charge per card | Dearest strategem | After strategems | Engine |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of runs.slice(-12)) learn.push(`| ${new Date(r.ts).toISOString().slice(0, 16)} | ${r.battles} | ${r.founded} | ${r.tries} | ${r.improved} | ${r.topPeaks?.toFixed(3) ?? '-'} | ${r.best == null ? '-' : pct(r.best)} | ${r.bar == null ? '-' : pct(r.bar)} | ${r.cardPrice == null ? 'none' : pct(r.cardPrice)} | ${r.skillPrice == null ? 'none' : pct(r.skillPrice)} | ${r.skillPrice == null ? '-' : `${r.topValue?.toFixed(3) ?? '-'} / ${r.bestValue == null ? '-' : pct(r.bestValue)} / ${r.barValue == null ? '-' : pct(r.barValue)}`} | ${r.e.slice(0, 6)} |`);
  if (moved.length > 0) {
    const biggest = [...moved].sort((a, b) => Math.abs(b.now - b.was) - Math.abs(a.now - a.was)).slice(0, 12);
    learn.push('', '## Biggest score changes from the last engine change', '', `${moved.length} lines measured again on engine ${stamp.e.slice(0, 6)}.`, '', ...changeHead, ...biggest.map(changeRow));
  }
  for (const size of [1, 2] as const) {
    const js = judge(all, size, RULES);
    const count = (v: string): number => js.filter((j) => j.verdict === v).length;
    learn.push('', `## ${size === 1 ? 'Heroes' : 'Hero pairs'}`, '', `${js.length} tried: ${count('strong')} strong, ${count('average')} average, ${count('ineffective')} ineffective, ${count('undecided')} undecided.`, '');
    for (const [title, v, dir] of [['Strong', 'strong', -1], ['Ineffective (potential reached and still low)', 'ineffective', 1]] as const) {
      const xs = js.filter((j) => j.verdict === v).sort((a, b) => dir * (a.best - b.best)).slice(0, 12);
      learn.push(`### ${title}`, '', ...(xs.length ? ['| Heroes | Lines | Peaked | Best score |', '| --- | --- | --- | --- |', ...xs.map((j) => `| ${comboText(j.key)} | ${j.lines} | ${j.peaked} | ${j.best.toFixed(3)} |`)] : ['None yet.']), '');
    }
  }
  const effects = credit.entries().filter((e) => e.n >= 8 && e.feature.split(':').length === 2).sort((a, b) => b.mean - a.mean);
  const optionName = (f: string): string => (f.startsWith('skill:') ? displaySkillName(f.slice(6)) : f.startsWith('feature:') ? `Trần Thọ: ${featureName(f.slice(8))}` : weaponName(f.slice(7)));
  const effectTable = (xs: typeof effects): string[] => ['| Option | Times put in | Mean change in score |', '| --- | --- | --- |', ...xs.map((e) => `| ${optionName(e.feature)} | ${e.n} | ${(e.mean * 100).toFixed(1)} pts |`)];
  learn.push('## What putting an option into a champion did', '', 'Champions are already tuned, so most changes score below zero. Compare options with each other, not with zero.', '', '### Best', '', ...effectTable(effects.slice(0, 15)), '', '### Worst', '', ...effectTable(effects.slice(-10)));

  const pairs = pairValues(swaps, values).slice(0, PAIRS_OUT);
  learn.push('', '## Strategem pairs being learned', '', 'Extra loss when the first strategem is swapped out while its partner is in the team. Nothing is charged for a pair: many pairs are compared on few trios, so some of these are chance.', '');
  learn.push(...(pairs.length ? ['| Strategem | Partner | Loss with the partner (trios) | Loss without the partner (trios) |', '| --- | --- | --- | --- |', ...pairs.map((p) => `| ${displaySkillName(p.id)} | ${displaySkillName(p.partner)} | ${points(p.loss)} (${p.trios}) | ${points(p.lossWithout)} (${p.triosWithout}) |`)] : ['Not enough evidence yet.']));

  fs.writeFileSync(REPORT, out.join('\n'), 'utf8');
  fs.writeFileSync(LEARNINGS, learn.join('\n'), 'utf8');
  console.log(out.join('\n'));
}

main().then(() => process.exit(0), (e) => {
  console.error(e);
  process.exit(1);
});
