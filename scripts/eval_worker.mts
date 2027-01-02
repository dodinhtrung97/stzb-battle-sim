/** Worker for scripts/eval_evolve.mts: plays one team against every opponent and returns the tally. */
import { parentPort } from 'node:worker_threads';
import type { General, TreasureLoadout } from '../src/engine/types';
import type { ChenshouLoadout } from '../src/data/chenshouFeatures';
import { buildGeneral, getHeroById } from '../web/heroes';
import { displayHeroName } from '../web/displayNames';
import { generalsOf } from '../web/teamConfig';
import { loadHotPresets } from '../web/hotPresets';
import { presetToViewCfg } from '../web/opponentPool';
import { simulateWinRate } from '../web/winRate';
import { STATS, drawValue, emptyTally, type Tally, type Team } from './eval_lines.mts';

export const REDNESS = 0;
export const MORALE = 120;
const POSITIONS: General['position'][] = ['大营', '中军', '前锋'];

export interface Opponent { id: string; label: string; general: General[] }

export function loadOpponents(): Opponent[] {
  const out: Opponent[] = [];
  for (const preset of loadHotPresets()) {
    const cfg = presetToViewCfg(preset);
    if (!cfg) continue;
    const general = generalsOf(cfg, cfg.morale ?? MORALE);
    if (general.length < 3) continue;
    out.push({ id: preset.id, label: preset.slots.map((s) => displayHeroName(getHeroById(s.heroId ?? '')?.name ?? '?')).join(' · '), general });
  }
  return out;
}

/** Our level must equal the enemy level; a mixed opponent set cannot be matched. */
export function matchedLevel(opps: Opponent[]): number {
  const levels = new Set(opps.flatMap((o) => o.general.map((g) => g.level ?? 40)));
  if (levels.size !== 1) throw new Error(`Opponent levels are mixed (${[...levels].join(', ')}); a single red level cannot match them all.`);
  return [...levels][0];
}

/** Trần Thọ effect as text and back; the third part is an alliance or a split of points over the four stats */
export function featureText(c: ChenshouLoadout | null | undefined): string {
  if (!c) return '';
  const extra = c.faction ?? (c.alloc ? STATS.map((k) => c.alloc![k]).join('.') : undefined);
  return [c.featureId, c.value, ...(extra === undefined ? [] : [extra])].join('~');
}
export function featureLoadout(text: string): ChenshouLoadout | undefined {
  if (!text) return undefined;
  const [featureId, value, extra] = text.split('~');
  const base = { featureId, value: Number(value) };
  if (extra === undefined) return base;
  if (!extra.includes('.')) return { ...base, faction: extra };
  const n = extra.split('.').map(Number);
  return { ...base, alloc: { attack: n[0], defense: n[1], strategy: n[2], speed: n[3] } };
}

export function buildTeam(team: Team, level: number): General[] {
  return team.map((s, i) => {
    const [id, affix, value] = s.weapon.split('~');
    const treasure: TreasureLoadout | null = s.weapon === '-' ? null : { treasureId: Number(id), level: 10, ...(affix ? { affix: { name: affix, value: Number(value) } } : {}) };
    return buildGeneral(
      s.heroId, s.skillIds, s.free, POSITIONS[i], REDNESS, level, MORALE,
      (s.troop || undefined) as General['secondaryTroop'], (s.troop ? s.traits : undefined) as General['secondaryTraits'], treasure, featureLoadout(s.feature)
    );
  });
}

export interface Job { id: number; team: Team; runs: number; seed: number }
export interface JobResult { id: number; tally?: Tally; perOpponent?: number[]; /** Result points against each opponent */ results?: number[]; error?: string }

if (parentPort) {
  const port = parentPort;
  const opps = loadOpponents();
  const level = matchedLevel(opps);
  port.on('message', (job: Job) => {
    try {
      const mine = buildTeam(job.team, level);
      const tally = emptyTally();
      const perOpponent: number[] = [];
      const results: number[] = [];
      for (const opp of opps) {
        let drawn = 0;
        const s = simulateWinRate(mine, opp.general, {
          runs: job.runs,
          baseSeed: job.seed,
          onBattle: (b) => {
            if (b.decapWin || b.decapLoss) return;
            const value = drawValue(b.myLeft, b.enemyLeft);
            drawn += value;
            if (value > 0.5) tally.crippling! += 1;
            if (value < 0.5) tally.crippled! += 1;
          },
        });
        tally.drawPoints! += drawn;
        const lost = s.meanMyDead + s.meanEnemyDead;
        tally.runs += s.runs;
        tally.victory += s.victory;
        tally.edgeDraw += s.edgeDraw;
        tally.deficitDraw += s.deficitDraw;
        tally.defeat += s.defeat;
        tally.share += (lost > 0 ? s.meanEnemyDead / lost : 0) * s.runs;
        perOpponent.push(s.victory);
        results.push(s.victory + drawn);
      }
      port.postMessage({ id: job.id, tally, perOpponent, results } satisfies JobResult);
    } catch (e) {
      port.postMessage({ id: job.id, error: String(e) } satisfies JobResult);
    }
  });
}
