/**
 * Team search for one account (execution engine of the skill eval-meta).
 *
 * The search starts from anywhere, tries to beat its own best build, records every try, and only judges
 * a combination once it has stopped improving. See scripts/eval_lines.mts for the rules.
 *
 *   1. Bar      The operator's presets are measured once at full depth. They are only a yardstick: no line is founded
 *               from them, no credit is learned from them, and neither they nor copies of known teams are ever results.
 *   2. Develop  Found lines (fresh, hypothesis, or bred from a champion by swapping one hero) and improve
 *               them. A challenger plays the quick seeds; a promising one must also win on other seeds.
 *   3. Sharing  The operator fields at least five teams, which cannot share a hero or strategem (weapons may overlap) and
 *               have two Tung hoành cards in all. Part of the tries develops builds that leave room for other teams.
 *               Every discovery is reported with what it leaves for four others. See scripts/eval_squad.mts.
 *   4. Verify   The sharing builds and the champions get battles on seeds the search never used. Only these numbers are reported.
 *               The leading findings get more, so that one lucky tranche does not decide the order.
 *
 * What each strategem is worth is learned from the ledger and shown. It is not charged: the sharing plan covers it.
 *
 * Usage:
 *   npx tsx scripts/eval_evolve.mts --account <account.json> [--presets <presets.json>]
 *       [--hypotheses <file>] [--budget 240] [--workers 6] [--patience 60] [--cap 4000] [--cost 10] [--hyp-tries 20] [--ledger <dir>] [--bar-only] [--learn-only]
 *
 * Ledger: evolve.jsonl (every try, champion and verification). Lines, tries and learnings carry over to a new engine
 * version. Its scores do not: the top lines are measured again at the start of the run and the change is recorded
 * ('rescore'), any other line when it is worked on next. Records from another opponent set or schema are ignored.
 * --recheck measures every champion again, saves the results that differ and stops.
 * --learn-only plays no battles and changes no record: it learns the strategem worth again, checks the hypotheses and
 * writes values.md.
 * --restate [n] replays the verification battles of the last n builds (default all) from before draws were judged by the
 * state they leave, checks that each one still ends as recorded, adds the new information to the ledger and stops.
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
import { hotVersion, loadHotPresets } from '../web/hotPresets';
import { displayHeroName, displaySkillName } from '../web/displayNames';
import { TROOP_VI, traitVi } from '../src/localization/troops';
import { featureLoadout, featureText, loadOpponents, matchedLevel, REDNESS, type Job, type JobResult } from './eval_worker.mts';
import {
  NEARLY_DEAD, ALLIANCE, CARD_LIMIT, CARD_PRICE, STAGES, STATS, Credit, adapt, addTally, advancing, breed, buildSlot, cardsOf, challenger, charged, compareRank, cardVariants, discountVariants, emptyTally, fitCost, grade, heroWeight, judge, lineIdOf, lineScore, parseKey, isCopyOf, standing, remeasure, keepBuilds, weaponProblem, RESCORE_NOISE, VALUE_MIN,
  isClearlyWorth, isKnownValue, loadoutKeys, popularityOf, learnSwaps, pairValues, startTeam, skillValues,
  knowsDraws, resultRate, resultSE, owedLine, pickLine, recordTry, score, stageOf, statusOf, teamCost, teamKey, teamProblem, trioProblem, versusBar, winRate,
  type SwapRecord, type StartSlot, type Catalog, type Free, type Judgement, type Line, type LineOrigin, type LineRules, type Slot, type Tally, type Team,
} from './eval_lines.mts';
import { SQUAD_SIZE, fitsIn, leftFor, planAround, planSquad, resourcesOf, type SquadBuild } from './eval_squad.mts';
import { popularReport, type PopularTeam } from './eval_popular.mts';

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
/** Tries every open hypothesis line gets in each run, however low it scores. New ones get their guaranteed tries instead. */
const HYP_TRIES = Number(arg('hyp-tries', '20'));
/** Lines owed to a hypothesis that leaves a hero open */
const HYP_LINES = 3;
/** Replacements drawn for a champion that no longer fits the rules */
const REFITS = 6;
const DIR = path.resolve(root, arg('ledger', '.eval-ledger'));
const LEDGER = path.join(DIR, 'evolve.jsonl');
const REPORT = path.join(DIR, 'last-report.md');
const LEARNINGS = path.join(DIR, 'learnings.md');
const VALUES = path.join(DIR, 'values.md');
const SCHEMA = 1;
const TEAMS_OUT = 10;
/** Valuable strategems listed as not used by the set */
const UNUSED_OUT = 12;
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
/** The set founds new trios only while fewer lines than this are waiting for their guaranteed tries */
const INCUBATORS_SET = 20;
/** Verification is cheap for teams far below the bar (one tranche), so most time goes to development */
const VERIFY_SHARE = 0.18;
/** Share of tries that go to builds that can be fielded together; the rest develops strong teams on their own */
const SQUAD_SHARE = 0.35;
/**
 * Share of line tries, and of bred lines, that only look at Mưu teams and compare them with each other. Without it the
 * strongest Công lines take nearly all of them: by 2027-01-02 Công had 3.6 times the tries of Mưu, and the best Mưu team
 * found was 13 points behind the best Mưu preset.
 */
const MUU_SHARE = 0.4;
/** Best Mưu champions that are always verified: the verification list goes by score and was filled by Công lines, so the best Mưu line had no win rate */
const MUU_VERIFIED = 3;
/** Result against a single Team meta team from which it counts as beaten */
const BEATEN = 0.5;
const HARDEST_OUT = 3;
const RESULT_NOTE = `The result counts a win as 100%, a loss as 0% and a draw as 10–90% by the state it leaves: 90% when only the enemy has a dead general, 10% when only we have, 50% when both are equally hurt. A general with ${NEARLY_DEAD * 100}% of its troops or less counts as nearly dead.`;
/** Seconds between two plans of the set while the search runs */
const REPLAN_S = 15;
/** Chance that a try for the set goes to its weakest team, and to the next weakest; otherwise any team */
const SEAT_SHARES = [0.5, 0.3];
/** What a try for a place in the set does: improve its team, improve another team that fits, adapt a strong line to what is free. The rest founds a new trio */
const SEAT_MOVES = { incumbent: 0.3, rival: 0.35, adapt: 0.25 };
/** Other fitting trios that are improved */
const RIVALS = 6;
/** Strong lines that are adapted to what is free */
const ADAPT_FROM = 40;
/** Assumed gap between the confirmation and the verified result until enough builds have both */
const OPTIMISM = 0.06;
const OPTIMISM_MIN_BUILDS = 20;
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
  /** `wins` per opponent; missing in records from before 2027-01-02 */
  | { k: 'verify'; key: string; tranche: number; tally: Tally; wins?: number[]; /** Result points per opponent; missing in records from before draws were judged */ results?: number[] }
  /** A build tried for a place in the set, changed from `from`. It never counts as a try of its line */
  | { k: 'seat'; line: string; key: string; from?: string; features: string[]; delta: number; quick: Tally; confirm?: Tally }
  | { k: 'run'; ts: number; battles: number; seconds: number; tries: number; improved: number; founded: number; best: number | null; bar: number | null; topPeaks: number | null; cardPrice?: number;
    /** Only in runs of 2027-01-01, when strategems were charged and limited per team */
    valuableLimit?: number; valueMethod?: number;
    /** Keys of the set of teams, its mean verified win rate (an empty place counts as 0) and that of its weakest team */
    squad?: string[]; squadMean?: number; squadWorst?: number;
    /** Teams found that hold their own against Team meta. Runs without it could put presets in the set */
    holding?: number;
    /** 2: a draw counts by the state it leaves, so best, bar and the set are results. Otherwise they are win rates */
    scoring?: number };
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

