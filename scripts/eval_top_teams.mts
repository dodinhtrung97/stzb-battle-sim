/**
 * Team search for one account (execution engine of the skill eval-top-5-configurable-teams)
 * ---------------------------------------------------------------------------
 * Input: account JSON (the stzb_my_account value). Required: heroIds, skillIds.
 *   Optional: treasureIds (owned weapons), heroBuilds { [heroId]: { level, redness, freePoints } }.
 *   Missing builds default to level 40, redness 0, no free points.
 * Opponents: the 17 Team meta presets (web/data/hot_presets.json).
 * Process: sample teams (3 heroes, 2 strategems + optional weapon per hero) -> screen against
 *          all opponents -> re-verify the top teams with more battles -> pick 5 teams that share
 *          no strategem and no weapon (greedy, in rank order).
 * Learning: each run reads the ledger, biases sampling toward strategems / weapons that scored well
 *           (half the samples stay uniform so unexplored options still get tried), and rewrites
 *           .eval-ledger/learnings.md.
 * Ledger: .eval-ledger/ledger.jsonl. A team already screened under the same engine fingerprint and
 *         opponent set is never re-run. Changing the engine or the opponent set invalidates old records.
 * Ranking: win rate -> advantage-draw rate -> disadvantage-draw rate -> loss rate (lower is better).
 *          Lexicographic on purpose: no hand-tuned weights.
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
import { HEROES, HERO_RECORDS, getHeroById, buildGeneral } from '../web/heroes';
import { generalsOf, LEARNABLE_SKILL_IDS, type ViewCfg } from '../web/teamConfig';
import { loadHotPresets, hotVersion } from '../web/hotPresets';
import { presetToViewCfg } from '../web/opponentPool';
import { simulateWinRate, type WinRateStats } from '../web/winRate';
import { displayHeroName, displaySkillName } from '../web/displayNames';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const LEDGER_DIR = path.join(rootDir, '.eval-ledger');
const LEDGER_FILE = path.join(LEDGER_DIR, 'ledger.jsonl');
const RUNS_FILE = path.join(LEDGER_DIR, 'runs.jsonl');
const LEARNINGS_FILE = path.join(LEDGER_DIR, 'learnings.md');
const REPORT_FILE = path.join(LEDGER_DIR, 'last-report.md');
const SCHEMA = 2;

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

interface Build {
  level: number;
  redness: number;
  free: { attack: number; defense: number; strategy: number; speed: number };
}

interface Account {
  heroIds: string[];
  skillIds: string[];
  treasureIds: number[];
  builds: Record<string, Build>;
}

function readAccountFile(file: string): Account {
  if (!file) throw new Error('Missing --account <account.json> (the exported stzb_my_account value).');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
  const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const nums = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number).filter((x) => Number.isFinite(x)) : []);
  const builds: Record<string, Build> = {};
  const rawBuilds = (raw.heroBuilds ?? {}) as Record<string, Partial<Build>>;
  for (const [id, b] of Object.entries(rawBuilds)) {
    const f = (b.free ?? {}) as Partial<Build['free']>;
    builds[id] = {
      level: clamp(Number(b.level ?? 40), 40, 50),
      redness: clamp(Number(b.redness ?? 0), 0, 5),
      free: {
        attack: Number(f.attack ?? 0) || 0,
        defense: Number(f.defense ?? 0) || 0,
        strategy: Number(f.strategy ?? 0) || 0,
        speed: Number(f.speed ?? 0) || 0,
      },
    };
  }
  return {
    heroIds: [...new Set(strs(raw.heroIds))],
    skillIds: [...new Set(strs(raw.skillIds))],
    treasureIds: [...new Set(nums(raw.treasureIds))],
    builds,
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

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

interface Slot {
  heroId: string;
  skillIds: string[];
  treasureId: number | null;
}
type Team = Slot[];

function teamKey(team: Team): string {
  return team
    .map((s) => `${s.heroId}:${[...s.skillIds].sort().join('+')}:${s.treasureId ?? '-'}`)
    .join('|');
}

function buildTeam(team: Team, acc: Account): General[] {
  return team.map((s, i) => {
    const b = acc.builds[s.heroId];
    const treasure: TreasureLoadout | null = s.treasureId != null ? { treasureId: s.treasureId, level: 10 } : null;
    const g = buildGeneral(
      s.heroId,
      s.skillIds,
      b?.free ?? {},
      POSITIONS[i],
      b?.redness ?? 0,
      b?.level ?? 40,
      MORALE,
      undefined,
      undefined,
      treasure
    );
    if (!g) throw new Error(`Hero ${s.heroId} could not be built.`);
    return g;
  });
}

/** Weights from past results: unexplored options get 1, explored ones get a boost above or below average */
interface Stat {
  n: number;
  sum: number;
}
interface Learned {
  skill: Map<string, Stat>;
  treasure: Map<number, Stat>;
  globalMean: number;
}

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

