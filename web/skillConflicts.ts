/**
 * Skill conflicts inside one team, shown as a row on each slot card.
 *
 * The team plays short battles on the real engine against sparring units without skills, and the
 * `clash` data of its `status_conflict` events is collected. Conflict rules therefore live only in the engine.
 */
import { runBattle } from '../src/engine/combat';
import type { General, StatusClash, StatusType } from '../src/engine/types';
import { statusVi } from '../src/localization';
import { displayHeroName, displaySkillName } from './displayNames';
import { t, tf } from './i18n';

/** Battles per analysis: enough for a 30% active skill to meet its rival at least once. */
export const CONFLICT_RUNS = 24;
const SPARRING_TROOPS = 1_000_000;
const CACHE_LIMIT = 16;

/** One effect of `loserId` that does not apply because of `winnerId`. */
export interface ConflictEffect {
  winnerId: string;
  loserId: string;
  statusType: StatusType;
  direction?: StatusClash['direction'];
  negative: boolean;
  outcome: StatusClash['outcome'];
  /** Names of the units the clash happened on; empty when it was on the enemy side. */
  allies: string[];
  onEnemies: boolean;
  /** Share of simulated battles with this clash, 0–1. */
  frequency: number;
}

/** Every clash between two skills, in either direction. */
export interface SkillConflict {
  skillIds: [string, string];
  /** Unit ids carrying either skill. */
  carrierIds: string[];
  effects: ConflictEffect[];
}

const skillIdsOf = (g: General): string[] => [
  ...g.commandSkillIds,
  ...g.passiveSkillIds,
  ...g.activeSkillIds,
  ...g.pursuitSkillIds,
];

function sparringTeam(): General[] {
  return (['大营', '中军', '前锋'] as const).map((position) => ({
    id: `sparring-${position}`,
    name: position,
    rarity: '5星',
    cost: 3,
    faction: '群',
    tags: [],
    mutualExclusionGroup: null,
    troopType: 'archer',
    position,
    attack: 80,
    defense: 80,
    strategy: 80,
    speed: 50,
    attackRange: 3,
    maxTroops: SPARRING_TROOPS,
    mainSkillName: '',
    skillDesc: '',
    activeSkillIds: [],
    passiveSkillIds: [],
    commandSkillIds: [],
    pursuitSkillIds: [],
    morale: 100,
  }));
}

/** Simulates the team and returns its conflicts, most frequent first. Deterministic for a given team. */
export function findSkillConflicts(team: General[], runs = CONFLICT_RUNS): SkillConflict[] {
  const carriers = new Map<string, string[]>();
  for (const g of team) for (const id of skillIdsOf(g)) carriers.set(id, [...(carriers.get(id) ?? []), g.id]);
  if (carriers.size < 2) return [];

  const allyNames = new Map(team.map((g) => [g.id, displayHeroName(g.name)]));
  const effects = new Map<string, ConflictEffect & { seeds: Set<number> }>();

  for (let seed = 1; seed <= runs; seed++) {
    const report = runBattle({ myTeam: team.map((g) => ({ ...g })), enemyTeam: sparringTeam(), seed, maxRounds: 8 });
    for (const ev of report.events) {
      if (ev.type !== 'status_conflict' || !ev.clash) continue;
      const { incomingSkillId, existingSkillIds, outcome, direction, negative = false } = ev.clash;
      for (const existing of existingSkillIds) {
        if (!carriers.has(incomingSkillId) || !carriers.has(existing)) continue;
        const [winnerId, loserId] = outcome === 'replaced' ? [incomingSkillId, existing] : [existing, incomingSkillId];
        const key = [winnerId, loserId, ev.statusType, direction, negative, outcome].join('|');
        const effect = effects.get(key) ?? {
          winnerId, loserId, statusType: ev.statusType, direction, negative, outcome,
          allies: [], onEnemies: false, frequency: 0, seeds: new Set<number>(),
        };
        const ally = allyNames.get(ev.unitId);
        if (!ally) effect.onEnemies = true;
        else if (!effect.allies.includes(ally)) effect.allies.push(ally);
        effect.seeds.add(seed);
        effects.set(key, effect);
      }
    }
  }

  const pairs = new Map<string, SkillConflict>();
  for (const { seeds, ...effect } of effects.values()) {
    const skillIds = [effect.winnerId, effect.loserId].sort() as [string, string];
    const pair = pairs.get(skillIds.join('|')) ?? {
      skillIds,
      carrierIds: [...new Set(skillIds.flatMap((id) => carriers.get(id) ?? []))],
      effects: [],
    };
    pair.effects.push({ ...effect, frequency: seeds.size / runs });
    pairs.set(skillIds.join('|'), pair);
  }
  const peak = (c: SkillConflict) => Math.max(...c.effects.map((e) => e.frequency));
  for (const pair of pairs.values()) pair.effects.sort((a, b) => b.frequency - a.frequency);
  return [...pairs.values()].sort((a, b) => peak(b) - peak(a));
}

