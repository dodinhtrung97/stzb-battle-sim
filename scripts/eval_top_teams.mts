/**
 * Team search for one account (execution engine of the skill eval-top-5-configurable-teams)
 * ---------------------------------------------------------------------------
 * Input: account JSON (the stzb_my_account value). Required: heroIds, skillIds.
 *   Optional: treasureIds (owned weapons).
 * Fixed for every candidate: level 40, redness 0 (the operator's account does not record builds).
 * Searched for every candidate: free points (attack / defense / strategy / speed), the budget for
 *   a level-40, redness-0 hero, split however the search finds best.
 * Opponents: the 17 Team meta presets (web/data/hot_presets.json).
 * Process: sample teams (3 heroes, each with 2 strategems, an optional weapon and a free-point split)
 *          -> screen against all opponents -> re-verify the top teams -> output the top 10 teams.
 *          Strategems, weapons and heroes may overlap across teams (no disjoint-set rule).
 * Learning: each run reads the ledger and biases sampling toward heroes, strategems, weapons and stat
 *           splits that scored well (guided half). Both halves also favour options and pairs that have
 *           been screened least (novelty), so untried combinations come up before the search settles.
 *           Hypotheses (--hypotheses <file>): named hero/strategem combinations sampled at a fixed share,
 *           whether or not they are confirmed, and reported separately with their own results.
 *           Results are written to .eval-ledger/learnings.md.
 * Ledger: .eval-ledger/ledger.jsonl. A team already screened under the same engine fingerprint and
 *         opponent set is never re-run. Changing the engine or the opponent set invalidates old records.
 * Ranking: win rate -> advantage-draw rate -> disadvantage-draw rate -> loss rate (lower is better).
 *
 * Usage:
 *   npx tsx scripts/eval_top_teams.mts --account <account.json> [--budget 240] [--seeds <presets.json>]
 *            [--hypotheses <hypotheses.json>] [--hypothesis-share 0.2]
 *   hypotheses.json = [{ "id": "tuan-ninh", "label": "Tuân Úc + Trương Ninh", "heroes": ["h…", "h…"], "skills": [] }]
 *
 * All output is in English. Hero and strategem names are printed as their Vietnamese display names.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { General, TreasureLoadout } from '../src/engine/types';
import { TREASURES_BY_ID } from '../src/data/treasures';
import { TREASURE_VI } from '../src/localization/treasures';
import { HEROES, HERO_RECORDS, getHeroById, buildGeneral, freePointBudget } from '../web/heroes';
import { generalsOf, LEARNABLE_SKILL_IDS, type ViewCfg } from '../web/teamConfig';
import { loadHotPresets, hotVersion } from '../web/hotPresets';
import { presetToViewCfg } from '../web/opponentPool';
import { simulateWinRate, type WinRateStats } from '../web/winRate';
import { displayHeroName, displaySkillName } from '../web/displayNames';
import { buildPromotionGate, type PromoCandidate, type PromotionDecision } from './eval_promotion.mts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const LEDGER_DIR_ARG = process.argv.indexOf('--ledger');
const LEDGER_DIR = LEDGER_DIR_ARG >= 0 && process.argv[LEDGER_DIR_ARG + 1]
  ? path.resolve(process.argv[LEDGER_DIR_ARG + 1])
  : path.join(rootDir, '.eval-ledger');
const LEDGER_FILE = path.join(LEDGER_DIR, 'ledger.jsonl');
const RUNS_FILE = path.join(LEDGER_DIR, 'runs.jsonl');
const LEARNINGS_FILE = path.join(LEDGER_DIR, 'learnings.md');
const REPORT_FILE = path.join(LEDGER_DIR, 'last-report.md');
/** Ledger schema. Bumped to 3 when free points joined the candidate key; older records are ignored. */
const SCHEMA = 3;
/** Red team level. Set once in main() to the level every opponent fields (see matchedLevel). */
let LEVEL = 40;
const REDNESS = 0;

const argv = process.argv.slice(2);
function arg(name: string, fallback: string): string {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
}

const ACCOUNT_PATH = arg('account', '');
const BUDGET_S = Number(arg('budget', '240'));
const COARSE_RUNS = Math.max(2, Math.round(Number(arg('coarse', '4')) / 2) * 2);
const VERIFY_RUNS = Math.max(20, Math.round(Number(arg('verify', '40')) / 2) * 2);
/** Depth at which a re-verification counts as a deep promotion. The promotion gate applies only when
 *  --verify is at or above this depth (see scripts/eval_promotion.mts). */
const DEEP_RUNS = 100;
/** Promotions per family per run for near-leader and new-tweak candidates (top ten is exempt) */
const FAMILY_PROMOTE_LIMIT = Math.max(1, Math.round(Number(arg('family-promote', '3'))));
/** Ceiling on total battles per composition, counting screen and verify records together.
 *  A composition at or above the cap is never screened, verified or re-sampled again. */
const CAP_BATTLES = Math.max(2, Math.round(Number(arg('cap', '4000'))));
const SCREEN_SHARE = Number(arg('screen-share', '0.4'));
const EXPLORE_SHARE = Number(arg('explore', '0.5'));
const TEAMS_OUT = 10;
const MORALE = 120;
const BASE_SEED = 20260922;
const SAMPLER_SEED = Number(arg('sampler-seed', '20261211'));
const POSITIONS: General['position'][] = ['大营', '中军', '前锋'];
const MAX_SAMPLE_TRIES = 200000;
/** Operator's team presets (app export or plain list). Optional. */
const SEEDS_PATH = arg('seeds', '');
/** Share of samples drawn from presets (as-is or mutated). The rest stay random. */
const SEED_SHARE = Math.min(1, Math.max(0, Number(arg('seed-share', '0.33'))));
/** Of the seed samples, the share that screens the preset unchanged; the rest are mutants */
const PRESET_AS_IS_SHARE = 0.3;
/** Operator or agent hypotheses (JSON array of Hypothesis). Optional. */
const HYPOTHESES_PATH = arg('hypotheses', '');
/** Share of samples drawn from hypotheses. Sampled whether or not the pair is confirmed. */
const HYPOTHESIS_SHARE = Math.min(1, Math.max(0, Number(arg('hypothesis-share', '0.2'))));

// ─── Shared helpers ───

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fingerprint of engine + data source: any change invalidates old ledger records */
function engineFingerprint(): string {
  const h = crypto.createHash('sha1');
  for (const dir of ['src/engine', 'src/data']) {
    const abs = path.join(rootDir, dir);
    const files = (fs.readdirSync(abs, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).sort();
    for (const f of files) h.update(f).update(fs.readFileSync(path.join(abs, f)));
  }
  return h.digest('hex').slice(0, 16);
}

const pct = (n: number): string => `${(n * 100).toFixed(1)}%`;
const rate = (n: number, d: number): number => (d > 0 ? n / d : 0);

// ─── Account ───

interface Account {
  heroIds: string[];
  skillIds: string[];
  treasureIds: number[];
}

function readAccountFile(file: string): Account {
  if (!file) throw new Error('Missing --account <account.json> (the exported stzb_my_account value).');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
  const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const nums = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number).filter((x) => Number.isFinite(x)) : []);
  return {
    heroIds: [...new Set(strs(raw.heroIds))],
    skillIds: [...new Set(strs(raw.skillIds))],
    treasureIds: [...new Set(nums(raw.treasureIds))],
  };
}

function usableHeroes(acc: Account): string[] {
  const listed = new Set(HEROES.map((h) => h.id));
  return acc.heroIds.filter((id) => listed.has(id) && HERO_RECORDS[id]);
}

function usableSkills(acc: Account): string[] {
  const learnable = new Set(LEARNABLE_SKILL_IDS);
  return acc.skillIds.filter((id) => learnable.has(id));
}

function usableTreasures(acc: Account): number[] {
  return acc.treasureIds.filter((id) => Boolean(TREASURES_BY_ID[id]));
}

// ─── Candidate teams ───