function sampleTeam(rng: () => number, acc: Account, heroes: string[], skills: string[], treasures: number[], learned: Learned | null): Team | null {
  const guided = learned !== null && rng() > EXPLORE_SHARE;
  const skillW = (id: string): number => {
    const st = learned?.skill.get(id);
    if (!st || st.n === 0) return 1;
    return Math.max(0.05, 1 + (st.sum / st.n - learned!.globalMean) * 20);
  };
  const treasureW = (id: number): number => {
    const st = learned?.treasure.get(id);
    if (!st || st.n === 0) return 1;
    return Math.max(0.05, 1 + (st.sum / st.n - learned!.globalMean) * 20);
  };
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
        const cand = guided ? pickWeighted(rng, skills, skillW) : skills[Math.floor(rng() * skills.length)];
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
      return { heroId, skillIds: mine, treasureId };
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

/** Learned statistics from screening records of the current engine and opponent set */
function learnFrom(records: LedgerRecord[]): Learned | null {
  if (records.length === 0) return null;
  const skill = new Map<string, Stat>();
  const treasure = new Map<number, Stat>();
  let total = 0;
  for (const rec of records) {
    const s = learnScore(rec.tally);
    total += s;
    for (const slot of rec.team) {
      for (const id of slot.skillIds) {
        const st = skill.get(id) ?? { n: 0, sum: 0 };
        st.n += 1;
        st.sum += s;
        skill.set(id, st);
      }
      if (slot.treasureId != null) {
        const st = treasure.get(slot.treasureId) ?? { n: 0, sum: 0 };
        st.n += 1;
        st.sum += s;
        treasure.set(slot.treasureId, st);
      }
    }
  }
  return { skill, treasure, globalMean: total / records.length };
}

// ─── Recording learnings (English, Vietnamese game names) ───

interface RunSummary {
  ts: number;
  engine: string;
  pool: string;
  screened: number;
  skipped: number;
  verified: number;
  battles: number;
  throughput: number;
  bestKey: string | null;
  bestWin: number | null;
  bestLoss: number | null;
  truncated: boolean;
}

function writeLearnings(records: LedgerRecord[], runs: RunSummary[]): void {
  const skillRows = new Map<string, { n: number; win: number; loss: number; best: number }>();
  const treasureRows = new Map<number, { n: number; win: number; loss: number; best: number }>();
  for (const rec of records) {
    for (const slot of rec.team) {
      for (const id of slot.skillIds) {
        const r = skillRows.get(id) ?? { n: 0, win: 0, loss: 0, best: 0 };
        r.n += 1;
        r.win += rate(rec.tally.victory, rec.tally.runs);
        r.loss += rate(rec.tally.defeat, rec.tally.runs);
        r.best = Math.max(r.best, rate(rec.tally.victory, rec.tally.runs));
        skillRows.set(id, r);
      }
      if (slot.treasureId != null) {
        const r = treasureRows.get(slot.treasureId) ?? { n: 0, win: 0, loss: 0, best: 0 };
        r.n += 1;
        r.win += rate(rec.tally.victory, rec.tally.runs);
        r.loss += rate(rec.tally.defeat, rec.tally.runs);
        r.best = Math.max(r.best, rate(rec.tally.victory, rec.tally.runs));
        treasureRows.set(slot.treasureId, r);
      }
    }
  }
  const skillTable = [...skillRows.entries()]
    .map(([id, r]) => ({ name: displaySkillName(id), ...r }))
    .sort((a, b) => b.win / b.n - a.win / a.n);
  const treasureTable = [...treasureRows.entries()]
    .map(([id, r]) => ({ name: TREASURES_BY_ID[id] ? displayName(id) : String(id), ...r }))
    .sort((a, b) => b.win / b.n - a.win / a.n);

  const row = (name: string, r: { n: number; win: number; loss: number; best: number }): string =>
    `| ${name} | ${r.n} | ${pct(r.win / r.n)} | ${pct(r.loss / r.n)} | ${pct(r.best)} |`;
  const head = '| Name | Teams tried | Mean win | Mean loss | Best win |\n| --- | --- | --- | --- | --- |';

  const out: string[] = [];
  out.push('# Learnings · eval-top-5-configurable-teams');
  out.push('');
  out.push('Generated from `ledger.jsonl` by `scripts/eval_top_teams.mts`. Do not edit by hand.');
  out.push('Only records for the current engine fingerprint and opponent set are counted.');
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
  out.push('## Strategems (screening records)');
  out.push('');
  out.push(head);
  for (const r of skillTable.slice(0, 25)) out.push(row(r.name, r));
  out.push('');
  out.push('## Weapons (screening records)');
  out.push('');
  out.push(head);
  for (const r of treasureTable.slice(0, 25)) out.push(row(r.name, r));
  out.push('');
  out.push('## Notes');
  out.push('');
  out.push(`- Screening records under the current fingerprint: ${records.length}.`);
  out.push('- Half of all samples are guided by these tables; the other half stay uniform so untried options keep getting explored.');
  fs.writeFileSync(LEARNINGS_FILE, out.join('\n'), 'utf8');
}

function displayName(treasureId: number): string {
  const t = TREASURES_BY_ID[treasureId];
  return t ? `${t.name} (${treasureId})` : String(treasureId);
}

// ─── Team display (English structure, Vietnamese game names) ───

function teamLine(team: Team): string {
  return team
    .map((s) => {
      const h = getHeroById(s.heroId)!;
      const skills = s.skillIds.map((id) => displaySkillName(id)).join(' + ');
      const weapon = s.treasureId != null ? ` + ${displayName(s.treasureId)}` : '';
      return `${displayHeroName(h.name)} [${skills}${weapon}]`;
    })
    .join('  ·  ');
}

/** Greedy pick: rank order, skipping any team that shares a strategem or weapon with an earlier pick */
interface Scored {
  team: Team;
  key: string;
  screen: Tally;
  verify: Tally | null;
  verifyRuns: number;
}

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
    const team = sampleTeam(rng, acc, heroes, skills, treasures, learned);
    if (!team) continue;
    const key = teamKey(team);
    if (ledger.screen.has(key)) {
      skippedFromLedger += 1;
      continue;
    }
    if (scored.has(key)) continue;
    const myGen = buildTeam(team, acc);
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
    const myGen = buildTeam(s.team, acc);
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
    bestKey: ranked[0]?.key ?? null,
    bestWin: best ? rate(best.victory, best.runs) : null,
    bestLoss: best ? rate(best.defeat, best.runs) : null,
    truncated,
  };
  fs.mkdirSync(LEDGER_DIR, { recursive: true });
  fs.appendFileSync(RUNS_FILE, `${JSON.stringify(summary)}\n`, 'utf8');
  const runs: RunSummary[] = fs.existsSync(RUNS_FILE)
    ? fs.readFileSync(RUNS_FILE, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as RunSummary).filter((r) => r.engine === engine && r.pool === poolFp)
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
  lines.push(`- Time limit ${BUDGET_S} s; actual run ${wall.toFixed(1)} s`);
  lines.push(`- Throughput this run: ${battlesNow.toLocaleString('en-US')} battles in ${(simMs / 1000).toFixed(1)} s of simulation ≈ ${throughput.toFixed(0)} battles/s`);
  lines.push(`- Account: ${heroes.length} usable heroes, ${skills.length} equippable strategems, ${treasures.length} owned weapons`);
  lines.push(`- Screening: ${screenedNow} new teams (${COARSE_RUNS} battles per opponent). Ledger already held ${priorScreens}; skipped ${skippedFromLedger} repeat samples.`);
  lines.push(`- Verification: ${verifiedNow} teams (${VERIFY_RUNS} battles per opponent)${truncated ? '. Time ran out; some teams were not verified.' : '.'}`);
  lines.push(`- Ledger integrity: ${ledger.duplicateScreens} duplicate screening records found (should be 0).`);
  lines.push('');
  lines.push(`## Recommended: ${five.length} teams with no shared strategem or weapon`);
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