interface Played { tally: Tally; /** Wins against each opponent */ wins: number[]; /** Result points against each opponent */ results: number[] }

class Pool {
  battles = 0;
  private next = 0;
  private readonly waiting = new Map<number, { resolve: (r: Played) => void; reject: (e: Error) => void }>();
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
        job.resolve({ tally: m.tally, wins: m.perOpponent ?? [], results: m.results ?? [] });
      });
    });
  }
  /**
   * Plays the build exactly as its key records it. The order of a hero's two strategems matters in battle and the key
   * sorts them, so playing any other order would give a score that belongs to a build nobody can look up.
   */
  async play(build: Team, runs: number, seed: number): Promise<Tally> {
    return (await this.playEach(build, runs, seed)).tally;
  }
  playEach(build: Team, runs: number, seed: number): Promise<Played> {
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
interface Hypothesis { id: string; label: string; heroes: string[]; skills: string[]; /** Starting build, in the order Đại doanh, Trung quân, Tiên phong */ build?: StartSlot[] }

const readJson = (f: string): unknown => JSON.parse(fs.readFileSync(f, 'utf8'));

function readPresets(file: string): RawPreset[] {
  if (!file) return [];
  const raw = readJson(file);
  return (Array.isArray(raw) ? raw : ((raw as { list?: RawPreset[] }).list ?? [])) as RawPreset[];
}

/** Weapon affixes the operator showed outside the presets file, kept in `weapons.json` in the ledger folder */
function readExtraWeapons(): string[] {
  const file = path.join(DIR, 'weapons.json');
  return fs.existsSync(file) ? (readJson(file) as string[]) : [];
}

const weaponOf = (t: RawSlot['treasure']): string => (t?.treasureId == null ? '-' : t.affix ? `${t.treasureId}~${t.affix.name}~${t.affix.value}` : String(t.treasureId));

/**
 * Weapons the account can use. The account export lists ids only, so affixes are read from the presets:
 * that is a record of which physical weapons exist, not of which team they belong to.
 * `extra`: owned weapons with an affix that no preset records, as `id~affix~value`.
 */
function weaponOptions(ids: number[], presets: RawPreset[], extra: string[]): string[] {
  const seen = new Set([...presets.flatMap((p) => p.slots ?? []).map((s) => weaponOf(s.treasure)), ...extra].filter((w) => w.includes('~')));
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

/** The starting build of a hypothesis as a team, or what is wrong with it. Parts that are left out stay empty. */
function startingBuild(build: StartSlot[], cat: Catalog): Team | string {
  const unowned = build.flatMap((s) => (s.weapon && s.weapon !== '-' && !cat.weapons.includes(s.weapon) ? [s.weapon] : []));
  if (unowned.length > 0) return `weapon not owned: ${unowned.map(weaponName).join(', ')}`;
  const wrongTroop = build.find((s) => s.troop && (!cat.troopsOf(s.heroId).includes(s.troop) || (s.traits ?? []).some((t) => !cat.traitsOf(s.troop!).includes(t))));
  if (wrongTroop) return `${heroName(wrongTroop.heroId)} cannot use that troop or trait`;
  const team = build.map((s): Slot => ({ heroId: s.heroId, skillIds: s.skillIds, weapon: s.weapon ?? '-', troop: s.troop ?? '', traits: s.traits ?? [], free: fitFree(s.free, cat.budgetOf(s.heroId)), feature: s.feature ?? '' }));
  return teamProblem(team, cat) ?? team;
}

function readHypotheses(file: string, cat: Catalog): { hyps: Hypothesis[]; notes: string[] } {
  const hyps: Hypothesis[] = [];
  const notes: string[] = [];
  for (const h of (file ? readJson(file) : []) as Hypothesis[]) {
    const heroes = h.heroes ?? [];
    const skills = h.skills ?? [];
    const missing = [...heroes.filter((x) => !cat.heroes.includes(x)), ...skills.filter((x) => !cat.skills.includes(x))];
    const build = h.build?.map((s) => (s.free ? { ...s, free: fitFree(s.free, cat.budgetOf(s.heroId)) } : s));
    const planned = build && startingBuild(build, cat);
    const problem = typeof planned === 'string' ? planned : heroes.length < 1 || heroes.length > 3 ? 'needs 1–3 heroes' : skills.length > 2 ? 'at most 2 strategems' : missing.length ? `not owned: ${missing.join(', ')}` : trioProblem(heroes, cat);
    if (problem) notes.push(`${h.label ?? h.id}: skipped (${problem})`);
    else hyps.push({ id: h.id, label: h.label ?? h.id, heroes, skills, build });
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
/** Kind of damage a hero's main strategem deals, by the number of damage parts in it */
function mainDamage(heroId: string): 'Công' | 'Mưu' | null {
  const text = JSON.stringify(SKILL_REGISTRY[HERO_RECORDS[heroId]?.mainSkillId ?? ''] ?? {});
  const parts = (re: RegExp): number => text.match(re)?.length ?? 0;
  const cong = parts(/"kind":"(positional_)?physical_damage"|"type":"unrest"/g);
  const muu = parts(/"kind":"strategy_damage"|"type":"(panic|burning|sorcery|curse|ignite)"|"strategyAdjacentBonus"/g);
  return cong + muu === 0 ? null : cong >= muu ? 'Công' : 'Mưu';
}
/** A team whose damage dealers are mostly Mưu, judged by their main strategems */
function isMuuLine(lineId: string): boolean {
  const kinds = lineId.split('+').map(mainDamage);
  return kinds.filter((k) => k === 'Mưu').length > kinds.filter((k) => k === 'Công').length;
}
const comboText = (key: string): string => key.split('+').map(heroName).join(' + ');
const pct = (n: number): string => `${(n * 100).toFixed(1)}%`;
const resultText = (t: Tally): string => `${pct(resultRate(t))} ±${(2 * resultSE(t) * 100).toFixed(1)}`;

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
    weapons: weaponOptions([...owned], presets, readExtraWeapons()),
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
  const loadoutsIn = (ps: RawPreset[]): PopularTeam[] => ps.map((p) => (p.slots ?? []).flatMap((s) => (s.heroId ? [{ heroId: s.heroId, skillIds: [...(s.extraSkillIds ?? [])], free: s.freePoints ?? {} }] : []))).filter((t) => t.length === 3);
  const popular = [...loadoutsIn(loadHotPresets() as RawPreset[]), ...loadoutsIn(presets)];

  // Replay the ledger: lines, credit and battle counts continue where the last run stopped
  const stamp = { s: SCHEMA, e: engineFingerprint(), p: crypto.createHash('sha1').update(hotVersion() + JSON.stringify(opps)).digest('hex').slice(0, 12) };
  const lines = new Map<string, Line>();
  const credit = new Credit(loadoutKeys(popular.flat()));
  /** Builds already played, per line: the search does not repeat them */
  const tried = new Map<string, Set<string>>();
  const isTried = (key: string): boolean => tried.get(lineIdOf(parseKey(key)))?.has(key) ?? false;
  const markTried = (line: string, key: string): void => void (tried.get(line) ?? tried.set(line, new Set()).get(line)!).add(key);
  /** Every build the search ever played: a verified build outside it is only a preset */
  const searched = new Set<string>();
  const spent = new Map<string, number>();
  const verified = new Map<string, { tally: Tally; tranches: number }>();
  /** Verified result points against each opponent, with the battles played against each */
  const matchups = new Map<string, { results: number[]; runs: number }>();
  /** Latest verification on an older engine, for comparison only */
  const verifiedBefore = new Map<string, { engine: string; tally: Tally }>();
  const runs: Array<Extract<Rec, { k: 'run' }> & { e: string }> = [];
  const rescores: Array<Extract<Rec, { k: 'rescore' }> & { e: string }> = [];
  /** Engine that measured each line's champion */
  const measuredOn = new Map<string, string>();
  /** Lines an older engine started a second time: their builds count, the first line stays */
  const restarted = new Set<string>();
  const seenTranche = new Set<string>();
  /** Tranches whose wins per opponent are known */
  const seenWins = new Set<string>();
  const reopened = new Set<string>();
  interface Measured { key: string; quick: Tally; confirm: Tally; score: number }
  /** Every legal build confirmed on this engine: what the set of teams is chosen from */
  const measured = new Map<string, Measured>();
  /** The best of them for each line */
  const bestNow = new Map<string, Measured>();
  function rememberNow(line: string, key: string, quick: Tally, confirm: Tally): void {
    const team = parseKey(key);
    if (teamProblem(team, cat) !== null) return;
    const m = { key, quick, confirm, score: score(confirm, team) };
    measured.set(key, m);
    if (m.score > (bestNow.get(line)?.score ?? -Infinity)) bestNow.set(line, m);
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
      if (why === 'skills') return; // strategems are no longer charged
      const concerned = (l: Line): boolean => why !== 'cards' || cardsOf(l.champion) > 0;
      for (const l of lines.values()) if (concerned(l)) l.sinceImproved = 0;
      return;
    }
    if (r.k === 'verify') {
      if (!current) {
        const b = verifiedBefore.get(r.key);
        return void verifiedBefore.set(r.key, { engine, tally: b?.engine === engine ? addTally(b.tally, r.tally) : r.tally });
      }
      if (r.results?.length && !seenWins.has(`${r.key}#${r.tranche}`)) {
        seenWins.add(`${r.key}#${r.tranche}`);
        const m = matchups.get(r.key);
        matchups.set(r.key, { results: r.results.map((w, i) => w + (m?.results[i] ?? 0)), runs: (m?.runs ?? 0) + r.tally.runs / r.results.length });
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
    if (r.k === 'seat') return credit.add(r.features, r.delta - (r.from ? CARD_PRICE * (cardsOf(parseKey(key)) - cardsOf(parseKey(r.from))) : 0));
    if (r.k === 'found') {
      if (line) return void restarted.add(r.line);
      lines.set(r.line, { id: r.line, origin: r.origin, from: r.from, champion: parseKey(key), quick: r.quick, confirm: r.confirm, startGrade: score(r.confirm, parseKey(key)), tries: 0, sinceImproved: 0, improvements: 0 });
      return void measuredOn.set(r.line, engine);
    }
    if (r.k !== 'try') return;
    const ours = line && !restarted.has(r.line) ? line : undefined;
    credit.add(r.features, r.delta - (ours ? CARD_PRICE * (cardsOf(parseKey(key)) - cardsOf(ours.champion)) : 0));
    if (!ours) return;
    const won = r.won && r.confirm ? { team: parseKey(key), quick: r.quick, confirm: r.confirm } : undefined;
    recordTry(ours, won);
    if (won) measuredOn.set(r.line, engine);
  }
  const asPoints = (x: number): string => (x * 100).toFixed(1);
  function valueTable(): string[] {
    const clear = values.filter(isClearlyWorth);
    return ['## Strategem worth', '', `Learned from ${swaps.length.toLocaleString('en-US')} tries that replaced one strategem in a decent build and changed nothing else. Worth is the score a strategem adds compared with an ordinary one, from the tries that took it out and the tries that put it in. Popular strategems start slightly ahead. ${values.filter(isKnownValue).length} strategems have enough evidence (${VALUE_MIN.trios} trios and ${VALUE_MIN.tries} tries); listed are the ${clear.length} that are clearly above ordinary (more than two standard errors). Nothing is charged for them.`, '',
      '| Strategem | Trios | Tries | Worth (points) |', '| --- | --- | --- | --- |',
      ...clear.map((v) => `| ${displaySkillName(v.id)} | ${v.trios} | ${v.tries} | ${asPoints(v.worth)} ±${asPoints(2 * v.se)} |`)];
  }
  /** Everything that can be learned without a battle */
  function learnOnly(): void {
    const view = {
      heroName, skillName: (id: string) => displaySkillName(id), owned: (id: string) => cat.skills.includes(id), valueOf: (id: string) => values.find((v) => v.id === id), isValuable: (id: string) => values.some((v) => v.id === id && isClearlyWorth(v)),
      mainDamage,
    };
    const out = ['# Strategem values · eval-meta', '', `Generated by \`eval_evolve.mts --learn-only\` from ${rows.length.toLocaleString('en-US')} earlier records. No battles were played.`, '', ...valueTable(), '',
      ...popularReport(popular, view), '', '## Hypotheses', '',
      ...hyps.map((h) => `- ${h.label}${h.build ? `\n  - Start: ${teamText(startingBuild(h.build, cat) as Team)}\n  - Cost ${teamCost(startingBuild(h.build, cat) as Team, cat)}${lines.has([...h.heroes].sort().join('+')) ? '. This trio already has a line: the build is measured for the set' : ''}` : ''}`),
      ...hypNotes.map((n) => `- ${n}`)];
    fs.writeFileSync(VALUES, out.join('\n'), 'utf8');
    console.log(out.join('\n'));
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
  const swaps = learnSwaps(rows as SwapRecord[]);
  const values = skillValues(swaps, popularityOf(popular.flat()));
  const { hyps, notes: hypNotes } = readHypotheses(arg('hypotheses', ''), cat);
  for (const r of rows) apply(r, r.e);
  const engineChanged = rows.length > 0 && !rows.some((r) => r.e === stamp.e);
  fs.mkdirSync(DIR, { recursive: true });
  const save = (r: Rec): void => {
    fs.appendFileSync(LEDGER, `${JSON.stringify({ ...stamp, ...r })}\n`, 'utf8');
    apply(r);
  };
  if (process.argv.includes('--learn-only')) return learnOnly();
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
      const { tally, wins, results } = await pool.playEach(parseKey(key), TRANCHE, VERIFY_SEED + tranche * 1000);
      save({ k: 'verify', key, tranche, tally, wins, results });
    }));
  }

  if (process.argv.includes('--restate')) {
    const todo = rows.filter((r): r is Extract<Rec, { k: 'verify' }> & Stamped => r.k === 'verify' && r.e === stamp.e && !knowsDraws(r.tally));
    const keys = [...new Set(todo.map((r) => r.key))].slice(-Number(arg('restate', 'Infinity')));
    const filled = new Map<string, Played>();
    let different = 0;
    /** A record can hold several tranches in one row, numbered by the last of them */
    const replay = async (r: { key: string; tranche: number; tally: Tally }): Promise<Played> => {
      const parts = r.tally.runs / (TRANCHE * opps.length);
      const played = await Promise.all(Array.from({ length: parts }, (_, i) => pool.playEach(parseKey(r.key), TRANCHE, VERIFY_SEED + (r.tranche - i) * 1000)));
      const sum = (a: number[], b: number[]): number[] => a.map((x, i) => x + b[i]);
      return played.reduce((a, b) => ({ tally: addTally(a.tally, b.tally), wins: sum(a.wins, b.wins), results: sum(a.results, b.results) }));
    };
    await Promise.all(todo.filter((r) => keys.includes(r.key)).map(async (r) => {
      const now = await replay(r);
      if ((['runs', 'victory', 'edgeDraw', 'deficitDraw', 'defeat'] as const).some((k) => now.tally[k] !== r.tally[k])) {
        different += 1;
        console.error(`Differs: ${r.key} tranche ${r.tranche}\n  recorded ${JSON.stringify(r.tally)}\n  replayed ${JSON.stringify(now.tally)}`);
      }
      filled.set(`${r.key}#${r.tranche}`, now);
    }));
    await pool.close();
    if (different > 0) throw new Error(`${different} of ${filled.size} results differ from the record; the ledger was not changed`);
    const text = fs.readFileSync(LEDGER, 'utf8').split('\n').map((row) => {
      if (!row.includes('"k":"verify"') || !row.includes(stamp.e)) return row;
      const r = JSON.parse(row) as Extract<Stamped, { k: 'verify' }>;
      const now = filled.get(`${r.key}#${r.tranche}`);
      return now && !knowsDraws(r.tally) ? JSON.stringify({ ...r, ...now }) : row;
    }).join('\n');
    fs.writeFileSync(`${LEDGER}.tmp`, text, 'utf8');
    fs.renameSync(`${LEDGER}.tmp`, LEDGER);
    console.log(`${keys.length} builds restated, ${filled.size} results, all as recorded. ${pool.battles} battles in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return;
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

  const outdated = (l: Line): boolean => measuredOn.get(l.id) !== stamp.e || !knowsDraws(l.confirm) || !knowsDraws(l.quick) || teamProblem(l.champion, cat) !== null;
  const byScore = (): Line[] => [...lines.values()].sort((a, b) => lineScore(b) - lineScore(a));
  /** Legal versions of a champion that broke a rule. Replacements are drawn at random, so one draw could throw away a good line. */
  function refits(team: Team): Team[] {
    const drawn = Array.from({ length: REFITS }, () => adapt(rng, team, cat, credit)).filter((t): t is Team => t !== null);
    return [...new Map(drawn.map((t) => [teamKey(t), t])).values()];
  }
  const rescoring = new Map<string, Promise<void>>();
  /** Measure a line on this engine: its champion, and its former best builds when the champion got worse */
  function rescore(l: Line): Promise<void> {
    const running = rescoring.get(l.id);
    if (running) return running;
    const job = (async () => {
      const from = teamKey(l.champion);
      const was = lineScore(l);
      const old = verifiedBefore.get(from)?.tally;
      const measure = async (team: Team) => {
        const [quick, confirm] = await Promise.all([pool.play(team, QUICK, QUICK_SEED), pool.play(team, CONFIRM, CONFIRM_SEED)]);
        return { key: teamKey(team), quick, confirm, score: score(confirm, team) };
      };
      const results = await Promise.all(refits(l.champion).map(measure));
      if (results.every((r) => r.score < was - RESCORE_NOISE)) {
        const others = (builds.get(l.id) ?? []).map((b) => b.key).filter((k) => k !== from && !results.some((r) => r.key === k) && teamProblem(parseKey(k), cat) === null);
        results.push(...(await Promise.all(others.map((k) => measure(parseKey(k))))));
      }
      const known = bestNow.get(l.id);
      if (known && knowsDraws(known.confirm) && knowsDraws(known.quick) && results.every((r) => r.score < known.score)) results.push(known);
      if (results.length === 0) return save({ k: 'repair', line: l.id });
      const top = results.reduce((a, b) => (b.score > a.score ? b : a));
      // Same engine: a rule moved the line, not the engine
      if (measuredOn.get(l.id) === stamp.e) return save({ k: 'repair', line: l.id, key: top.key, quick: top.quick, confirm: top.confirm, ...(top === known ? { reused: true } : {}) });
      save({ k: 'rescore', line: l.id, from, was, win: old ? winRate(old) : null, key: top.key, quick: top.quick, confirm: top.confirm });
    })().finally(() => rescoring.delete(l.id));
    rescoring.set(l.id, job);
    return job;
  }
  /** Lines that moved to a better build they had already measured, found while trying it for the set */
  for (const l of byScore()) {
    const b = bestNow.get(l.id);
    if (outdated(l) || !b || !knowsDraws(b.confirm) || !knowsDraws(b.quick) || b.score < lineScore(l) + RESCORE_NOISE) continue;
    save({ k: 'repair', line: l.id, key: b.key, quick: b.quick, confirm: b.confirm, reused: true });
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
    for (const i of p.missing) {
      const versions = cat.weapons.map((weapon) => team.map((s, j) => (j === i ? { ...s, weapon } : s))).filter((t) => weaponProblem(t[i], cat) === null);
      if (versions.length > 0) team = await bestVersion(versions);
    }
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
  /** Result with the cards charged: decides every order and the comparison with the bar */
  const chargedOf = (key: string): Tally => charged(tallyOf(key), parseKey(key));
  const rankKeys = (ks: string[]): string[] => ks.filter((k) => tallyOf(k).runs > 0).sort((a, b) => compareRank(chargedOf(b), chargedOf(a)));
  const eligible = barKeys.filter((k) => bars.some((b) => !b.over && teamKey(b.team) === k));
  await Promise.all(rankKeys(eligible).slice(0, 3).map((k) => verify(k, 99)));
  const barKey = rankKeys(eligible)[0];
  const bar = barKey ? chargedOf(barKey) : null;
  if (process.argv.includes('--bar-only')) {
    await pool.close();
    console.log(`${pool.battles} battles in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const k of rankKeys(barKeys)) console.log(`${bars.find((b) => teamKey(b.team) === k)?.name}: result ${resultText(tallyOf(k))}, win ${pct(winRate(tallyOf(k)))} (${tallyOf(k).runs}), ${pct(resultRate(chargedOf(k)))} after charge`);
    console.log(notes.join('\n'));
    return;
  }

  // 2. The set of teams
  let squad: SquadBuild[] = [];
  /** What each place in the set can use, and the best build per trio that fits there */
  interface Seat { left: Catalog; now?: string; fits: Map<string, Measured> }
  let seats: Seat[] = [];
  let plannedAt = 0;
  let plannedFrom = -1;
  const ownCache = new Map<string, boolean>();
  /** Worked out by the search: not a preset and not a copy of a preset or Team meta team */
  function isOwn(key: string): boolean {
    let own = ownCache.get(key);
    if (own === undefined) {
      const team = parseKey(key);
      own = !barKeys.includes(key) && !popular.some((known) => isCopyOf(team, known));
      ownCache.set(key, own);
    }
    return own;
  }
  /** How much the confirmation battles flatter a build: they are the ones it was selected on */
  function optimism(): number {
    const gaps = [...measured.values()].flatMap((m) => (verified.has(m.key) ? [resultRate(m.confirm) - resultRate(tallyOf(m.key))] : []));
    return gaps.length < OPTIMISM_MIN_BUILDS ? OPTIMISM : Math.max(0, gaps.reduce((a, b) => a + b, 0) / gaps.length);
  }
  /** The search's own builds to choose the set from. While searching, a promising build counts fully so that it gets verified; `final` only takes verified ones, less one standard error */
  function candidates(final: boolean): SquadBuild[] {
    const flattered = optimism();
    return [...measured.keys()].filter(isOwn).flatMap((key) => {
      const t = tallyOf(key);
      if (t.runs === 0 && final) return [];
      const value = t.runs > 0 ? resultRate(t) - (final ? resultSE(t) : 0) : resultRate(measured.get(key)!.confirm) - flattered;
      return value > 0 ? [{ key, team: parseKey(key), value }] : [];
    });
  }
  function enter(seat: Seat, m: Measured): void {
    const team = parseKey(m.key);
    const trio = lineIdOf(team);
    if (m.score > (seat.fits.get(trio)?.score ?? -Infinity) && fitsIn(team, seat.left)) seat.fits.set(trio, m);
  }
  function plan(final = false): void {
    squad = planSquad(candidates(final), SQUAD_SIZE, squad.map((b) => b.key));
    plannedAt = Date.now();
    plannedFrom = measured.size;
    seats = Array.from({ length: SQUAD_SIZE }, (_, i) => {
      const seat: Seat = { left: leftFor(squad.filter((_, j) => j !== i).map((b) => b.team), cat), now: squad[i]?.key, fits: new Map() };
      if (!final) for (const m of measured.values()) if (isOwn(m.key)) enter(seat, m);
      return seat;
    });
  }
  const tranchesOf = (k: string): number => verified.get(k)?.tranches ?? 0;
  /** Plan again when there is something new, and check the teams that got in without a verification */
  async function replan(): Promise<void> {
    plan();
    await Promise.all(squad.filter((b) => tranchesOf(b.key) === 0).map((b) => verify(b.key)));
  }
  const lastSquad = (runs.filter((r) => r.squad).at(-1)?.squad ?? []).filter(isOwn);
  // After an engine change the last set is measured first, so that the search continues from it
  await Promise.all(lastSquad.filter((k) => !measured.has(k) && teamProblem(parseKey(k), cat) === null && lines.has(lineIdOf(parseKey(k)))).map(async (key) => {
    const [quick, confirm] = await Promise.all([pool.play(parseKey(key), QUICK, QUICK_SEED), pool.play(parseKey(key), CONFIRM, CONFIRM_SEED)]);
    save({ k: 'seat', line: lineIdOf(parseKey(key)), key, features: [], delta: 0, quick, confirm });
  }));
  squad = lastSquad.map((key) => ({ key, team: parseKey(key), value: 0 }));
  await replan();

  // 3. Develop lines and places in the set
  let seatTries = 0;
  let seatConfirmed = 0;
  let founded = 0;
  let tries = 0;
  let improved = 0;
  let founding = 0;
  const hypIds = new Set(hyps.flatMap((h) => (h.heroes.length === 3 ? [h.id, [...h.heroes].sort().join('+')] : [h.id])));
  const given = new Map<string, number>();
  /** Tries by the stage the line was in: new lines, each stage, leaders */
  const byStage = STAGES.map(() => 0).concat(0);
  let muuTries = 0;
  const reserved = new Set<string>(lines.keys());
  const pending = new Set<string>();
  /** Lines founded this run per hypothesis, so that one that cannot be filled does not block the queue */
  const startedFor = new Map<string, number>();

  /**
   * Hypothesis that is still owed a new line. One that names all three heroes is a single line, whoever founded it;
   * any other is owed three, and after that competes like anything else.
   */
  function unstartedHypothesis(all: Line[]): Hypothesis | undefined {
    return hyps.find((h) => !pending.has(h.id) && (startedFor.get(h.id) ?? 0) < HYP_LINES
      && (h.heroes.length === 3 ? !reserved.has([...h.heroes].sort().join('+')) : all.filter((l) => l.from === h.id).length < HYP_LINES));
  }

  function pickHero(taken: string[], judged: Map<string, Judgement>, pairs: Map<string, Judgement>, average: number, from = cat): string | null {
    const options = from.heroes.filter((h) => !taken.includes(h) && trioProblem([...taken, h], cat) === null);
    const ws = options.map((h) => {
      const pairVerdicts = taken.map((t) => pairs.get([t, h].sort().join('+'))?.verdict);
      return heroWeight(judged.get(h), average) * (pairVerdicts.includes('ineffective') ? 0.1 : pairVerdicts.includes('strong') ? 1.5 : 1);
    });
    let r = rng() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < options.length; i += 1) if ((r -= ws[i]) <= 0) return options[i];
    return options.at(-1) ?? null;
  }

  /** All lines, or only the Mưu ones for their reserved share */
  function styleScope(all: Line[]): Line[] {
    const muu = rng() < MUU_SHARE ? all.filter((l) => isMuuLine(l.id)) : [];
    return muu.length > 0 ? muu : all;
  }

  /** Start a new line. With `left` it is a new trio for a place in the set and only uses what is free there. */
  async function found(left?: Catalog): Promise<void> {
    const source = left ?? cat;
    const all = [...lines.values()];
    const heroes = new Map(judge(all, 1, RULES).map((j) => [j.key, j]));
    const pairs = new Map(judge(all, 2, RULES).map((j) => [j.key, j]));
    const average = heroes.size ? [...heroes.values()].reduce((a, j) => a + j.best, 0) / heroes.size : 0;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const owed = left ? undefined : unstartedHypothesis(all);
      let team: Team | null = null;
      let origin: LineOrigin = 'fresh';
      let from: string | undefined;
      if (owed && attempt < 20) {
        origin = 'hypothesis';
        from = owed.id;
        if (owed.build) team = startTeam(rng, owed.build, cat, credit);
      } else if (!left && all.length >= 10 && rng() < 0.5) {
        const parents = styleScope(all).filter((l) => statusOf(l, RULES) !== 'incubating').sort((a, b) => lineScore(b) - lineScore(a)).slice(0, 12);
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
          const h = pickHero(ids, heroes, pairs, average, source);
          if (!h) break;
          ids.push(h);
        }
        if (ids.length < 3) continue;
        const used = new Set<string>(origin === 'hypothesis' ? owed!.skills : []);
        const forced = [...used];
        for (const f of forced) used.delete(f);
        team = ids.map((h, i) => buildSlot(rng, h, source, credit, used, i === 0 ? forced : []));
        for (let i = 2; i > 0; i -= 1) {
          const j = Math.floor(rng() * (i + 1));
          [team[i], team[j]] = [team[j], team[i]];
        }
        team = fitCost(team, source);
        if (!team) continue;
      }
      const line = lineIdOf(team);
      const key = teamKey(team);
      if (reserved.has(line) || teamProblem(team, source) !== null) continue;
      reserved.add(line);
      if (origin === 'hypothesis') {
        pending.add(from!);
        startedFor.set(from!, (startedFor.get(from!) ?? 0) + 1);
      }
      const [quick, confirm] = await Promise.all([pool.play(team, QUICK, QUICK_SEED), pool.play(team, CONFIRM, CONFIRM_SEED)]);
      if (origin === 'hypothesis') pending.delete(from!);
      save({ k: 'found', line, origin, from, key, quick, confirm });
      founded += 1;
      return;
    }
  }

  /** One try on a line. False when the line only had to be measured again first, which is not a try. */
  async function develop(line: Line): Promise<boolean> {
    if (outdated(line)) {
      await rescore(line);
      return false;
    }
    const c = challenger(rng, line.champion, cat, credit, (k) => isTried(k) || pending.has(k));
    if (!c) {
      // Nothing untried turned up near this champion: that is evidence of a peak as well
      recordTry(line);
      return true;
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
    return true;
  }

  /** One try for a place in the set, mostly the weakest one, with only what the other teams leave free */
  async function trySeat(): Promise<void> {
    const r = rng();
    // Strongest first, so the last places are the weakest; empty ones come after them
    const at = r < SEAT_SHARES[0] ? SQUAD_SIZE - 1 : r < SEAT_SHARES[0] + SEAT_SHARES[1] ? SQUAD_SIZE - 2 : Math.floor(rng() * SQUAD_SIZE);
    const seat = seats[at];
    const fits = [...seat.fits.values()].sort((a, b) => b.score - a.score);
    const own = seat.now ? measured.get(seat.now) : undefined;
    const move = rng();
    let parent: Measured | undefined;
    let team: Team | null = null;
    let features: string[] = [];
    const isNew = (k: string): boolean => !isTried(k) && !pending.has(k);
    if (move < SEAT_MOVES.incumbent + SEAT_MOVES.rival && fits.length > 0) {
      parent = move < SEAT_MOVES.incumbent && own ? own : fits[Math.floor(rng() * Math.min(RIVALS, fits.length))];
      const c = challenger(rng, parseKey(parent.key), seat.left, credit, (k) => !isNew(k));
      if (c) ({ team, features } = c);
    } else if (move < SEAT_MOVES.incumbent + SEAT_MOVES.rival + SEAT_MOVES.adapt) {
      const usable = byScore().filter((l) => l.champion.every((s) => seat.left.heroes.includes(s.heroId))).slice(0, ADAPT_FROM);
      const line = usable[Math.floor(rng() ** 1.5 * usable.length)];
      const adapted = line ? adapt(rng, line.champion, seat.left, credit) : null;
      if (adapted && isNew(teamKey(adapted))) team = adapted;
    }
    if (!team) {
      if ([...lines.values()].filter((l) => statusOf(l, RULES) === 'incubating').length + founding < INCUBATORS_SET) {
        founding += 1;
        await found(seat.left);
        founding -= 1;
        return;
      }
      parent = fits[Math.floor(rng() * Math.min(RIVALS, fits.length))];
      const c = parent && challenger(rng, parseKey(parent.key), seat.left, credit, (k) => !isNew(k));
      if (!c) return developLine();
      ({ team, features } = c);
    }
    const key = teamKey(team);
    pending.add(key);
    if (parent && !knowsDraws(parent.quick)) parent.quick = await pool.play(parseKey(parent.key), QUICK, QUICK_SEED);
    const quick = await pool.play(team, QUICK, QUICK_SEED);
    const promising = !parent || score(quick, team) >= score(parent.quick, parseKey(parent.key)) - QUICK_SLACK;
    const confirm = promising ? await pool.play(team, CONFIRM, CONFIRM_SEED) : undefined;
    pending.delete(key);
    save({ k: 'seat', line: lineIdOf(team), key, from: parent?.key, features, delta: parent ? Number((grade(quick) - grade(parent.quick)).toFixed(4)) : 0, quick, confirm });
    seatTries += 1;
    const m = measured.get(key);
    if (!m) return;
    seatConfirmed += 1;
    if (isOwn(key)) for (const s of seats) enter(s, m);
  }

  /** One try on a line, or a new line when too few are young */
  async function developLine(): Promise<void> {
    const all = [...lines.values()];
    const incubating = all.filter((l) => statusOf(l, RULES) === 'incubating').length;
    // A hypothesis starts at once, however many new lines are waiting
    const unstarted = unstartedHypothesis(all) !== undefined;
    const owed = unstarted ? null : owedLine(all, hypIds, given, HYP_TRIES, RULES);
    const line = owed ?? pickLine(rng, styleScope(all), RULES);
    if (!line || unstarted || (!owed && incubating + founding < INCUBATORS)) {
      founding += 1;
      await found();
      founding -= 1;
      return;
    }
    given.set(line.id, (given.get(line.id) ?? 0) + 1);
    const stage = stageOf(line) + 1;
    if (await develop(line)) {
      byStage[stage] += 1;
      if (isMuuLine(line.id)) muuTries += 1;
    } else given.set(line.id, (given.get(line.id) ?? 1) - 1);
  }

  async function developer(): Promise<void> {
    while (Date.now() < developUntil) {
      if (Date.now() - plannedAt > REPLAN_S * 1000 && measured.size > plannedFrom) await replan();
      await (rng() < SQUAD_SHARE ? trySeat() : developLine());
    }
  }
  /** A hypothesis build for a trio that already has a line is measured once. It may suit the set even when it is weaker than the line's champion */
  async function offerBuild(h: Hypothesis): Promise<void> {
    const line = [...h.heroes].sort().join('+');
    if (!h.build || !lines.has(line)) return;
    const team = startTeam(rng, h.build, cat, credit);
    const key = teamKey(team);
    if (isTried(key) || teamProblem(team, cat) !== null) return;
    const [quick, confirm] = await Promise.all([pool.play(team, QUICK, QUICK_SEED), pool.play(team, CONFIRM, CONFIRM_SEED)]);
    save({ k: 'seat', line, key, features: [], delta: 0, quick, confirm });
  }
  await Promise.all(hyps.map(offerBuild));
  plan();
  await Promise.all(Array.from({ length: WORKERS * 2 }, developer));

  // 4. Verify the set until its teams no longer change, then the champions
  const hasRoom = (k: string): boolean => (spent.get(k) ?? 0) + TRANCHE * opps.length <= CAP;
  while (Date.now() < deadline - 8000) {
    plan();
    const shallow = squad.map((b) => b.key).filter((k) => tranchesOf(k) < LEADER_TRANCHES && hasRoom(k));
    if (shallow.length === 0) break;
    await Promise.all(shallow.map((k) => verify(k, Math.min(2, LEADER_TRANCHES - tranchesOf(k)))));
  }
  const isMuuKey = (k: string): boolean => isMuuLine(lineIdOf(parseKey(k)));
  const champKeys = (): string[] => byScore().filter((l) => !outdated(l)).map((l) => teamKey(l.champion));
  const toVerify = new Set([...champKeys().slice(0, TEAMS_OUT * 2), ...champKeys().filter((k) => isMuuKey(k) && isOwn(k)).slice(0, MUU_VERIFIED)]);
  await Promise.all([...toVerify].filter((k) => !verified.has(k)).map((k) => verify(k)));
  // Best verified build per line, including former champions. Presets and copies of known teams are not findings.
  function findings(): string[] {
    const seenLines = new Set<string>();
    return rankKeys([...verified.keys()].filter((k) => searched.has(k) && isOwn(k) && lines.has(lineIdOf(parseKey(k))) && teamProblem(parseKey(k), cat) === null)).filter((k) => {
      const id = lineIdOf(parseKey(k));
      return seenLines.has(id) ? false : Boolean(seenLines.add(id));
    });
  }
  // Deepen the leaders. One that falls back is replaced by the next, until the first few all have full depth
  while (Date.now() < deadline - 2000) {
    const next = findings().slice(0, LEADERS).filter((k) => (verified.get(k)?.tranches ?? 0) < LEADER_TRANCHES && hasRoom(k));
    if (next.length === 0) break;
    await Promise.all(next.map((k) => verify(k, Math.min(2, LEADER_TRANCHES - (verified.get(k)?.tranches ?? 0)))));
  }
  // Results from before wins were kept per opponent say nothing about single matchups: play the first tranche again.
  // The same seeds give the same battles, so this adds no evidence and does not count towards the cap
  await Promise.all(findings().slice(0, TEAMS_OUT).filter((k) => !matchups.has(k)).map(async (key) => {
    const { tally, wins, results } = await pool.playEach(parseKey(key), TRANCHE, VERIFY_SEED);
    save({ k: 'verify', key, tranche: 0, tally, wins, results });
  }));
  // Beyond that, only a team that is not clearly below the bar earns more battles; the rest are better spent improving it
  const contender = (k: string): boolean => (bar === null || versusBar(chargedOf(k), bar) !== 'below') && hasRoom(k);
  while (Date.now() < deadline - 2000) {
    const next = rankKeys(champKeys()).filter(contender).slice(0, WORKERS);
    if (next.length === 0) break;
    await Promise.all(next.map((k) => verify(k)));
  }
  await pool.close();
  plan(true);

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
  const seconds = (Date.now() - t0) / 1000;
  const squadKeys = squad.map((b) => b.key);
  /** Mean result over every place in the set; an empty place wins nothing */
  const setMean = (ks: string[]): number => ks.reduce((a, k) => a + resultRate(tallyOf(k)), 0) / SQUAD_SIZE;
  const setWorst = (ks: string[]): number => (ks.length < SQUAD_SIZE ? 0 : Math.min(...ks.map((k) => resultRate(tallyOf(k)))));
  const holding = findings().filter((k) => standing(tallyOf(k)) === 'holds').length;
  save({ k: 'run', ts: Date.now(), battles: pool.battles, seconds, tries: tries + seatTries, improved, founded, best: best ? resultRate(best) : null, bar: bar ? resultRate(bar) : null, topPeaks: topMean(lineScore), cardPrice: CARD_PRICE, squad: squadKeys, squadMean: setMean(squadKeys), squadWorst: setWorst(squadKeys), holding, scoring: 2 });

  const nameOfBar = (k: string): string => bars.find((b) => teamKey(b.team) === k)?.name ?? '?';
  const rates = (t: Tally): string => {
    const draws = t.edgeDraw + t.deficitDraw;
    const parts = t.crippling === undefined ? ['?', '?', '?'] : [t.crippling, draws - t.crippling - t.crippled!, t.crippled!].map((n) => pct(n / t.runs));
    return `${resultText(t)} | ${pct(winRate(t))} | ${parts.join(' | ')} | ${pct(t.defeat / t.runs)} | ${t.runs}`;
  };
  const verdictText = (t: Tally, against = bar): string => (against ? { beats: '**beats the bar**', level: 'level with the bar', below: 'below the bar' }[versusBar(t, against)] : 'no bar');
  const points = (x: number): string => (x * 100).toFixed(1);
  const out: string[] = [];
  out.push('# Team search report · your account', '');
  out.push(`- Opponents: ${opps.length} Team meta teams, level ${level}. Our redness is fixed at ${REDNESS}. Engine \`${stamp.e}\`.`);
  out.push(`- Team cost limit: ${cat.costLimit}. Account: ${cat.heroes.length} heroes, ${cat.skills.length} strategems, ${owned.size} weapons.`);
  out.push(`- This run: ${pool.battles.toLocaleString('en-US')} battles in ${seconds.toFixed(0)} s. ${founded} new lines, ${tries} tries on lines with ${improved} improvements, ${seatTries} tries for builds that share strategems, ${seatConfirmed} of them good enough for a second look.`);
  const headline = (k: string): string => `result ${resultText(tallyOf(k))}, win ${pct(winRate(tallyOf(k)))} (${tallyOf(k).runs} battles, ${cardsOf(parseKey(k))} cards)`;
  const setText = (ks: string[]): string => `mean result ${pct(setMean(ks))}, weakest ${pct(setWorst(ks))}, ${ks.length} of ${SQUAD_SIZE} teams`;
  const lastRun = runs.slice(0, -1).filter((r) => r.scoring === 2).at(-1);
  out.push(`- **Teams worked out that hold their own against Team meta: ${holding}.** ${lastRun ? `Last run: ${lastRun.holding}.` : 'This is the first run that counts a draw by the state it leaves, so earlier counts are not comparable.'} Holding its own means a result clearly above 50%.`);
  out.push(`- Strongest of them: ${best ? `${comboText(lineIdOf(parseKey(top[0])))} at ${headline(top[0])}: ${verdictText(best)}` : 'none verified yet'}.`);
  const bestMuu = findings().find(isMuuKey);
  const muuBarKey = rankKeys(barKeys.filter((k) => verified.has(k) && isMuuKey(k)))[0];
  out.push(`- Best Mưu team worked out: ${bestMuu ? `${comboText(lineIdOf(parseKey(bestMuu)))} at ${headline(bestMuu)}: ${teamText(parseKey(bestMuu))}` : 'none verified yet'}. Best Mưu preset: ${muuBarKey ? `${nameOfBar(muuBarKey)} at ${headline(muuBarKey)}` : 'none'}.`);
  out.push(`- Yardstick, never a result: your strongest preset (the bar), ${bar ? `${nameOfBar(barKey)} at ${headline(barKey)}` : 'none (no usable presets)'}.`);
  out.push(`- Sharing check, five of these teams at once: ${setText(squadKeys)}.${lastRun ? ` Last run: mean result ${pct(lastRun.squadMean!)}, weakest ${pct(lastRun.squadWorst!)}.` : ''} An empty place counts as 0%.`);
  const nameOfTeam = (t: PopularTeam): string => t.map((s) => heroName(s.heroId)).join(' + ');
  const knownTrios = new Map(popular.map((t) => [t.map((s) => s.heroId).sort().join('+'), nameOfTeam(t)]));
  const STANDING = { holds: '**holds its own**', unclear: 'about even', 'falls short': 'not yet' };
  function matchupText(k: string): string {
    const m = matchups.get(k);
    if (!m) return '- | -';
    const each = m.results.map((w, i) => ({ rate: w / m.runs, label: opps[i].label })).sort((a, b) => a.rate - b.rate);
    return `${each.filter((x) => x.rate >= BEATEN).length} of ${each.length} | ${each.slice(0, HARDEST_OUT).map((x) => `${x.label} ${(x.rate * 100).toFixed(0)}%`).join('; ')} (${m.runs} battles each)`;
  }
  out.push('', `## Teams the search worked out (top ${top.length})`, '', `Each team on its own merits, one build per hero trio, verified on seeds the search never used. Presets and copies of known teams (same heroes and at least 4 of the 6 strategems) are left out. ± is two standard errors. A Team meta team counts as beaten from a result of ${BEATEN * 100}%.`, '', RESULT_NOTE, '');
  out.push('| # | Against Team meta | Result | Win | Draw, enemy crippled | Even draw | Draw, we are crippled | Loss | Battles | Meta teams beaten | Hardest opponents (result) | Cards | Against the bar | Line | Cost | Team (hero: strategems; weapon; troop [traits]; free points; Trần Thọ effect) |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  top.forEach((k, i) => {
    const l = lines.get(lineIdOf(parseKey(k)))!;
    out.push(`| ${i + 1} | ${STANDING[standing(tallyOf(k))]} | ${rates(tallyOf(k))} | ${matchupText(k)} | ${cardsOf(parseKey(k))} | ${verdictText(chargedOf(k))} | ${l.origin}, ${statusOf(l, RULES)}${knownTrios.has(l.id) ? ', known trio with its own strategems' : ''} | ${teamCost(parseKey(k), cat)} | ${teamText(parseKey(k))} |`);
  });
  const shareable = candidates(true);
  out.push('', '## What each team leaves for the others', '', 'You field at least five teams, and a strategem or hero can only be in one. For each team: its best build on its own, the build that serves all five best, and how the five do when this team is one of them. A high result with a low five-team mean is a team that starves the rest. Only verified builds are considered, so the five-team means still rise as more sharing builds are developed.', '', '| Team | Result on its own | Result with the sharing build | Strategems the sharing build frees | Takes instead | Mean result of five teams with it | Sharing build |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const k of top) {
    const trio = lineIdOf(parseKey(k));
    const around = planAround(trio, shareable).map((b) => b.key);
    const build = around.find((x) => lineIdOf(parseKey(x)) === trio);
    if (!build) continue;
    const [alone, shared] = [k, build].map((x) => parseKey(x).flatMap((s) => s.skillIds));
    const names = (ids: string[]): string => ids.map((id) => displaySkillName(id)).join(', ') || '-';
    out.push(`| ${comboText(trio)} | ${resultText(tallyOf(k))} | ${resultText(tallyOf(build))} (${tallyOf(build).runs}) | ${names(alone.filter((id) => !shared.includes(id)))} | ${names(shared.filter((id) => !alone.includes(id)))} | ${pct(setMean(around))} | ${build === k ? 'same build' : teamText(parseKey(build))} |`);
  }
  out.push('', '## Five of them at once', '', `One way to field five discoveries together: no hero or strategem twice and at most ${CARD_LIMIT} Tung hoành cards in all; weapons may overlap. It shows how far the strategems stretch. It is not the goal of the search.`, '', '| # | Result | Win | Draw, enemy crippled | Even draw | Draw, we are crippled | Loss | Battles | Cards | In the last plan | Cost | Team (hero: strategems; weapon; troop [traits]; free points; Trần Thọ effect) |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  const earlier = new Map(lastSquad.map((k) => [lineIdOf(parseKey(k)), k]));
  squadKeys.forEach((k, i) => {
    const trio = lineIdOf(parseKey(k));
    out.push(`| ${i + 1} | ${rates(tallyOf(k))} | ${cardsOf(parseKey(k))} | ${earlier.get(trio) === k ? 'same' : earlier.has(trio) ? 'same heroes, new build' : 'new'} | ${teamCost(parseKey(k), cat)} | ${teamText(parseKey(k))} |`);
  });
  const used = new Set(squad.flatMap((b) => resourcesOf(b.team)));
  const unused = values.filter((v) => cat.skills.includes(v.id) && isKnownValue(v) && v.worth > 0 && !used.has(`skill:${v.id}`)).slice(0, UNUSED_OUT);
  out.push('', `Most valuable strategems these five leave unused: ${unused.map((v) => displaySkillName(v.id)).join(', ') || 'none'}.`);
  out.push('', ...valueTable());
  const moved = rescores.filter((r) => r.e === stamp.e && lines.has(r.line)).map((r) => ({ ...r, now: score(r.confirm, parseKey(r.key)) })).sort((a, b) => b.was - a.was);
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
  if (waiting > 0) out.push(`${waiting} lines still carry a score from an older engine or from before draws were judged by the state they leave; each is measured again before its next try.`);
  out.push(`A line is peaked after ${RULES.patience} tries in a row without an improvement. Open lines have not reached their potential and are not judged.`, '');
  const stageNames = [`new (under ${STAGES[0]} tries)`, ...STAGES.slice(1).map((n, i) => `${STAGES[i]}–${n - 1} tries`), `leaders (${STAGES.at(-1)}+ tries)`];
  out.push(`At ${STAGES.slice(0, -1).join(' and ')} tries the better half of the lines goes on; the others wait and are not judged. ${advancing(all, RULES).length} lines are going on now. Tries this run: ${stageNames.map((n, i) => `${n} ${byStage[i]}`).join(', ')}. ${muuTries} of them went to Mưu teams.`, '');
  const row = (l: Line): string => `| ${comboText(l.id)} | ${l.origin} | ${statusOf(l, RULES)} | ${l.startGrade.toFixed(3)} → ${lineScore(l).toFixed(3)} | ${l.tries} | ${l.improvements} | ${l.sinceImproved} |`;
  const lineHead = ['| Heroes | Origin | Status | Score, start → now | Tries | Improvements | Tries since last improvement |', '| --- | --- | --- | --- | --- | --- | --- |'];
  out.push('### Most promising lines still improving', '', ...lineHead, ...byStatus('open').sort((a, b) => lineScore(b) - lineScore(a)).slice(0, 10).map(row), '');
  out.push('### Best peaked lines', '', ...lineHead, ...[...peaked].sort((a, b) => lineScore(b) - lineScore(a)).slice(0, 10).map(row), '');
  out.push('## Hypotheses', '');
  if (hyps.length === 0) out.push('None supplied.');
  else {
    out.push('| Hypothesis | Lines | Peaked | Tries | Best score | Best verified result |', '| --- | --- | --- | --- | --- | --- |');
    for (const h of hyps) {
      const ls = all.filter((l) => h.heroes.every((x) => l.id.split('+').includes(x)));
      const wins = rankKeys(ls.map((l) => teamKey(l.champion)));
      out.push(`| ${h.label} | ${ls.length} | ${ls.filter((l) => statusOf(l, RULES) === 'peaked').length} | ${ls.reduce((a, l) => a + l.tries, 0)} | ${ls.length ? Math.max(...ls.map((l) => lineScore(l))).toFixed(3) : '-'} | ${wins[0] ? headline(wins[0]) : 'not verified'} |`);
    }
  }
  out.push('', '## Bar: your presets as saved (faulty ones fixed, see the input notes)', '', '| Preset | Result | Win | Draw, enemy crippled | Even draw | Draw, we are crippled | Loss | Battles | Cards |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const k of rankKeys(barKeys)) out.push(`| ${nameOfBar(k)} | ${rates(tallyOf(k))} | ${cardsOf(parseKey(k))} |`);
  if (notes.length + hypNotes.length) out.push('', 'Input notes:', ...[...new Set([...notes, ...hypNotes])].map((n) => `- ${n}`));

  // ─── Learnings ───
  const learn: string[] = ['# Learnings · eval-meta', '', 'Generated from `evolve.jsonl` by `scripts/eval_evolve.mts`. Of the presets only the popular loadouts are used: they give strategems a small head start.', ''];
  learn.push('## Runs', '', 'The goal is teams the search worked out itself that hold their own against Team meta. "Five at once" is the sharing check; runs before 2027-01-02 could fill it with presets, so they show "-". Scores and best wins are after the charge for Tung hoành cards. Best wins before 2027-01-02 may be copies of known teams. Rows measured by "win" count wins only; rows measured by "result" also count draws by the state they leave. Do not compare the two kinds.', '', '| When (UTC) | Battles | New lines | Tries | Improvements | Teams that hold their own | Best verified | Mean score of the 10 best lines | Five at once: mean | Five at once: weakest | Bar | Measured by | Engine |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of runs.slice(-12)) {
    const five = (x: number | undefined): string => (r.holding === undefined || x === undefined ? '-' : pct(x));
    learn.push(`| ${new Date(r.ts).toISOString().slice(0, 16)} | ${r.battles} | ${r.founded} | ${r.tries} | ${r.improved} | ${r.holding ?? '-'} | ${r.best == null ? '-' : pct(r.best)} | ${r.topPeaks?.toFixed(3) ?? '-'} | ${five(r.squadMean)} | ${five(r.squadWorst)} | ${r.bar == null ? '-' : pct(r.bar)} | ${r.scoring === 2 ? 'result' : 'win'} | ${r.e.slice(0, 6)} |`);
  }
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
  learn.push('', '## Strategem pairs being learned', '', 'Extra loss when the first strategem is swapped out while its partner is in the team. Many pairs are compared on few trios, so some of these are chance.', '');
  learn.push(...(pairs.length ? ['| Strategem | Partner | Loss with the partner (trios) | Loss without the partner (trios) |', '| --- | --- | --- | --- |', ...pairs.map((p) => `| ${displaySkillName(p.id)} | ${displaySkillName(p.partner)} | ${points(p.loss)} (${p.trios}) | ${points(p.lossWithout)} (${p.triosWithout}) |`)] : ['Not enough evidence yet.']));

  fs.writeFileSync(REPORT, out.join('\n'), 'utf8');
  fs.writeFileSync(LEARNINGS, learn.join('\n'), 'utf8');
  console.log(out.join('\n'));
}

main().then(() => process.exit(0), (e) => {
  console.error(e);
  process.exit(1);
});