type StatKey = 'attack' | 'defense' | 'strategy' | 'speed';
const STATS: StatKey[] = ['attack', 'defense', 'strategy', 'speed'];
type Free = Record<StatKey, number>;

interface Slot {
  heroId: string;
  skillIds: string[];
  treasureId: number | null;
  free: Free;
}
type Team = Slot[];

/**
 * Pick the top N teams from the ranked list. A team is a duplicate only when another picked
 * team has the same heroes in the same positions (same ordered hero tuple). Near-duplicates
 * that differ in a hero or in position are kept, even if they share most members. Strategems
 * and weapons do not make a team distinct on their own.
 */
function pickDistinctTop(ranked: Scored[], n: number): Scored[] {
  const tupleKey = (s: Scored) => s.team.map((m) => m.heroId).join('|');
  const seen = new Set<string>();
  const picked: Scored[] = [];
  for (const s of ranked) {
    if (picked.length >= n) break;
    const k = tupleKey(s);
    if (seen.has(k)) continue;
    seen.add(k);
    picked.push(s);
  }
  return picked;
}

function teamKey(team: Team): string {
  return team
    .map(
      (s) =>
        `${s.heroId}:${[...s.skillIds].sort().join('+')}:${s.treasureId ?? '-'}:` +
        `${s.free.attack}.${s.free.defense}.${s.free.strategy}.${s.free.speed}`
    )
    .join('|');
}

function buildTeam(team: Team): General[] {
  return team.map((s, i) => {
    const treasure: TreasureLoadout | null = s.treasureId != null ? { treasureId: s.treasureId, level: 10 } : null;
    const g = buildGeneral(s.heroId, s.skillIds, s.free, POSITIONS[i], REDNESS, LEVEL, MORALE, undefined, undefined, treasure);
    if (!g) throw new Error(`Hero ${s.heroId} could not be built.`);
    return g;
  });
}

/** Learned weights: unexplored options get 1, explored ones get a boost above or below the average */
interface Stat {
  n: number;
  sum: number;
}
interface Learned {
  hero: Map<string, Stat>;
  skill: Map<string, Stat>;
  treasure: Map<number, Stat>;
  /** Score of teams where this stat was the largest free-point allocation */
  dominant: Map<StatKey, Stat>;
  /** Residual moments per feature pair (see learnFrom) */
  pairs: Map<string, Moment>;
  globalMean: number;
}

/**
 * Residuals for one feature pair, kept per hero group. A hero group is the sorted triple of hero ids:
 * teams in the same group differ only by strategems or free points, so they are not independent.
 */
interface Moment {
  n: number;
  sum: number;
  groups: Map<string, { n: number; sum: number }>;
}

/** Pairs need this many teams before they can be called a synergy or used to bias sampling */
const PAIR_MIN_N = 8;
/** ... and this many distinct hero groups, so the error is measured across independent units */
const PAIR_MIN_GROUPS = 3;
/** Pairs with at least this many teams are listed as candidates (not confirmed) */
const PAIR_LIST_MIN_N = 4;
/** Shrinkage prior on the number of hero groups: a pair counts as groups / (groups + PAIR_PRIOR) */
const PAIR_PRIOR = 10;
/** Smallest standard error a pair may report (one battle in a 3-run × 17-opponent screen ≈ 2 points, halved for draws) */
const PAIR_SE_FLOOR = 0.02;

const heroGroupOf = (team: Slot[]): string => team.map((s) => s.heroId).sort().join('+');

function pickWeighted<T>(rng: () => number, items: T[], weight: (t: T) => number): T {
  const ws = items.map(weight);
  const total = ws.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

const weightOf = (st: Stat | undefined, mean: number): number => (!st || st.n === 0 ? 1 : Math.max(0.05, 1 + (st.sum / st.n - mean) * 20));

/** Split a free-point budget across four stats. Guided samples favour stats that did well. */
function sampleFree(rng: () => number, budget: number, guided: boolean, learned: Learned | null): Free {
  const free: Free = { attack: 0, defense: 0, strategy: 0, speed: 0 };
  for (let i = 0; i < budget; i += 1) {
    const stat = guided && learned
      ? pickWeighted(rng, STATS, (k) => weightOf(learned.dominant.get(k), learned.globalMean))
      : STATS[Math.floor(rng() * STATS.length)];
    free[stat] += 1;
  }
  return free;
}

function dominantStat(free: Free): StatKey {
  return STATS.reduce((best, k) => (free[k] > free[best] ? k : best), STATS[0]);
}

/** Novelty: options seen fewer times in the ledger get a higher weight, so untried options come up. */
const noveltyOf = (st: Stat | undefined): number => 1 / (1 + (st?.n ?? 0));

/** Teams in the ledger that contain both features. Used to favour pairs nobody has tried yet. */
function pairCountOf(learned: Learned | null, a: string, b: string): number {
  if (!learned) return 0;
  const key = a < b ? `${a}${PAIR_SEP}${b}` : `${b}${PAIR_SEP}${a}`;
  return learned.pairs.get(key)?.n ?? 0;
}

/** Hypothesis constraint: these heroes must be in the team; `skills` go on the first of them. */
interface Force {
  heroes: string[];
  skills: string[];
}

function sampleTeam(
  rng: () => number,
  heroes: string[],
  skills: string[],
  treasures: number[],
  learned: Learned | null,
  force: Force | null = null
): Team | null {
  const guided = learned !== null && rng() > EXPLORE_SHARE;
  // Guided samples favour what did well; both halves favour what has been screened least.
  const heroW = (id: string): number => {
    const st = learned?.hero.get(id);
    return (guided ? weightOf(st, learned?.globalMean ?? 0) : 1) * noveltyOf(st);
  };
  const skillW = (id: string): number => {
    const st = learned?.skill.get(id);
    return (guided ? weightOf(st, learned?.globalMean ?? 0) : 1) * noveltyOf(st);
  };
  const treasureW = (id: number): number => weightOf(learned?.treasure.get(id), learned?.globalMean ?? 0);
  const forcedHeroes = force?.heroes ?? [];
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const pool = heroes.filter((h) => !forcedHeroes.includes(h));
    const picked: string[] = [];
    const groups = new Set<string>();
    for (const h of forcedHeroes) {
      const group = getHeroById(h)?.mutualExclusionGroup ?? null;
      if (group && groups.has(group)) return null; // the hypothesis itself is not fieldable
      if (group) groups.add(group);
      picked.push(h);
    }
    while (picked.length < 3 && pool.length > 0) {
      const id = pickWeighted(rng, pool, heroW);
      pool.splice(pool.indexOf(id), 1);
      const group = getHeroById(id)?.mutualExclusionGroup ?? null;
      if (group && groups.has(group)) continue;
      if (group) groups.add(group);
      picked.push(id);
    }
    if (picked.length < 3) continue;

    const usedSkills = new Set<string>();
    const usedTreasures = new Set<number>();
    const team: Team = picked.map((heroId, idx) => {
      const mine: string[] = [];
      if (force && idx === 0) {
        for (const id of force.skills) {
          if (!skills.includes(id) || usedSkills.has(id) || mine.length >= 2) continue;
          usedSkills.add(id);
          mine.push(id);
        }
      }
      let guard = 0;
      while (mine.length < 2 && guard < 200) {
        guard += 1;
        // Strategem 2 is weighted by its pair with strategem 1: confirmed synergies count more (guided
        // samples only), and pairs nobody has tried yet count more (both halves).
        const partner = mine[0];
        const cand = pickWeighted(rng, skills, (id) => {
          if (!partner) return skillW(id);
          const a = `skill:${partner}`;
          const b = `skill:${id}`;
          return skillW(id) * (guided ? pairFactor(learned, a, b) : 1) / (1 + pairCountOf(learned, a, b));
        });
        if (!cand || usedSkills.has(cand) || mine.includes(cand)) continue;
        usedSkills.add(cand);
        mine.push(cand);
      }
      let treasureId: number | null = null;
      const freeT = treasures.filter((t) => !usedTreasures.has(t));
      if (freeT.length > 0 && rng() < 0.6) {
        treasureId = guided ? pickWeighted(rng, freeT, treasureW) : freeT[Math.floor(rng() * freeT.length)];
        usedTreasures.add(treasureId);
      }
      const budget = freePointBudget(heroId, REDNESS, LEVEL);
      return { heroId, skillIds: mine, treasureId, free: sampleFree(rng, budget, guided, learned) };
    });
    if (team.every((s) => s.skillIds.length >= 1)) return team;
  }
  return null;
}

