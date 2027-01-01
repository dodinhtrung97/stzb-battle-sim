import { describe, expect, it } from 'vitest';
import { applyDamage, inflictStatus, type CombatContext } from '../src/engine/action';
import { runBattle } from '../src/engine/combat';
import { computeTroopBonuses } from '../src/engine/troopBonus';
import { Rng } from '../src/engine/rng';
import { SKILL_REGISTRY } from '../src/data/skills';
import type { General, Position, Skill, UnitState } from '../src/engine/types';

const TITLE = 'title:t293768';
const POSITIONS: Position[] = ['大营', '中军', '前锋'];

function general(id: string, position: Position): General {
  return {
    id, name: id, rarity: '5星', cost: 3, faction: '汉', tags: [],
    mutualExclusionGroup: null, troopType: 'infantry', position,
    attack: 100, defense: 100, strategy: 100, speed: 50, attackRange: 5, maxTroops: 10000,
    mainSkillName: '', skillDesc: '', activeSkillIds: [], passiveSkillIds: [],
    commandSkillIds: [], pursuitSkillIds: [], morale: 100,
  };
}
const team = (...ids: string[]): General[] => ids.map((id, i) => general(id, POSITIONS[i]));
const units = (gs: General[], side: 'my' | 'enemy'): UnitState[] =>
  gs.map((g) => ({
    general: g, side, troops: 5000, wounded: 4000, totalDead: 1000,
    alive: true, statuses: [], preparations: [], hasActedThisRound: false,
  }));

function setup(mine = ['h13', 'h19', 'h62'], foes = ['f1', 'f2', 'f3']) {
  const my = units(team(...mine), 'my');
  const enemy = units(team(...foes), 'enemy');
  const ctx: CombatContext = {
    rng: new Rng(7), myTeam: my, enemyTeam: enemy, events: [],
    skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY)),
    lockedCommands: [], stackBuffs: [], currentRound: 1,
    woundedMortality: { deathRate: 5, woundedDecayRate: 14 },
  };
  const heals = () => ctx.events.filter((e) => e.type === 'heal' && e.skillId === TITLE);
  return { ctx, my, enemy, heals };
}

describe('称号「驰马西凉」：造成伤害者按实际伤害的 10% 恢复', () => {
  it('攻击 / 策略 / 持续伤害都恢复，且只恢复造成伤害的那名武将', () => {
    const { ctx, my, enemy, heals } = setup();
    applyDamage(ctx, enemy[0], 1000, my[0], 'physical', 'basic');
    applyDamage(ctx, enemy[0], 1000, my[0], 'strategy', 'skill');
    applyDamage(ctx, enemy[0], 1000, my[0], 'strategy', 'skill', undefined, { dotType: 'burning' });
    expect(my.map((u) => u.troops)).toEqual([5300, 5000, 5000]);
    expect(my[0].wounded).toBe(3700);
    expect(heals()).toHaveLength(3);
  });

  it('按实际扣兵计算，溢出伤害不算', () => {
    const { ctx, my, enemy } = setup();
    enemy[0].troops = 200;
    applyDamage(ctx, enemy[0], 1000, my[0], 'physical', 'basic');
    expect(my[0].troops).toBe(5020);
  });

  it('围困 / 无伤兵 / 已阵亡 / 误伤友军时不恢复', () => {
    const a = setup();
    inflictStatus(a.ctx, a.my[0], { type: 'siege', duration: 2 }, 'active', 'x');
    applyDamage(a.ctx, a.enemy[0], 1000, a.my[0], 'physical', 'basic');
    expect(a.my[0].troops).toBe(5000);
    expect(a.ctx.events.some((e) => e.type === 'siege_blocked')).toBe(true);

    const b = setup();
    b.my[0].wounded = 0;
    b.my[1].alive = false;
    applyDamage(b.ctx, b.enemy[0], 1000, b.my[0], 'physical', 'basic');
    applyDamage(b.ctx, b.enemy[0], 1000, b.my[1], 'strategy', 'skill');
    applyDamage(b.ctx, b.my[0], 1000, b.my[2], 'physical', 'basic');
    expect(b.heals()).toHaveLength(0);
  });

  it('只对凑齐组合的一方生效，对方与未凑齐的队伍都没有', () => {
    const a = setup();
    applyDamage(a.ctx, a.my[0], 1000, a.enemy[0], 'physical', 'basic');
    expect(a.heals()).toHaveLength(0);
    const b = setup(['h13', 'h19', 'x']);
    applyDamage(b.ctx, b.enemy[0], 1000, b.my[0], 'physical', 'basic');
    expect(b.heals()).toHaveLength(0);
  });

  it('速度 +32 不变；整场战斗红蓝同阵容时双方都能触发', () => {
    const line = computeTroopBonuses(team('h13', 'h19', 'h62')).lines.find((l) => l.titleId === 't293768');
    expect(line?.bonuses).toEqual({ attack: 0, defense: 0, strategy: 0, speed: 32 });
    const report = runBattle({ myTeam: team('h13', 'h19', 'h62'), enemyTeam: team('h13', 'h19', 'h62'), seed: 1, maxRounds: 8 });
    const ids = report.events.flatMap((e) => (e.type === 'heal' && e.skillId === TITLE ? [e.sourceId] : []));
    expect(ids.some((id) => id.endsWith('#2'))).toBe(true);
    expect(ids.some((id) => !id.endsWith('#2'))).toBe(true);
  });
});
