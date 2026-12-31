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
 *          -> screen against all opponents -> re-verify the top teams -> pick 5 teams that share no
 *          strategem and no weapon (greedy, in rank order).
 * Learning: each run reads the ledger and biases sampling toward strategems, weapons and stat
 *           splits that scored well. Half the samples stay uniform so untried options still get explored.
 *           Results are written to .eval-ledger/learnings.md.
 * Ledger: .eval-ledger/ledger.jsonl. A team already screened under the same engine fingerprint and
 *         opponent set is never re-run. Changing the engine or the opponent set invalidates old records.
 * Ranking: win rate -> advantage-draw rate -> disadvantage-draw rate -> loss rate (lower is better).
 *
 * Usage:
 *   npx tsx scripts/eval_top_teams.mts --account <account.json> [--budget 240]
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
const LEVEL = 40;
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
const SCREEN_SHARE = Number(arg('screen-share', '0.4'));
const EXPLORE_SHARE = Number(arg('explore', '0.5'));
const TEAMS_OUT = 5;
const TOP_LIST = 10;
const MORALE = 120;
const BASE_SEED = 20260922;
const SAMPLER_SEED = Number(arg('sampler-seed', '20261211'));
const POSITIONS: General['position'][] = ['大营', '中军', '前锋'];
const MAX_SAMPLE_TRIES = 200000;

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
  skill: Map<string, Stat>;
  treasure: Map<number, Stat>;
  /** Score of teams where this stat was the largest free-point allocation */
  dominant: Map<StatKey, Stat>;
  /** Residual moments per feature pair (see learnFrom) */
  pairs: Map<string, Moment>;
  globalMean: number;
}

/** Sums of residuals for one feature pair: n, Σr, Σr² */
interface Moment {
  n: number;
  sum: number;
  sumSq: number;
}

/** Pairs need this many teams before they can be called a synergy or used to bias sampling */
const PAIR_MIN_N = 8;
/** Pairs with at least this many teams are listed as candidates (not confirmed) */
const PAIR_LIST_MIN_N = 4;
/** Shrinkage prior: a pair's mean residual counts as n / (n + PAIR_PRIOR) of its observed value */
const PAIR_PRIOR = 10;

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