// ─── Opponents: 17 Team meta presets ───

interface Opponent {
  id: string;
  label: string;
  general: General[];
}

/** Our level must equal the enemy level. Read it from the opponents; refuse a mixed opponent set,
 *  because one screened team can only sit at one level. */
function matchedLevel(opps: Opponent[]): number {
  const levels = new Set<number>();
  for (const o of opps) for (const g of o.general) levels.add(g.level ?? 40);
  if (levels.size !== 1) {
    throw new Error(`Opponent levels are mixed (${[...levels].sort((a, b) => a - b).join(', ')}); a single red level cannot match them all.`);
  }
  return [...levels][0];
}

function loadOpponents(): Opponent[] {
  const out: Opponent[] = [];
  for (const preset of loadHotPresets()) {
    const cfg = presetToViewCfg(preset);
    if (!cfg) continue;
    const general = generalsOf(cfg, cfg.morale ?? 120);
    if (general.length < 3) continue;
    const label = preset.slots.map((s) => displayHeroName(getHeroById(s.heroId ?? '')?.name ?? '?')).join(' · ');
    out.push({ id: preset.id, label, general });
  }
  return out;
}

// ─── Four-outcome statistics ───

interface Tally {
  runs: number;
  victory: number;
  edgeDraw: number;
  deficitDraw: number;
  defeat: number;
}

const emptyTally = (): Tally => ({ runs: 0, victory: 0, edgeDraw: 0, deficitDraw: 0, defeat: 0 });

function addStats(t: Tally, s: WinRateStats): void {
  t.runs += s.runs;
  t.victory += s.victory;
  t.edgeDraw += s.edgeDraw;
  t.deficitDraw += s.deficitDraw;
  t.defeat += s.defeat;
}

function rankVector(t: Tally): [number, number, number, number] {
  return [rate(t.victory, t.runs), rate(t.edgeDraw, t.runs), rate(t.deficitDraw, t.runs), -rate(t.defeat, t.runs)];
}

function compareRank(a: Tally, b: Tally): number {
  const va = rankVector(a);
  const vb = rankVector(b);
  for (let i = 0; i < va.length; i += 1) {
    if (Math.abs(va[i] - vb[i]) > 1e-12) return va[i] - vb[i];
  }
  return 0;
}

/** Scalar used only as a learning signal for sampling (never for the ranking itself) */
const learnScore = (t: Tally): number => rate(t.victory, t.runs) + 0.5 * rate(t.edgeDraw, t.runs);

// ─── Ledger ───

interface LedgerRecord {
  schema: number;
  phase: 'screen' | 'verify';
  key: string;
  engine: string;
  pool: string;
  team: Team;
  runsPerOpponent: number;
  tally: Tally;
  ts: number;
  /** Where the team came from. Records written before seeding have no origin and count as random. */
  origin?: Origin;
  /** Preset name for 'preset' and 'mutant' records */
  seedName?: string;
  /** Hypothesis id for 'hypothesis' records */
  hypothesisId?: string;
}

type Origin = 'random' | 'preset' | 'mutant' | 'hypothesis';

/** A pair (or single) the operator or the agent wants tested directly, e.g. Tuân Úc with a stat-drop partner */
interface Hypothesis {
  id: string;
  label: string;
  /** Heroes that must be in the team (1–3). The first one carries `skills` when given. */
  heroes: string[];
  /** Strategems forced onto the first hero (0–2) */
  skills: string[];
}

interface LedgerView {
  screen: Map<string, LedgerRecord>;
  verify: Map<string, LedgerRecord>;
  duplicateScreens: number;
  all: LedgerRecord[];
}

