/**
 * 宝物【螣蛇】特效「豪纵」：主动武将主战法的战法距离+1。
 * 只认携带者的**主动主战法**；被动 / 指挥 / 追击主战法与装配的主动战法都不吃。
 * 前锋 → 敌方大营 = 距离 3，故用战法距离 2 判断 +1 有没有生效。
 */
import { describe, it, expect } from 'vitest';
import { actUnit, applyDamage, type CombatContext } from '../src/engine/action';
import { applyTreasureEffects } from '../src/engine/treasure';
import { mainActiveRangeOf, skillRangeOf } from '../src/engine/target';
import type { General, Position, Skill, UnitState } from '../src/engine/types';
import { SKILL_REGISTRY } from '../src/data/skills';
import { Rng } from '../src/engine/rng';

const TENGSHE = { treasureId: 1087, level: 10 };
const STRIKE = 'test_haozong_strike';
const COUNTER = 'test_haozong_counter';

function unit(id: string, position: Position, extra: Partial<General> = {}, side: 'my' | 'enemy' = 'my'): UnitState {
  const general: General = {
    id, name: id, rarity: '4星', cost: 1, faction: '汉', tags: [],
    mutualExclusionGroup: null, troopType: 'infantry', position,
    attack: 80, defense: 80, strategy: 80, speed: 50, attackRange: 0, maxTroops: 10000,
    mainSkillName: '', skillDesc: '', activeSkillIds: [], passiveSkillIds: [],
    commandSkillIds: [], pursuitSkillIds: [], morale: 100, ...extra,
  };
  return {
    general, side, troops: general.maxTroops, wounded: 0, totalDead: 0,
    alive: true, statuses: [], preparations: [], hasActedThisRound: false,
  };
}

/** 段级 targetMode 让伤害段自己重选目标，覆盖战法级与段级两条选敌路径 */
const strike = (segment: boolean): Skill => ({
  id: STRIKE, name: '试击', type: 'active', prepare: false, range: 2, triggerRate: 1,
  targetMode: 'group', groupCount: 3, targetSide: 'enemy', tags: ['damage'],
  output: [{ kind: 'physical_damage', rate: 100, ...(segment ? { targetMode: 'group', groupCount: 3 } : {}) }],
});

const counter: Skill = {
  id: COUNTER, name: '试反', type: 'passive', triggerRate: 1, timing: 'battle_start',
  range: 2, targetMode: 'self', tags: ['damage'],
  onHurt: { victim: 'self', applyTo: 'source', sourceMaxDistance: 2, output: [{ kind: 'physical_damage', rate: 120 }] },
  output: [],
};

function setup(general: Partial<General>, segment = false): { me: UnitState; ctx: CombatContext } {
  const me = unit('me', '前锋', general);
  const ctx: CombatContext = {
    rng: new Rng(1),
    myTeam: [me, unit('a1', '中军'), unit('a2', '大营')],
    enemyTeam: [unit('e1', '前锋', {}, 'enemy'), unit('e2', '中军', {}, 'enemy'), unit('e3', '大营', {}, 'enemy')],
    events: [],
    skills: new Map<string, Skill>([...Object.entries(SKILL_REGISTRY), [STRIKE, strike(segment)], [COUNTER, counter]]),
    lockedCommands: [], stackBuffs: [], currentRound: 1,
  };
  applyTreasureEffects(ctx, me);
  return { me, ctx };
}

const hitIds = (ctx: CombatContext): string[] =>
  [...new Set(ctx.events.flatMap((e) => (e.type === 'damage' && e.sourceId === 'me' ? [e.targetId] : [])))].sort();

describe('豪纵：只对主动主战法战法距离 +1', () => {
  it.each([false, true])('主动主战法：距离 2 → 3，打得到敌方大营（段级重选目标 = %s）', (segment) => {
    const { me, ctx } = setup({ mainSkillId: STRIKE, activeSkillIds: [STRIKE], treasure: TENGSHE }, segment);
    actUnit(ctx, me);
    expect(hitIds(ctx)).toEqual(['e1', 'e2', 'e3']);
  });

  it('对照：不带宝物时主动主战法仍是距离 2', () => {
    const { me, ctx } = setup({ mainSkillId: STRIKE, activeSkillIds: [STRIKE] });
    actUnit(ctx, me);
    expect(hitIds(ctx)).toEqual(['e1', 'e2']);
  });

  it.each([false, true])('装配的主动战法不吃加成（段级重选目标 = %s）', (segment) => {
    const { me, ctx } = setup({ mainSkillId: COUNTER, activeSkillIds: [STRIKE], treasure: TENGSHE }, segment);
    actUnit(ctx, me);
    expect(hitIds(ctx)).toEqual(['e1', 'e2']);
  });

  it('被动主战法不吃加成：距离 3 的伤害来源不触发反击，距离 2 照常', () => {
    const { me, ctx } = setup({ mainSkillId: COUNTER, passiveSkillIds: [COUNTER], treasure: TENGSHE });
    applyDamage(ctx, me, 500, ctx.enemyTeam[2], 'physical', 'skill');
    expect(hitIds(ctx)).toEqual([]);
    applyDamage(ctx, me, 500, ctx.enemyTeam[1], 'physical', 'skill');
    expect(hitIds(ctx)).toEqual(['e2']);
  });

  it('指挥 / 追击主战法不吃加成；全战法距离加成（合纵连横类）不受影响', () => {
    for (const id of ['weiwu_zhishi', 'nulang_fadi']) {
      const skill = SKILL_REGISTRY[id];
      const { me } = setup({ mainSkillId: id, treasure: TENGSHE });
      expect(['command', 'pursuit']).toContain(skill.type);
      expect(mainActiveRangeOf(me, skill)).toBe(skill.range);
      expect(skillRangeOf(me, skill.range)).toBe(skill.range);
    }
    const { me } = setup({ mainSkillId: STRIKE, treasure: TENGSHE });
    me.statuses.push({
      type: 'skill_range_buff', amount: 1, remaining: 999, appliedRound: 0,
      sourceSkillType: 'command', sourceSkillId: 'hezong_lianheng',
    });
    expect(skillRangeOf(me, 2)).toBe(3);
    expect(skillRangeOf(me, mainActiveRangeOf(me, strike(false)))).toBe(4);
  });
});