function sampleTeam(
  rng: () => number,
  heroes: string[],
  skills: string[],
  treasures: number[],
  learned: Learned | null
): Team | null {
  const guided = learned !== null && rng() > EXPLORE_SHARE;
  const skillW = (id: string): number => weightOf(learned?.skill.get(id), learned?.globalMean ?? 0);
  const treasureW = (id: number): number => weightOf(learned?.treasure.get(id), learned?.globalMean ?? 0);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const pool = [...heroes];
    const picked: string[] = [];
    const groups = new Set<string>();
    while (picked.length < 3 && pool.length > 0) {
      const id = pool.splice(Math.floor(rng() * pool.length), 1)[0];
      const group = getHeroById(id)?.mutualExclusionGroup ?? null;
      if (group && groups.has(group)) continue;
      if (group) groups.add(group);
      picked.push(id);
    }
    if (picked.length < 3) continue;

    const usedSkills = new Set<string>();
    const usedTreasures = new Set<number>();
    const team: Team = picked.map((heroId) => {
      const mine: string[] = [];
      let guard = 0;
      while (mine.length < 2 && guard < 200) {
        guard += 1;
        // The second strategem of a hero is biased toward confirmed partners of the first one
      const partner = mine[0];
      const cand = guided
        ? pickWeighted(rng, skills, (id) => skillW(id) * (partner ? pairFactor(learned, `skill:${partner}`, `skill:${id}`) : 1))
        : skills[Math.floor(rng() * skills.length)];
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
  mean: number;
  se: number;
  verdict: 'synergy' | 'anti-synergy' | 'candidate' | 'none';
}

function summarisePair(m: Moment): PairSummary {
  const mean = m.sum / m.n;
  const variance = m.n > 1 ? Math.max(0, (m.sumSq - (m.sum * m.sum) / m.n) / (m.n - 1)) : 0;
  const se = Math.sqrt(variance / m.n);
  let verdict: PairSummary['verdict'] = 'none';
  if (m.n >= PAIR_MIN_N && mean !== 0 && Math.abs(mean) >= 2 * se) verdict = mean > 0 ? 'synergy' : 'anti-synergy';
  else if (m.n >= PAIR_LIST_MIN_N) verdict = 'candidate';
  return { n: m.n, mean, se, verdict };
}

/** Sampling weight for a pair of features. 1 unless the pair has enough teams behind it. */
function pairFactor(learned: Learned | null, a: string, b: string): number {
  if (!learned) return 1;
  const key = a < b ? `${a}${PAIR_SEP}${b}` : `${b}${PAIR_SEP}${a}`;
  const m = learned.pairs.get(key);
  if (!m || m.n < PAIR_MIN_N) return 1;
  const shrunk = (m.sum / m.n) * (m.n / (m.n + PAIR_PRIOR));
  return Math.max(0.05, 1 + shrunk * 20);
}

function learnFrom(records: LedgerRecord[]): Learned | null {
  if (records.length === 0) return null;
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
    for (let a = 0; a < feats.length; a += 1) {
      for (let b = a + 1; b < feats.length; b += 1) {
        const key = `${feats[a]}${PAIR_SEP}${feats[b]}`;
        const m = pairs.get(key) ?? { n: 0, sum: 0, sumSq: 0 };
        m.n += 1;
        m.sum += residual;
        m.sumSq += residual * residual;
        pairs.set(key, m);
      }
    }
  });

  return { skill, treasure, dominant, pairs, globalMean };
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
  truncated: boolean;
}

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
  out.push('- Level is fixed at 40 and redness at 0. Free points are searched like strategems and weapons.');
  out.push('- Half of all samples are guided by these tables; the other half stay uniform so untried options keep getting explored.');
  out.push(`- A combination is called a synergy only with at least ${PAIR_MIN_N} teams and a mean residual at least twice its standard error. Smaller pairs are candidates and do not steer sampling.`);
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
      out.push('| Combination | Teams | Mean residual | ± standard error |');
      out.push('| --- | --- | --- | --- |');
      for (const r of list) out.push(`| ${r.label} | ${r.n} | ${(r.mean * 100).toFixed(2)} pts | ${(r.se * 100).toFixed(2)} pts |`);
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
      const weapon = s.treasureId != null ? ` + ${displayWeapon(s.treasureId)}` : '';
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

/** Greedy pick: rank order, skipping any team that shares a strategem or weapon with an earlier pick */
function pickDisjoint(sorted: Scored[], want: number): Scored[] {
  const chosen: Scored[] = [];
  const used = new Set<string>();
  for (const s of sorted) {
    const ids = s.team.flatMap((x) => [...x.skillIds, ...(x.treasureId != null ? [`w:${x.treasureId}`] : [])]);
    if (ids.some((id) => used.has(id))) continue;
    chosen.push(s);
    for (const id of ids) used.add(id);
    if (chosen.length >= want) break;
  }
  return chosen;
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
  const poolFp = `meta:${hotVersion()}|${opps.map((o) => o.id).join(',')}`;
  const engine = engineFingerprint();

  const ledger = readLedger(engine, poolFp);
  const priorScreens = ledger.screen.size;
  const learned = learnFrom([...ledger.screen.values()]);

  const rng = mulberry32(SAMPLER_SEED);
  const scored = new Map<string, Scored>();
  let screenedNow = 0;
  let skippedFromLedger = 0;
  let battlesNow = 0;
  let simMs = 0;
  let truncated = false;

  // 1. Screen: sample only teams the ledger does not already hold
  let tries = 0;
  while (Date.now() < screenDeadline && tries < MAX_SAMPLE_TRIES) {
    tries += 1;
    const team = sampleTeam(rng, heroes, skills, treasures, learned);
    if (!team) continue;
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
    const rec: LedgerRecord = { schema: SCHEMA, phase: 'screen', key, engine, pool: poolFp, team, runsPerOpponent: COARSE_RUNS, tally: r.tally, ts: Date.now() };
    appendLedger(rec);
    ledger.screen.set(key, rec);
    ledger.all.push(rec);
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
  const byScreen = [...scored.values()].sort((a, b) => compareRank(b.screen, a.screen));
  let verifiedNow = 0;
  for (const s of byScreen) {
    if (s.verify && s.verifyRuns >= VERIFY_RUNS) continue;
    if (Date.now() >= deadline) {
      truncated = true;
      break;
    }
    const myGen = buildTeam(s.team);
    const s0 = Date.now();
    const r = runVs(myGen, opps, VERIFY_RUNS, BASE_SEED + 1, deadline);
    simMs += Date.now() - s0;
    if (!r.complete) {
      truncated = true;
      break;
    }
    battlesNow += r.battles;
    const rec: LedgerRecord = { schema: SCHEMA, phase: 'verify', key: s.key, engine, pool: poolFp, team: s.team, runsPerOpponent: VERIFY_RUNS, tally: r.tally, ts: Date.now() };
    appendLedger(rec);
    s.verify = r.tally;
    s.verifyRuns = VERIFY_RUNS;
    verifiedNow += 1;
  }

  // 3. Rank and pick five teams with no shared strategem or weapon
  const ranked = [...scored.values()].filter((s) => s.verify && s.verifyRuns > 0).sort((a, b) => compareRank(b.verify!, a.verify!));
  const five = pickDisjoint(ranked, TEAMS_OUT);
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
  lines.push(`- Fixed: level ${LEVEL}, redness ${REDNESS}. Searched: strategems, weapons, free-point split.`);
  lines.push(`- Time limit ${BUDGET_S} s; actual run ${wall.toFixed(1)} s`);
  lines.push(`- Throughput this run: ${battlesNow.toLocaleString('en-US')} battles in ${(simMs / 1000).toFixed(1)} s of simulation ≈ ${throughput.toFixed(0)} battles/s`);
  lines.push(`- Account: ${heroes.length} usable heroes, ${skills.length} equippable strategems, ${treasures.length} owned weapons`);
  lines.push(`- Screening: ${screenedNow} new teams (${COARSE_RUNS} battles per opponent). Ledger already held ${priorScreens}; skipped ${skippedFromLedger} repeat samples.`);
  lines.push(`- Verification: ${verifiedNow} teams (${VERIFY_RUNS} battles per opponent)${truncated ? '. Time ran out; some teams were not verified.' : '.'}`);
  lines.push(`- Ledger integrity: ${ledger.duplicateScreens} duplicate screening records found (should be 0).`);
  const earlierBests = runs.slice(0, -1).map((r) => r.bestWin).filter((x): x is number => x != null);
  const earlierBest = earlierBests.length > 0 ? Math.max(...earlierBests) : null;
  const thisBest = summary.bestWin;
  lines.push(`- Learning check: best win this run ${thisBest == null ? '-' : pct(thisBest)}; best of ${earlierBests.length} earlier run(s) ${earlierBest == null ? '-' : pct(earlierBest)}.`);
  lines.push('');
  lines.push(`## Recommended: ${five.length} of ${TEAMS_OUT} teams with no shared strategem or weapon`);
  if (five.length < TEAMS_OUT) {
    lines.push('');
    lines.push(`Only ${five.length} disjoint teams could be built from the verified set. Each extra team needs 2 unused strategems per hero, so a small strategem pool or heavy overlap among the top teams limits the count. Run again with more time to verify more teams.`);
  }
  lines.push('');
  lines.push(head);
  lines.push(sep);
  five.forEach((s, i) => lines.push(row(s, i)));
  lines.push('');
  lines.push(`## Individual team ranking (top ${TOP_LIST}, strategems may repeat)`);
  lines.push('');
  lines.push(head);
  lines.push(sep);
  ranked.slice(0, TOP_LIST).forEach((s, i) => lines.push(row(s, i)));
  lines.push('');
  lines.push(`> Ranking: win rate → advantage-draw rate → disadvantage-draw rate → loss rate (lower loss is better). Opponent set: ${opps.length} Team meta teams, ${VERIFY_RUNS} battles each; all figures come from the engine. Learnings: \`.eval-ledger/learnings.md\`.`);
  const report = lines.join('\n');
  fs.writeFileSync(REPORT_FILE, report, 'utf8');

  console.log(report);
  console.log(`\nReport written to ${REPORT_FILE}`);
}

main();