function readLedger(engine: string, pool: string): LedgerView {
  const view: LedgerView = { screen: new Map(), verify: new Map(), duplicateScreens: 0, all: [] };
  if (!fs.existsSync(LEDGER_FILE)) return view;
  const seenScreen = new Set<string>();
  for (const line of fs.readFileSync(LEDGER_FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let rec: LedgerRecord;
    try {
      rec = JSON.parse(line) as LedgerRecord;
    } catch {
      continue;
    }
    if (rec.schema !== SCHEMA || rec.engine !== engine || rec.pool !== pool) continue;
    view.all.push(rec);
    if (rec.phase === 'screen') {
      if (seenScreen.has(rec.key)) view.duplicateScreens += 1;
      seenScreen.add(rec.key);
      view.screen.set(rec.key, rec);
    } else {
      view.verify.set(rec.key, rec);
    }
  }
  return view;
}

function appendLedger(rec: LedgerRecord): void {
  fs.mkdirSync(LEDGER_DIR, { recursive: true });
  fs.appendFileSync(LEDGER_FILE, `${JSON.stringify(rec)}\n`, 'utf8');
}

/**
 * Features of a team that a combination can be built from: each hero, each strategem, each weapon,
 * and the dominant free-point stat of each slot. Heroes are included so a strong hero does not get
 * credited to its strategems.
 */
function teamFeatures(team: Slot[]): string[] {
  const set = new Set<string>();
  for (const s of team) {
    set.add(`hero:${s.heroId}`);
    for (const id of s.skillIds) set.add(`skill:${id}`);
    if (s.treasureId != null) set.add(`weapon:${s.treasureId}`);
    set.add(`stat:${dominantStat(s.free)}`);
  }
  return [...set].sort();
}

function featureLabel(f: string): string {
  const cut = f.indexOf(':');
  const kind = f.slice(0, cut);
  const id = f.slice(cut + 1);
  if (kind === 'hero') return displayHeroName(getHeroById(id)!.name);
  if (kind === 'skill') return displaySkillName(id);
  if (kind === 'weapon') return displayWeapon(Number(id));
  return `Dominant stat: ${id}`;
}

const PAIR_SEP = ' & ';

/**
 * Pair residual model. Each team's predicted score is the average of its features' mean scores.
 * A pair's residual is the mean over teams containing both features of (actual − predicted).
 * Singles are already in the prediction, so a residual away from zero means the two features
 * do better (or worse) together than their separate records predict.
 */
interface PairSummary {
  n: number;
  groups: number;
  /** Mean of the per-group mean residuals (each hero group counts once) */
  mean: number;
  /** Standard error across hero groups; Infinity when there is only one group */
  se: number;
  verdict: 'synergy' | 'anti-synergy' | 'candidate' | 'none';
}

function summarisePair(m: Moment): PairSummary {
  const groupMeans = [...m.groups.values()].map((g) => g.sum / g.n);
  const k = groupMeans.length;
  const mean = groupMeans.reduce((a, b) => a + b, 0) / k;
  const variance = k > 1 ? groupMeans.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (k - 1) : 0;
  // Floor: a screen resolves a team's score only in steps of about one battle (≈ 2 points), so an
  // error below that is an artefact of near-zero outcomes, not evidence of precision.
  const se = k > 1 ? Math.max(PAIR_SE_FLOOR, Math.sqrt(variance / k)) : Number.POSITIVE_INFINITY;
  let verdict: PairSummary['verdict'] = 'none';
  if (m.n >= PAIR_MIN_N && k >= PAIR_MIN_GROUPS && mean !== 0 && Math.abs(mean) >= 2 * se) {
    verdict = mean > 0 ? 'synergy' : 'anti-synergy';
  } else if (m.n >= PAIR_LIST_MIN_N) {
    verdict = 'candidate';
  }
  return { n: m.n, groups: k, mean, se, verdict };
}

/** Sampling weight for a pair of features. 1 unless the pair is a confirmed synergy or anti-synergy. */
function pairFactor(learned: Learned | null, a: string, b: string): number {
  if (!learned) return 1;
  const key = a < b ? `${a}${PAIR_SEP}${b}` : `${b}${PAIR_SEP}${a}`;
  const m = learned.pairs.get(key);
  if (!m) return 1;
  const s = summarisePair(m);
  if (s.verdict !== 'synergy' && s.verdict !== 'anti-synergy') return 1;
  const shrunk = s.mean * (s.groups / (s.groups + PAIR_PRIOR));
  return Math.max(0.05, 1 + shrunk * 20);
}

function learnFrom(records: LedgerRecord[]): Learned | null {
  if (records.length === 0) return null;
  const hero = new Map<string, Stat>();
  const skill = new Map<string, Stat>();
  const treasure = new Map<number, Stat>();
  const dominant = new Map<StatKey, Stat>();
  let total = 0;
  const bump = <K,>(m: Map<K, Stat>, k: K, s: number): void => {
    const st = m.get(k) ?? { n: 0, sum: 0 };
    st.n += 1;
    st.sum += s;
    m.set(k, st);
  };
  for (const rec of records) {
    const s = learnScore(rec.tally);
    total += s;
    for (const slot of rec.team) {
      bump(hero, slot.heroId, s);
      for (const id of slot.skillIds) bump(skill, id, s);
      if (slot.treasureId != null) bump(treasure, slot.treasureId, s);
      bump(dominant, dominantStat(slot.free), s);
    }
  }
  const globalMean = total / records.length;

  // Feature means (singles) for the additive prediction, then residual moments for each pair
  const feat = new Map<string, Stat>();
  const featsOf = records.map((rec) => teamFeatures(rec.team));
  records.forEach((rec, i) => {
    const s = learnScore(rec.tally);
    for (const f of featsOf[i]) bump(feat, f, s);
  });
  const pairs = new Map<string, Moment>();
  records.forEach((rec, i) => {
    const feats = featsOf[i];
    if (feats.length < 2) return;
    const predicted = feats.reduce((acc, f) => acc + feat.get(f)!.sum / feat.get(f)!.n, 0) / feats.length;
    const residual = learnScore(rec.tally) - predicted;
    const group = heroGroupOf(rec.team);
    for (let a = 0; a < feats.length; a += 1) {
      for (let b = a + 1; b < feats.length; b += 1) {
        const key = `${feats[a]}${PAIR_SEP}${feats[b]}`;
        const m = pairs.get(key) ?? { n: 0, sum: 0, groups: new Map<string, { n: number; sum: number }>() };
        m.n += 1;
        m.sum += residual;
        const g = m.groups.get(group) ?? { n: 0, sum: 0 };
        g.n += 1;
        g.sum += residual;
        m.groups.set(group, g);
        pairs.set(key, m);
      }
    }
  });

  return { hero, skill, treasure, dominant, pairs, globalMean };
}

// ─── Recording learnings ───

interface RunSummary {
  ts: number;
  engine: string;
  pool: string;
  screened: number;
  skipped: number;
  verified: number;
  battles: number;
  throughput: number;
  bestWin: number | null;
  bestLoss: number | null;
  /** Median screen win of the teams screened in this run. Stable under more samples, unlike the best. */
  medianWin?: number | null;
  truncated: boolean;
}

const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

interface Row {
  n: number;
  win: number;
  loss: number;
  best: number;
}

function tableRows(records: LedgerRecord[], keyOf: (slot: Slot) => string[]): Row[] {
  const rows = new Map<string, Row & { name: string }>();
  for (const rec of records) {
    for (const slot of rec.team) {
      for (const name of keyOf(slot)) {
        const r = rows.get(name) ?? { name, n: 0, win: 0, loss: 0, best: 0 };
        const w = rate(rec.tally.victory, rec.tally.runs);
        r.n += 1;
        r.win += w;
        r.loss += rate(rec.tally.defeat, rec.tally.runs);
        r.best = Math.max(r.best, w);
        rows.set(name, r);
      }
    }
  }
  return [...rows.values()].sort((a, b) => b.win / b.n - a.win / a.n) as Array<Row & { name: string }>;
}

function writeLearnings(records: LedgerRecord[], runs: RunSummary[]): void {
  const fmt = (rows: Array<Row & { name: string }>, limit: number): string[] => [
    '| Name | Teams tried | Mean win | Mean loss | Best win |',
    '| --- | --- | --- | --- | --- |',
    ...rows.slice(0, limit).map((r) => `| ${r.name} | ${r.n} | ${pct(r.win / r.n)} | ${pct(r.loss / r.n)} | ${pct(r.best)} |`),
  ];
  const skills = tableRows(records, (s) => s.skillIds.map((id) => displaySkillName(id)));
  const weapons = tableRows(records, (s) => (s.treasureId != null ? [displayWeapon(s.treasureId)] : []));
  const stats = tableRows(records, (s) => [`Dominant stat: ${dominantStat(s.free)}`]);

  const out: string[] = [];
  out.push('# Learnings · eval-top-5-configurable-teams');
  out.push('');
  out.push('Generated from `ledger.jsonl` by `scripts/eval_top_teams.mts`. Do not edit by hand.');
  out.push('Only records for the current engine fingerprint, opponent set and ledger schema are counted.');
  out.push('');
  out.push(`## Runs (latest ${Math.min(runs.length, 10)} of ${runs.length})`);
  out.push('');
  out.push('| When (UTC) | Engine | Screened | Skipped repeats | Verified | Battles | Throughput (/s) | Best win | Best loss | Time cut |');
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of runs.slice(-10)) {
    out.push(
      `| ${new Date(r.ts).toISOString().slice(0, 16)} | \`${r.engine}\` | ${r.screened} | ${r.skipped} | ${r.verified} | ${r.battles} | ${r.throughput.toFixed(0)} | ${r.bestWin == null ? '-' : pct(r.bestWin)} | ${r.bestLoss == null ? '-' : pct(r.bestLoss)} | ${r.truncated ? 'yes' : 'no'} |`
    );
  }
  out.push('');
  out.push('## Strategems');
  out.push('');
  out.push(...fmt(skills, 25));
  out.push('');
  out.push('## Weapons');
  out.push('');
  out.push(...fmt(weapons, 25));
  out.push('');
  out.push('## Free-point focus (largest allocation per hero)');
  out.push('');
  out.push(...fmt(stats, 4));
  out.push('');
  out.push(...combinationLines(records));
  out.push('## Notes');
  out.push('');
  out.push(`- Screening records under the current fingerprint: ${records.length}.`);
  out.push('- Red level matches the opponents\' level (read from the Team meta presets). Redness is fixed at 0. Free points are searched like strategems and weapons.');
  out.push('- Half of all samples are guided by these tables; the other half stay uniform so untried options keep getting explored.');
  out.push(`- A combination is called a synergy only with at least ${PAIR_MIN_N} teams in at least ${PAIR_MIN_GROUPS} hero groups, and a mean residual at least twice its standard error across those groups. Smaller pairs are candidates and do not steer sampling.`);
  fs.writeFileSync(LEARNINGS_FILE, out.join('\n'), 'utf8');
}

