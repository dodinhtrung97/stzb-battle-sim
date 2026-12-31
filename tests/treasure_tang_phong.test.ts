/**
 * 宝物词条【藏锋】（tang_phong，锻造词条，无中文名）机制契约：
 *  「若本回合未进行普通攻击，下一回合首次普通攻击无视目标 v% 防御属性」（v 取玩家选定数值 10~30）。
 *  实现：`treasure.ts` ROUND_START_HOOKS.tang_phong 在回合开始武装（上一回合无普攻才武装）；
 *        `action.ts` dealAttack 记录普攻回合，并在本次普攻的防御结算时消耗武装。
 */
import { describe, it, expect } from 'vitest';
import { actUnit } from '../src/engine/action';
import type { CombatContext } from '../src/engine/action';
import type { General, Position, Skill, UnitState, BattleEvent } from '../src/engine/types';
import { Rng } from '../src/engine/rng';
import { triggerTreasureRoundStart } from '../src/engine/treasure';
import { SKILL_REGISTRY } from '../src/data/skills';

const TANG_PHONG_VALUE = 20;

function unit(id: string, position: Position, side: 'my' | 'enemy', affix = true): UnitState {
  const g: General = {
    id, name: id, rarity: '5星', cost: 3, faction: '吴', tags: [],
    mutualExclusionGroup: null, troopType: 'archer', position,
    attack: 100, defense: 100, strategy: 100, speed: 50, attackRange: 3, maxTroops: 10000,
    mainSkillName: '', skillDesc: '', activeSkillIds: [], passiveSkillIds: [],
    commandSkillIds: [], pursuitSkillIds: [], morale: 100,
    ...(affix ? { treasure: { treasureId: 1135, affix: { name: 'tang_phong', value: TANG_PHONG_VALUE } } } : {}),
  } as General;
  return {
    general: g, side, troops: g.maxTroops, wounded: 0, totalDead: 0,
    alive: true, statuses: [], preparations: [], hasActedThisRound: false,
  } as UnitState;
}

function makeCtx(attacker: UnitState, defender: UnitState, round: number, seed = 7): CombatContext {
  const my = attacker.side === 'my' ? [attacker] : [defender];
  const enemy = attacker.side === 'my' ? [defender] : [attacker];
  return {
    rng: new Rng(seed), myTeam: my, enemyTeam: enemy, events: [],
    skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY)),
    lockedCommands: [], stackBuffs: [], currentRound: round,
  } as unknown as CombatContext;
}

/** 本回合第一次普攻的伤害（同种子同队伍，唯一变量 = 是否武装） */
function firstBasicDamage(events: BattleEvent[]): number {
  const hit = events.find((e) => e.type === 'attack_hit');
  if (!hit || hit.type !== 'attack_hit') throw new Error('没有普攻命中事件');
  return hit.damage;
}

describe('宝物词条【藏锋】tang_phong：上一回合未普攻 → 本回合首次普攻无视 v% 防御', () => {
  it('第 1 回合没有「上一回合」，不武装', () => {
    const a = unit('a', '前锋', 'my');
    const d = unit('d', '前锋', 'enemy', false);
    const ctx = makeCtx(a, d, 1);
    triggerTreasureRoundStart(ctx);
    expect(ctx.armedBasicIgnore?.get('a') ?? 0).toBe(0);
  });

  it('第 2 回合开始：上一回合没有发起普攻 → 武装 v%', () => {
    const a = unit('a', '前锋', 'my');
    const d = unit('d', '前锋', 'enemy', false);
    const ctx = makeCtx(a, d, 2);
    triggerTreasureRoundStart(ctx);
    expect(ctx.armedBasicIgnore?.get('a')).toBeCloseTo(TANG_PHONG_VALUE / 100, 10);
  });

  it('第 2 回合开始：上一回合已普攻 → 不武装', () => {
    const a = unit('a', '前锋', 'my');
    const d = unit('d', '前锋', 'enemy', false);
    const ctx = makeCtx(a, d, 2);
    ctx.basicAttackRounds = new Map([['a', 1]]);
    triggerTreasureRoundStart(ctx);
    expect(ctx.armedBasicIgnore?.get('a') ?? 0).toBe(0);
  });

  it('重新武装会清掉旧武装：上回合没普攻、但本回合已武装，下一回合上上回合普攻过 → 不再武装', () => {
    const a = unit('a', '前锋', 'my');
    const d = unit('d', '前锋', 'enemy', false);
    const ctx = makeCtx(a, d, 3);
    ctx.armedBasicIgnore = new Map([['a', 0.2]]);
    ctx.basicAttackRounds = new Map([['a', 2]]);
    triggerTreasureRoundStart(ctx);
    expect(ctx.armedBasicIgnore.get('a') ?? 0).toBe(0);
  });

  it('端到端：武装的普攻伤害高于未武装的同种子普攻（防御 −20% 进攻防差）', () => {
    const attacker = unit('a', '前锋', 'my');
    const defender = unit('d', '前锋', 'enemy', false);
    const armedCtx = makeCtx(attacker, defender, 2);
    triggerTreasureRoundStart(armedCtx);
    actUnit(armedCtx, attacker);
    const armed = firstBasicDamage(armedCtx.events);

    const attacker2 = unit('a', '前锋', 'my', false);
    const defender2 = unit('d', '前锋', 'enemy', false);
    const plainCtx = makeCtx(attacker2, defender2, 2);
    actUnit(plainCtx, attacker2);
    const plain = firstBasicDamage(plainCtx.events);

    expect(armed).toBeGreaterThan(plain);
  });

  it('武装只覆盖一次普攻：第一次普攻消耗武装，第二次不再享受', () => {
    const attacker = unit('a', '前锋', 'my');
    const defender = unit('d', '前锋', 'enemy', false);
    const ctx = makeCtx(attacker, defender, 2);
    triggerTreasureRoundStart(ctx);
    actUnit(ctx, attacker);
    expect(ctx.armedBasicIgnore?.has('a')).toBe(false);
  });
});
