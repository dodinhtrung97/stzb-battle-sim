/**
 * 宝物「济世」（Cứu Thế）触发范围：携带者的**主战法**每造成一次恢复，被恢复者获得一层「受到伤害降低」。
 * 其他恢复来源（指挥/被动的持续急救、每回合恢复）不触发。
 */
import { describe, it, expect } from 'vitest';
import { recoverTroops, type CombatContext } from '../src/engine/action';
import type { Position, Skill, UnitState } from '../src/engine/types';
import { Rng } from '../src/engine/rng';
import { SKILL_REGISTRY } from '../src/data/skills';

function unit(id: string, position: Position, troops = 5000): UnitState {
  return {
    general: {
      id, name: id, rarity: '5星', cost: 3, faction: '蜀', tags: [], mutualExclusionGroup: null,
      troopType: 'infantry', position, attack: 50, defense: 100, strategy: 80, speed: 50,
      attackRange: 2, maxTroops: 10000, mainSkillName: '', skillDesc: '', activeSkillIds: [],
      passiveSkillIds: [], commandSkillIds: [], pursuitSkillIds: [], morale: 100,
    },
    side: 'my', troops, alive: true, wounded: 0, totalDead: 0, statuses: [], preparations: [],
  };
}

function ctxWith(...units: UnitState[]): CombatContext {
  return {
    rng: new Rng(1), myTeam: units, enemyTeam: [], events: [],
    skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY)), lockedCommands: [], stackBuffs: [], currentRound: 1,
  };
}

function reductionOf(u: UnitState): number {
  return u.statuses.filter((s) => s.type === 'damage_reduce').reduce((a, s) => a + (s.type === 'damage_reduce' ? s.rate : 0), 0);
}

describe('济世：恢复触发范围', () => {
  it('主战法恢复 → 被恢复者获得伤害降低', () => {
    const healer = unit('healer', '中军');
    const target = unit('target', '前锋', 4000);
    healer.statuses.push({ type: 'heal_trigger_reduce', rate: 0.15, remaining: 999, appliedRound: 0, sourceSkillType: 'command', sourceSkillId: 'treasure:x' } as never);
    const ctx = ctxWith(healer, target);
    recoverTroops(ctx, target, 500, healer, true);
    expect(reductionOf(target)).toBeCloseTo(0.15);
  });

  it('非主战法恢复（默认参数）→ 不触发', () => {
    const healer = unit('healer', '中军');
    const target = unit('target', '前锋', 4000);
    healer.statuses.push({ type: 'heal_trigger_reduce', rate: 0.15, remaining: 999, appliedRound: 0, sourceSkillType: 'command', sourceSkillId: 'treasure:x' } as never);
    const ctx = ctxWith(healer, target);
    recoverTroops(ctx, target, 500, healer);
    expect(reductionOf(target)).toBe(0);
  });
});