/** Markdown block for confirmed synergies, anti-synergies and candidate pairs */
function combinationLines(records: LedgerRecord[]): string[] {
  const learned = learnFrom(records);
  const out: string[] = [];
  out.push('## Combinations (residual over feature averages)');
  out.push('');
  if (!learned || learned.pairs.size === 0) {
    out.push('No pairs recorded yet.');
    out.push('');
    return out;
  }
  const rows = [...learned.pairs.entries()].map(([key, m]) => {
    const [a, b] = key.split(PAIR_SEP);
    return { label: `${featureLabel(a)} + ${featureLabel(b)}`, ...summarisePair(m) };
  });
  const table = (title: string, list: typeof rows): void => {
    out.push(`### ${title}`);
    out.push('');
    if (list.length === 0) {
      out.push('None yet.');
    } else {
      out.push('| Combination | Teams | Hero groups | Mean residual | ± standard error across groups |');
      out.push('| --- | --- | --- | --- | --- |');
      for (const r of list) {
        const se = Number.isFinite(r.se) ? `${(r.se * 100).toFixed(2)} pts` : 'n/a';
        out.push(`| ${r.label} | ${r.n} | ${r.groups} | ${(r.mean * 100).toFixed(2)} pts | ${se} |`);
      }
    }
    out.push('');
  };
  table('Confirmed synergies', rows.filter((r) => r.verdict === 'synergy').sort((a, b) => b.mean - a.mean).slice(0, 10));
  table('Confirmed anti-synergies', rows.filter((r) => r.verdict === 'anti-synergy').sort((a, b) => a.mean - b.mean).slice(0, 5));
  table('Candidates (not yet confirmed)', rows.filter((r) => r.verdict === 'candidate').sort((a, b) => b.mean - a.mean).slice(0, 5));
  return out;
}

/** Vietnamese weapon name; never falls back to the Chinese data name */
function displayWeapon(treasureId: number): string {
  return TREASURE_VI[String(treasureId)] ?? `Weapon #${treasureId}`;
}

// ─── Team display (English structure, Vietnamese game names) ───

function teamLine(team: Team): string {
  return team
    .map((s) => {
      const h = getHeroById(s.heroId)!;
      const skills = s.skillIds.map((id) => displaySkillName(id)).join(' + ');
      // Weapons are treasures (宝物), not strategems: label them so they are not read as skills.
      const weapon = s.treasureId != null ? ` | weapon: ${displayWeapon(s.treasureId)}` : '';
      const f = STATS.filter((k) => s.free[k] > 0).map((k) => `${k[0].toUpperCase()}${s.free[k]}`).join(' ');
      return `${displayHeroName(h.name)} [${skills}${weapon}] {${f}}`;
    })
    .join('  ·  ');
}

interface Scored {
  team: Team;
  key: string;
  screen: Tally;
  verify: Tally | null;
  verifyRuns: number;
}

function runVs(myGen: General[], opps: Opponent[], runs: number, seed: number, deadline: number): { tally: Tally; complete: boolean; battles: number } {
  const tally = emptyTally();
  let battles = 0;
  let complete = true;
  for (const opp of opps) {
    if (Date.now() >= deadline) {
      complete = false;
      break;
    }
    const s = simulateWinRate(myGen, opp.general, { runs, baseSeed: seed });
    addStats(tally, s);
    battles += s.runs;
  }
  return { tally, complete, battles };
}

// ─── Seeds: the operator's team presets, checked against the account ───

interface Seed {
  name: string;
  team: Team;
}

interface RawPresetSlot {
  heroId?: string | null;
  extraSkillIds?: string[];
  freePoints?: Partial<Free>;
  treasure?: { treasureId?: number } | null;
  level?: number;
  redness?: number;
}

type RawPreset = { name?: string; slots?: RawPresetSlot[] };

/** Accepts the app's preset store (localStorage stzb_team_presets) or a plain array of presets */
function presetList(raw: unknown): RawPreset[] {
  if (Array.isArray(raw)) return raw as RawPreset[];
  const list = (raw as { list?: unknown } | null)?.list;
  return Array.isArray(list) ? (list as RawPreset[]) : [];
}

/** Fit free points to the level-40, redness-0 budget. Shortfall goes to attack; excess is trimmed from the largest. */
function fitFree(raw: Partial<Free> | undefined, budget: number): { free: Free; adjusted: boolean } {
  const free: Free = {
    attack: Math.max(0, Math.floor(raw?.attack ?? 0)),
    defense: Math.max(0, Math.floor(raw?.defense ?? 0)),
    strategy: Math.max(0, Math.floor(raw?.strategy ?? 0)),
    speed: Math.max(0, Math.floor(raw?.speed ?? 0)),
  };
  let sum = STATS.reduce((a, k) => a + free[k], 0);
  const adjusted = sum !== budget;
  if (sum < budget) free.attack += budget - sum;
  while (sum > budget) {
    free[dominantStat(free)] -= 1;
    sum -= 1;
  }
  return { free, adjusted };
}

/** Why a team is not legal for this account, or null when it is */
function teamProblem(team: Team, heroSet: Set<string>, skillSet: Set<string>, treasureSet: Set<number>): string | null {
  if (team.length !== 3) return 'needs 3 heroes';
  const heroIds = new Set<string>();
  const groups = new Set<string>();
  for (const s of team) {
    if (!heroSet.has(s.heroId)) return `hero ${s.heroId} is not owned`;
    if (heroIds.has(s.heroId)) return 'the same hero appears twice';
    heroIds.add(s.heroId);
    const group = getHeroById(s.heroId)?.mutualExclusionGroup ?? null;
    if (group && groups.has(group)) return 'two heroes share a mutual-exclusion group';
    if (group) groups.add(group);
    if (s.skillIds.length < 1 || s.skillIds.length > 2) return `${s.heroId} needs 1 or 2 strategems`;
    for (const id of s.skillIds) {
      if (!skillSet.has(id)) return `strategem ${id} is not owned`;
    }
    if (s.treasureId != null) {
      if (!treasureSet.has(s.treasureId)) return `weapon ${s.treasureId} is not owned`;
    }
    const budget = freePointBudget(s.heroId, REDNESS, LEVEL);
    if (STATS.reduce((a, k) => a + s.free[k], 0) !== budget) return `free points for ${s.heroId} do not match the budget`;
  }
  return null;
}

/** Load presets; returns the legal ones plus notes on every skip or adjustment */
function loadSeeds(file: string, heroSet: Set<string>, skillSet: Set<string>, treasureSet: Set<number>): { seeds: Seed[]; notes: string[] } {
  const notes: string[] = [];
  if (!file) return { seeds: [], notes };
  if (!fs.existsSync(file)) throw new Error(`Seeds file not found: ${file}`);
  const seeds: Seed[] = [];
  for (const preset of presetList(JSON.parse(fs.readFileSync(file, 'utf8')) as unknown)) {
    const name = typeof preset.name === 'string' && preset.name.trim() ? preset.name.trim() : 'unnamed preset';
    const slots = Array.isArray(preset.slots) ? preset.slots : [];
    if (slots.length !== 3) {
      notes.push(`${name}: skipped (needs 3 slots, has ${slots.length})`);
      continue;
    }
    if (slots.some((s) => (s.level ?? LEVEL) !== LEVEL)) {
      notes.push(`${name}: level differs from the opponents; built at level ${LEVEL} to match them`);
    }
    if (slots.some((s) => (s.redness ?? REDNESS) !== REDNESS)) {
      notes.push(`${name}: redness differs; built at redness ${REDNESS}`);
    }
    if (slots.some((s) => !s.heroId)) {
      notes.push(`${name}: skipped (has an empty slot)`);
      continue;
    }
    const team: Team = slots.map((raw) => {
      let treasureId: number | null = raw.treasure?.treasureId ?? null;
      if (treasureId != null && !treasureSet.has(treasureId)) {
        notes.push(`${name}: weapon ${treasureId} is not owned, dropped`);
        treasureId = null;
      }
      const fit = fitFree(raw.freePoints, freePointBudget(raw.heroId as string, REDNESS, LEVEL));
      if (fit.adjusted) notes.push(`${name}: free points for ${raw.heroId} adjusted to the level-${LEVEL} budget`);
      return { heroId: raw.heroId as string, skillIds: [...(raw.extraSkillIds ?? [])], treasureId, free: fit.free };
    });
    const problem = teamProblem(team, heroSet, skillSet, treasureSet);
    if (problem) {
      notes.push(`${name}: skipped (${problem})`);
      continue;
    }
    seeds.push({ name, team });
  }
  return { seeds, notes };
}