const STAT_LABEL_KEYS: Partial<Record<StatusType, string>> = {
  attack_buff: '攻击',
  defense_buff: '防御',
  strategy_buff: '谋略',
  speed_buff: '速度',
};

function effectLabel(e: ConflictEffect): string {
  const stat = STAT_LABEL_KEYS[e.statusType];
  if (stat) return tf(e.negative ? 'conflict.stat_down' : 'conflict.stat_up', t(stat));
  if (e.statusType === 'damage_boost') {
    return t(`conflict.damage_${e.direction ?? 'taken'}_${e.negative ? 'down' : 'up'}`);
  }
  if (e.statusType === 'damage_reduce') return t('conflict.damage_taken_down');
  return statusVi(e.statusType) ?? e.statusType;
}

/** Plain-text explanation of one conflict, used as the hover text. */
export function conflictDetail(conflict: SkillConflict): string {
  const name = (id: string) => `【${displaySkillName(id)}】`;
  const blocks = conflict.effects.map((e) => {
    const targets = [...e.allies, ...(e.onEnemies ? [t('conflict.enemies')] : [])].join(', ');
    return [
      tf('conflict.effect', effectLabel(e)),
      tf(`conflict.outcome_${e.outcome}`, name(e.winnerId), name(e.loserId)),
      tf('conflict.targets', targets),
      e.frequency === 1 ? t('conflict.always') : tf('conflict.sometimes', Math.max(1, Math.round(e.frequency * 100))),
    ].join('\n');
  });
  return [conflict.skillIds.map(name).join(' ✕ '), ...blocks, t('conflict.only_these')].join('\n\n');
}

function conflictRow(conflicts: SkillConflict[]): HTMLElement {
  const row = document.createElement('div');
  row.className = 'sb-row conflict';
  row.title = conflicts.map(conflictDetail).join('\n\n————\n\n');
  const tag = document.createElement('span');
  tag.className = 'sb-tag';
  tag.textContent = t('conflict.tag');
  row.appendChild(tag);
  for (const conflict of conflicts) {
    const pair = document.createElement('span');
    pair.className = 'sb-name';
    pair.textContent = conflict.skillIds.map((id) => displaySkillName(id)).join(' ✕ ');
    pair.title = conflictDetail(conflict);
    row.appendChild(pair);
  }
  return row;
}

function paintConflicts(slotsBox: HTMLElement, bySlot: Array<General | null>, conflicts: SkillConflict[]): void {
  bySlot.forEach((g, i) => {
    const own = g ? conflicts.filter((c) => c.carrierIds.includes(g.id)) : [];
    const meta = slotsBox.children[i]?.querySelector('.slot-meta');
    if (own.length === 0 || !meta) return;
    let box = meta.parentElement!.querySelector('.slot-buffs');
    if (!box) {
      box = document.createElement('div');
      box.className = 'slot-buffs';
      meta.after(box);
    }
    box.prepend(conflictRow(own));
  });
}

const cache = new Map<string, SkillConflict[]>();

/**
 * Adds the conflict row to the slot cards in `slotsBox`; `bySlot` is aligned with its children.
 * A team seen before is painted at once, a new one after the current render so editing stays responsive.
 */
export function attachConflictRows(slotsBox: HTMLElement, bySlot: Array<General | null>): void {
  const team = bySlot.filter((g): g is General => g !== null);
  const key = JSON.stringify(team);
  const cached = cache.get(key);
  if (cached) {
    paintConflicts(slotsBox, bySlot, cached);
    return;
  }
  setTimeout(() => {
    if (!slotsBox.isConnected) return;
    const conflicts = cache.get(key) ?? findSkillConflicts(team);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    cache.set(key, conflicts);
    paintConflicts(slotsBox, bySlot, conflicts);
  }, 0);
}