/** One small change to a seed: swap a strategem, change the weapon, or move free points within a slot */
function mutateTeam(rng: () => number, team: Team, skills: string[], treasures: number[]): Team {
  const t: Team = team.map((s) => ({ heroId: s.heroId, skillIds: [...s.skillIds], treasureId: s.treasureId, free: { ...s.free } }));
  const slot = t[Math.floor(rng() * t.length)];
  const op = rng();
  if (op < 0.35) {
    const used = new Set(t.flatMap((s) => s.skillIds));
    const free = skills.filter((id) => !used.has(id));
    if (free.length > 0 && slot.skillIds.length > 0) {
      slot.skillIds[Math.floor(rng() * slot.skillIds.length)] = free[Math.floor(rng() * free.length)];
    }
  } else if (op < 0.6) {
    if (rng() < 0.2) {
      slot.treasureId = null;
    } else {
      const used = new Set(t.flatMap((s) => (s.treasureId != null ? [s.treasureId] : [])));
      const free = treasures.filter((id) => !used.has(id));
      if (free.length > 0) slot.treasureId = free[Math.floor(rng() * free.length)];
    }
  } else {
    const from = STATS[Math.floor(rng() * STATS.length)];
    let to = from;
    while (to === from) to = STATS[Math.floor(rng() * STATS.length)];
    const amount = Math.min(slot.free[from], 1 + Math.floor(rng() * 3));
    slot.free[from] -= amount;
    slot.free[to] += amount;
  }
  return t;
}

/** Hypotheses from the operator or agent: must be owned, 1–3 heroes, 0–2 strategems. Bad entries are dropped with a note. */
function loadHypotheses(file: string, heroSet: Set<string>, skillSet: Set<string>): { hyps: Hypothesis[]; notes: string[] } {
  const notes: string[] = [];
  if (!file) return { hyps: [], notes };
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  const list = Array.isArray(raw) ? raw : [];
  const hyps: Hypothesis[] = [];
  for (const item of list as Array<Partial<Hypothesis>>) {
    const id = typeof item.id === 'string' && item.id ? item.id : `h${hyps.length + 1}`;
    const label = typeof item.label === 'string' && item.label ? item.label : id;
    const heroes = Array.isArray(item.heroes) ? item.heroes.filter((x): x is string => typeof x === 'string') : [];
    const skills = Array.isArray(item.skills) ? item.skills.filter((x): x is string => typeof x === 'string') : [];
    if (heroes.length < 1 || heroes.length > 3) {
      notes.push(`${label}: needs 1–3 heroes, skipped`);
      continue;
    }
    if (skills.length > 2) {
      notes.push(`${label}: at most 2 strategems, skipped`);
      continue;
    }
    const missingHero = heroes.find((h) => !heroSet.has(h));
    if (missingHero) {
      notes.push(`${label}: hero ${missingHero} is not owned, skipped`);
      continue;
    }
    const missingSkill = skills.find((s) => !skillSet.has(s));
    if (missingSkill) {
      notes.push(`${label}: strategem ${missingSkill} is not owned, skipped`);
      continue;
    }
    hyps.push({ id, label, heroes, skills });
  }
  return { hyps, notes };
}

/** Next team to screen. Order of rolls: preset (SEED_SHARE), then hypothesis (HYPOTHESIS_SHARE), else random. */
function pickCandidate(
  rng: () => number,
  seeds: Seed[],
  hyps: Hypothesis[],
  heroes: string[],
  skills: string[],
  treasures: number[],
  learned: Learned | null,
  sets: { heroSet: Set<string>; skillSet: Set<string>; treasureSet: Set<number> }
): { team: Team; origin: Origin; seedName?: string; hypothesisId?: string } | null {
  if (seeds.length > 0 && rng() < SEED_SHARE) {
    const seed = seeds[Math.floor(rng() * seeds.length)];
    if (rng() < PRESET_AS_IS_SHARE) return { team: seed.team, origin: 'preset', seedName: seed.name };
    for (let k = 0; k < 20; k += 1) {
      const m = mutateTeam(rng, seed.team, skills, treasures);
      if (teamProblem(m, sets.heroSet, sets.skillSet, sets.treasureSet) === null) return { team: m, origin: 'mutant', seedName: seed.name };
    }
  }
  if (hyps.length > 0 && rng() < HYPOTHESIS_SHARE) {
    const hyp = hyps[Math.floor(rng() * hyps.length)];
    const team = sampleTeam(rng, heroes, skills, treasures, learned, { heroes: hyp.heroes, skills: hyp.skills });
    if (team) return { team, origin: 'hypothesis', hypothesisId: hyp.id };
  }
  const team = sampleTeam(rng, heroes, skills, treasures, learned);
  return team ? { team, origin: 'random' } : null;
}

// ─── Main flow ───

function main(): void {
  const t0 = Date.now();
  const deadline = t0 + BUDGET_S * 1000;
  const screenDeadline = t0 + BUDGET_S * 1000 * SCREEN_SHARE;

  const acc = readAccountFile(ACCOUNT_PATH);
  const heroes = usableHeroes(acc);
  const skills = usableSkills(acc);
  const treasures = usableTreasures(acc);
  if (heroes.length < 3) throw new Error(`Account has ${heroes.length} usable heroes; at least 3 are needed.`);
  if (skills.length < 2) throw new Error(`Account has ${skills.length} equippable strategems; at least 2 are needed.`);

  const opps = loadOpponents();
  if (opps.length === 0) throw new Error('No valid opponent teams found in Team meta.');
  LEVEL = matchedLevel(opps);
  const poolFp = `meta:${hotVersion()}|${opps.map((o) => o.id).join(',')}`;
  const engine = engineFingerprint();

  const ledger = readLedger(engine, poolFp);
  const priorScreens = ledger.screen.size;
  const learned = learnFrom([...ledger.screen.values()]);
  // Total battles already spent on each composition, screen and verify records together
  const battlesByKey = new Map<string, number>();
  for (const rec of ledger.all) battlesByKey.set(rec.key, (battlesByKey.get(rec.key) ?? 0) + rec.tally.runs);
  const saturatedKeys = [...battlesByKey.values()].filter((n) => n >= CAP_BATTLES).length;

  const sets = { heroSet: new Set(heroes), skillSet: new Set(skills), treasureSet: new Set(treasures) };
  const { seeds, notes: seedNotes } = loadSeeds(SEEDS_PATH, sets.heroSet, sets.skillSet, sets.treasureSet);
  const { hyps, notes: hypNotes } = loadHypotheses(HYPOTHESES_PATH, sets.heroSet, sets.skillSet);

  const rng = mulberry32(SAMPLER_SEED);
  const scored = new Map<string, Scored>();
  let screenedNow = 0;
  let skippedFromLedger = 0;
  let battlesNow = 0;
  let simMs = 0;
  let truncated = false;
  /** Screen win rates of the teams screened in this run (for the median learning check) */
  const screenWinsNow: number[] = [];

  // 1. Screen: sample only teams the ledger does not already hold
  let tries = 0;
  while (Date.now() < screenDeadline && tries < MAX_SAMPLE_TRIES) {
    tries += 1;
    const pick = pickCandidate(rng, seeds, hyps, heroes, skills, treasures, learned, sets);
    if (!pick) continue;
    const { team, origin, seedName, hypothesisId } = pick;
    const key = teamKey(team);
    if (ledger.screen.has(key)) {
      skippedFromLedger += 1;
      continue;
    }
    if (scored.has(key)) continue;
    const myGen = buildTeam(team);
    const s0 = Date.now();
    const r = runVs(myGen, opps, COARSE_RUNS, BASE_SEED, screenDeadline);
    simMs += Date.now() - s0;
    if (!r.complete) {
      truncated = true;
      break;
    }
    battlesNow += r.battles;
    const rec: LedgerRecord = { schema: SCHEMA, phase: 'screen', key, engine, pool: poolFp, team, runsPerOpponent: COARSE_RUNS, tally: r.tally, ts: Date.now(), origin, seedName, hypothesisId };
    appendLedger(rec);
    ledger.screen.set(key, rec);
    screenWinsNow.push(rate(r.tally.victory, r.tally.runs));
    ledger.all.push(rec);
    battlesByKey.set(key, (battlesByKey.get(key) ?? 0) + r.tally.runs);
    scored.set(key, { team, key, screen: r.tally, verify: null, verifyRuns: 0 });
    screenedNow += 1;
  }

  for (const rec of ledger.screen.values()) {
    if (!scored.has(rec.key)) scored.set(rec.key, { team: rec.team, key: rec.key, screen: rec.tally, verify: null, verifyRuns: 0 });
  }
  for (const rec of ledger.verify.values()) {
    const s = scored.get(rec.key);
    if (s) {
      s.verify = rec.tally;
      s.verifyRuns = rec.runsPerOpponent;
    }
  }

  // 2. Verify: top screened teams get more battles, unless the ledger already has enough
  // Presets as-is are the floor: verify them first so the floor is measured at the same depth.
  const presetKeys = new Set([...ledger.screen.values()].filter((r) => r.origin === 'preset').map((r) => r.key));
  // Each hypothesis's best screened team is also verified early, so a hypothesis is judged at full depth.
  const hypBestKeys = new Set<string>();
  for (const hyp of hyps) {
    const best = [...scored.values()]
      .filter((s) => ledger.screen.get(s.key)?.hypothesisId === hyp.id)
      .sort((a, b) => compareRank(b.screen, a.screen))[0];
    if (best) hypBestKeys.add(best.key);
  }
  const byScreen = [...scored.values()].sort(
    (a, b) =>
      Number(presetKeys.has(b.key)) - Number(presetKeys.has(a.key)) ||
      Number(hypBestKeys.has(b.key)) - Number(hypBestKeys.has(a.key)) ||
      compareRank(b.screen, a.screen),
  );
  let verifiedNow = 0;
  let capSkipped = 0;
  // Promotion gate: active only for deep verification. Top ten, near-family-best and new-tweak
  // promotions run; the rest are held back. Screening and first verification are never gated.
  const gated = VERIFY_RUNS >= DEEP_RUNS;
  const rankedNow = [...scored.values()].filter((s) => s.verify && s.verifyRuns > 0).sort((a, b) => compareRank(b.verify!, a.verify!));
  const gate = gated
    ? buildPromotionGate(
        rankedNow.map((s) => ({ team: s.team, victory: s.verify!.victory, runs: s.verify!.runs, verifyRuns: s.verifyRuns })),
        { deepRuns: DEEP_RUNS, perFamilyLimit: FAMILY_PROMOTE_LIMIT, topKeys: new Set(pickDistinctTop(rankedNow, TEAMS_OUT).map((s) => s.key)) },
      )
    : null;
  const promoDone: Record<PromotionDecision, number> = { 'top-ten': 0, 'near-leader': 0, 'new-tweak': 0, 'family-limit': 0, held: 0 };
  for (const s of byScreen) {
    if (s.verify && s.verifyRuns >= VERIFY_RUNS) continue;
    let promoAllowed: PromotionDecision | null = null;
    let promoCand: PromoCandidate | null = null;
    if (gate && s.verify) {
      const cand: PromoCandidate = { key: s.key, team: s.team, victory: s.verify.victory, runs: s.verify.runs, verifyRuns: s.verifyRuns };
      const d = gate.decide(cand);
      if (d === 'held' || d === 'family-limit') {
        promoDone[d] += 1;
        continue;
      }
      promoAllowed = d;
      promoCand = cand;
    }
    // Cap: verify only with the battles left under CAP_BATTLES for this composition.
    const used = battlesByKey.get(s.key) ?? 0;
    const runsHere = Math.min(VERIFY_RUNS, Math.floor((CAP_BATTLES - used) / opps.length / 2) * 2);
    if (runsHere < 2) {
      capSkipped += 1;
      continue;
    }
    if (Date.now() >= deadline) {
      truncated = true;
      break;
    }
    const myGen = buildTeam(s.team);
    const s0 = Date.now();
    const r = runVs(myGen, opps, runsHere, BASE_SEED + 1, deadline);
    simMs += Date.now() - s0;
    if (!r.complete) {
      truncated = true;
      break;
    }
    battlesNow += r.battles;
    const rec: LedgerRecord = { schema: SCHEMA, phase: 'verify', key: s.key, engine, pool: poolFp, team: s.team, runsPerOpponent: runsHere, tally: r.tally, ts: Date.now() };
    appendLedger(rec);
    s.verify = r.tally;
    s.verifyRuns = runsHere;
    verifiedNow += 1;
    if (gate && promoAllowed && promoCand) {
      promoDone[promoAllowed] += 1;
      gate.record(promoCand, promoAllowed);
    }
  }

  // 3. Rank; the output is the top TEAMS_OUT distinct teams (distinct = different hero or position).
  const ranked = [...scored.values()].filter((s) => s.verify && s.verifyRuns > 0).sort((a, b) => compareRank(b.verify!, a.verify!));
  const top = pickDistinctTop(ranked, TEAMS_OUT);
  const wall = (Date.now() - t0) / 1000;
  const throughput = simMs > 0 ? battlesNow / (simMs / 1000) : 0;
  const best = ranked[0]?.verify ?? null;

  // 4. Record this run, then rewrite learnings from the full ledger
  const summary: RunSummary = {
    ts: Date.now(),
    engine,
    pool: poolFp,
    screened: screenedNow,
    skipped: skippedFromLedger,
    verified: verifiedNow,
    battles: battlesNow,
    throughput,
    bestWin: best ? rate(best.victory, best.runs) : null,
    bestLoss: best ? rate(best.defeat, best.runs) : null,
    medianWin: median(screenWinsNow),
    truncated,
  };
  fs.mkdirSync(LEDGER_DIR, { recursive: true });
  fs.appendFileSync(RUNS_FILE, `${JSON.stringify({ ...summary, schema: SCHEMA })}\n`, 'utf8');
  const runs: RunSummary[] = fs.existsSync(RUNS_FILE)
    ? fs.readFileSync(RUNS_FILE, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as RunSummary & { schema?: number }).filter((r) => r.engine === engine && r.pool === poolFp && r.schema === SCHEMA)
    : [];
  writeLearnings(ledger.all.filter((r) => r.phase === 'screen'), runs);

  // 5. Report
  const lines: string[] = [];
  const row = (s: Scored, i: number): string => {
    const t = s.verify!;
    return `| ${i + 1} | ${pct(rate(t.victory, t.runs))} | ${pct(rate(t.edgeDraw, t.runs))} | ${pct(rate(t.deficitDraw, t.runs))} | ${pct(rate(t.defeat, t.runs))} | ${t.runs} | ${teamLine(s.team)} |`;
  };
  const head = '| Rank | Win | Advantage draw | Disadvantage draw | Loss | Battles | Team |';
  const sep = '| --- | --- | --- | --- | --- | --- | --- |';
  lines.push('# Team search report · your account');
  lines.push('');
  lines.push(`- Engine fingerprint: \`${engine}\` · Opponent set: \`${poolFp}\``);
  lines.push(`- Red level ${LEVEL}, matched to the opponents' level. Redness fixed at ${REDNESS}. Searched: strategems, weapons, free-point split.`);
  lines.push(`- Time limit ${BUDGET_S} s; actual run ${wall.toFixed(1)} s`);
  lines.push(`- Throughput this run: ${battlesNow.toLocaleString('en-US')} battles in ${(simMs / 1000).toFixed(1)} s of simulation ≈ ${throughput.toFixed(0)} battles/s`);
  lines.push(`- Account: ${heroes.length} usable heroes, ${skills.length} equippable strategems, ${treasures.length} owned weapons`);
  lines.push(`- Screening: ${screenedNow} new teams (${COARSE_RUNS} battles per opponent). Ledger already held ${priorScreens}; skipped ${skippedFromLedger} repeat samples.`);
  lines.push(`- Verification: ${verifiedNow} teams (up to ${VERIFY_RUNS} battles per opponent, within the cap)${truncated ? '. Time ran out; some teams were not verified.' : '.'}`);
  if (gated) {
    const allowed = promoDone['top-ten'] + promoDone['near-leader'] + promoDone['new-tweak'];
    const held = promoDone['family-limit'] + promoDone.held;
    lines.push(`- Promotion gate (deep runs ≥ ${DEEP_RUNS}): ${allowed} promotions allowed (top ten ${promoDone['top-ten']}, near family best ${promoDone['near-leader']}, new weapon or stat split ${promoDone['new-tweak']}); ${held} held back (family limit ${promoDone['family-limit']}, not competitive ${promoDone.held}). Screening and first verification are not gated.`);
  }
  lines.push(`- Cap: ${CAP_BATTLES.toLocaleString('en-US')} battles per composition (screen + verify). ${saturatedKeys} compositions are at or above the cap and were not screened or verified again; ${capSkipped} verification candidates were skipped for the cap.`);
  lines.push(`- Ledger integrity: ${ledger.duplicateScreens} duplicate screening records found (should be 0).`);
  const earlierBests = runs.slice(0, -1).map((r) => r.bestWin).filter((x): x is number => x != null);
  const earlierBest = earlierBests.length > 0 ? Math.max(...earlierBests) : null;
  const thisBest = summary.bestWin;
  lines.push(`- Learning check: best win this run ${thisBest == null ? '-' : pct(thisBest)}; best of ${earlierBests.length} earlier run(s) ${earlierBest == null ? '-' : pct(earlierBest)}. (The best-of value rises with sample count, so read the next line first.)`);
  const earlierMedians = runs.slice(0, -1).map((r) => r.medianWin).filter((x): x is number => x != null);
  const earlierMedian = median(earlierMedians);
  const thisMedian = median(screenWinsNow);
  lines.push(`- Learning check (fair): median screen win of this run's new teams ${thisMedian == null ? '-' : pct(thisMedian)}; median of earlier runs' medians ${earlierMedian == null ? '-' : pct(earlierMedian)} (${earlierMedians.length} run(s) with a median recorded).`);
  const screenRecs = ledger.all.filter((r) => r.phase === 'screen');
  const heroScreens = new Map<string, number>();
  const skillScreens = new Map<string, number>();
  for (const r of screenRecs) {
    for (const s of r.team) {
      heroScreens.set(s.heroId, (heroScreens.get(s.heroId) ?? 0) + 1);
      for (const id of s.skillIds) skillScreens.set(id, (skillScreens.get(id) ?? 0) + 1);
    }
  }
  const covered = (m: Map<string, number>, ids: string[], min: number): number => ids.filter((id) => (m.get(id) ?? 0) >= min).length;
  lines.push(`- Coverage (all screened teams in this ledger): heroes screened at least once ${covered(heroScreens, heroes, 1)} of ${heroes.length}, at least 5 times ${covered(heroScreens, heroes, 5)}; strategems at least once ${covered(skillScreens, skills, 1)} of ${skills.length}, at least 5 times ${covered(skillScreens, skills, 5)}.`);
  const bestScreenWin = (pred: (r: LedgerRecord) => boolean): number | null => {
    const wins = screenRecs.filter(pred).map((r) => rate(r.tally.victory, r.tally.runs));
    return wins.length > 0 ? Math.max(...wins) : null;
  };
  const bestRandom = bestScreenWin((r) => (r.origin ?? 'random') === 'random');
  const bestSeeded = bestScreenWin((r) => r.origin === 'preset' || r.origin === 'mutant');
  const floorRows = [...scored.values()].filter((s) => presetKeys.has(s.key) && s.verify && s.verifyRuns > 0);
  const floorBest = floorRows.length ? floorRows.sort((a, b) => compareRank(b.verify!, a.verify!))[0] : null;
  lines.push(`- Floor (best preset as-is, verified): ${floorBest ? `${pct(rate(floorBest.verify!.victory, floorBest.verify!.runs))} at ${floorBest.verifyRuns} battles per opponent` : 'not verified yet'}. Best team this run: ${best ? pct(rate(best.victory, best.runs)) : '-'}.`);
  lines.push(`- Presets: ${seeds.length} loaded${SEEDS_PATH ? ` from \`${SEEDS_PATH}\`` : ' (no --seeds file)'}. Best screen win: random ${bestRandom == null ? '-' : pct(bestRandom)}, preset or mutant ${bestSeeded == null ? '-' : pct(bestSeeded)}.`);
  lines.push('');
  lines.push('## Presets and their mutants');
  lines.push('');
  if (seeds.length === 0) {
    lines.push('No presets used this run. Pass `--seeds <file>` to start from the operator\'s presets.');
  } else {
    lines.push('| Preset | Preset win (screen) | Mutants screened | Best mutant win (screen) | Best mutant |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const seed of seeds) {
      const own = ledger.screen.get(teamKey(seed.team));
      const mutants = screenRecs.filter((r) => r.origin === 'mutant' && r.seedName === seed.name);
      const best = mutants.map((r) => ({ r, t: r.tally })).sort((a, b) => compareRank(b.t, a.t))[0];
      lines.push(
        `| ${seed.name} | ${own ? pct(rate(own.tally.victory, own.tally.runs)) : 'not screened yet'} | ${mutants.length} | ${best ? pct(rate(best.t.victory, best.t.runs)) : '-'} | ${best ? teamLine(best.r.team) : '-'} |`
      );
    }
  }
  if (seedNotes.length > 0) {
    lines.push('');
    lines.push('Preset notes:');
    for (const note of seedNotes) lines.push(`- ${note}`);
  }
  lines.push('');
  lines.push('## Hypotheses');
  lines.push('');
  if (hyps.length === 0) {
    lines.push('No hypotheses used this run. Pass `--hypotheses <file>` to test specific pairs directly.');
  } else {
    lines.push(`Sampled with share ${pct(HYPOTHESIS_SHARE)} of new screens, whether or not the pair is confirmed. Results are screen-depth only; the best team of each hypothesis is verified early.`);
    lines.push('');
    lines.push('| Hypothesis | Teams screened | Mean screen win | Best screen win | Best team |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const hyp of hyps) {
      const recs = screenRecs.filter((r) => r.hypothesisId === hyp.id);
      const wins = recs.map((r) => rate(r.tally.victory, r.tally.runs));
      const top1 = recs.map((r) => ({ r, t: r.tally })).sort((a, b) => compareRank(b.t, a.t))[0];
      lines.push(
        `| ${hyp.label} | ${recs.length} | ${wins.length ? pct(wins.reduce((a, b) => a + b, 0) / wins.length) : '-'} | ${top1 ? pct(rate(top1.t.victory, top1.t.runs)) : '-'} | ${top1 ? teamLine(top1.r.team) : '-'} |`
      );
    }
  }
  if (hypNotes.length > 0) {
    lines.push('');
    lines.push('Hypothesis notes:');
    for (const note of hypNotes) lines.push(`- ${note}`);
  }
  lines.push('');
  lines.push(`## Top ${top.length} teams (strategems, weapons and heroes may overlap)`);
  lines.push('');
  lines.push(head);
  lines.push(sep);
  top.forEach((s, i) => lines.push(row(s, i)));
  lines.push('');
  lines.push(`> Ranking: win rate → advantage-draw rate → disadvantage-draw rate → loss rate (lower loss is better). Opponent set: ${opps.length} Team meta teams, ${VERIFY_RUNS} battles each; all figures come from the engine. Learnings: \`.eval-ledger/learnings.md\`.`);
  const report = lines.join('\n');
  fs.writeFileSync(REPORT_FILE, report, 'utf8');

  console.log(report);
  console.log(`\nReport written to ${REPORT_FILE}`);
}

main();
