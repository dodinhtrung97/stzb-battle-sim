/**
 * 不动如山（郝昭主战法）机制契约 —— 2026-12 平衡调整后的口径：
 *
 *   ① 「战斗中全属性提高 100」：准备阶段抢先结算一次（`prepFirst`），**不看速度**，先于其他单位的
 *      battle_start 被动；持续至战斗结束（duration 999），不会在回合中途过期。
 *   ② 「行动时移除所有有害效果」：每回合**自身行动时**（`roundStartRepeat`，行动阶段、主动/普攻之前）
 *      结算，且仅在自身位于中军 / 前锋时生效；大营不移除。
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { runBattle } from '../src/engine/combat';
import { actUnit, inflictStatus, type CombatContext } from '../src/engine/action';
import { Rng } from '../src/engine/rng';
import { SKILL_REGISTRY } from '../src/data/skills';
import { initHeroDB, HERO_REGISTRY, level40 } from '../src/data/heroes';
import type { BattleEvent, General, Position, Skill, UnitState } from '../src/engine/types';

beforeAll(async () => {
  await initHeroDB();
});

const HAO = 'h475'; // 郝昭

function hao(position: Position, over: Partial<General> = {}): General {
  return {
    ...level40(HERO_REGISTRY[HAO] as General),
    position,
    ...over,
  } as General;
}

function dummy(id: string, position: Position, over: Partial<General> = {}): General {
  return {
    ...level40(HERO_REGISTRY[HAO] as General),
    id,
    name: id,
    position,
    passiveSkillIds: [],
    activeSkillIds: [],
    commandSkillIds: [],
    ...over,
  } as General;
}

describe('不动如山：数据口径', () => {
  it('准备阶段抢先 + 全程持续 + 行动时移除有害效果（条件为中军/前锋）', () => {
    const s = SKILL_REGISTRY['budong_rushan'];
    expect(s.type).toBe('passive');
    if (s.type !== 'passive') return;
    expect(s.timing).toBe('battle_start');
    expect(s.prepFirst).toBe(true);
    for (const out of s.output) {
      expect(out.kind).toBe('inflict_status');
      if (out.kind === 'inflict_status' && !Array.isArray(out.status) && 'duration' in out.status) {
        expect(out.status.duration).toBe(999);
      }
    }
    expect(s.roundStartRepeat).toBeDefined();
    const cond = s.roundStartRepeat!.output[0];
    expect(cond.kind).toBe('conditional');
    if (cond.kind === 'conditional') {
      expect(cond.require?.casterPositions).toEqual(['前锋', '中军']);
    }
  });
});

describe('不动如山：准备阶段抢先（不看速度）', () => {
  it('郝昭即使速度最慢，全属性增益仍先于快速敌将的 battle_start 被动结算', () => {
    // 百战精兵（battle_start 被动）挂在速度极快的敌将身上，正常情况下它会先于慢速的郝昭结算
    expect((SKILL_REGISTRY['baizhan_jingbing'] as Skill).type).toBe('passive');
    const slowHao = hao('大营', { speed: 1 } as Partial<General>);
    const fastEnemy = dummy('fast', '大营', {
      speed: 999,
      passiveSkillIds: ['baizhan_jingbing'],
    } as Partial<General>);
    const rep = runBattle({
      seed: 11,
      maxRounds: 1,
      facilities: false,
      myTeam: [slowHao],
      enemyTeam: [fastEnemy, dummy('e2', '中军'), dummy('e3', '前锋')],
    } as Parameters<typeof runBattle>[0]);
    const ev = rep.events as BattleEvent[];
    const prepEnd = ev.findIndex((e) => e.type === 'preparation_end');
    const firstBudong = ev.findIndex((e) => e.type === 'skill_cast' && e.skillId === 'budong_rushan');
    const firstOther = ev.findIndex((e) => e.type === 'skill_cast' && e.skillId === 'baizhan_jingbing');
    expect(firstBudong).toBeGreaterThan(-1);
    expect(firstOther).toBeGreaterThan(-1);
    expect(firstBudong).toBeLessThan(firstOther);
    expect(firstBudong).toBeLessThan(prepEnd);
    // 战报按 prep_phase 分段渲染（troop 段不展示）：抢先增益必须落在「战法」段，否则页面上看不见
    const lastMarker = ev.slice(0, firstBudong).filter((e) => e.type === 'prep_phase').pop();
    expect(lastMarker).toEqual({ type: 'prep_phase', phase: 'skill' });
  });

  it('全属性增益在准备阶段挂上，并且整场不因回合推进而过期（持续至战斗结束）', () => {
    const rep = runBattle({
      seed: 5,
      maxRounds: 4,
      facilities: false,
      myTeam: [hao('中军')],
      enemyTeam: [dummy('e1', '大营'), dummy('e2', '中军'), dummy('e3', '前锋')],
    } as Parameters<typeof runBattle>[0]);
    const ev = rep.events as BattleEvent[];
    const prepEnd = ev.findIndex((e) => e.type === 'preparation_end');
    const inflicted = ev.filter(
      (e): e is Extract<BattleEvent, { type: 'status_inflicted' }> =>
        e.type === 'status_inflicted' && e.unitId === HAO && ['attack_buff', 'defense_buff', 'strategy_buff', 'speed_buff'].includes(e.statusType)
    );
    expect(inflicted.length).toBeGreaterThanOrEqual(4);
    for (const e of inflicted) expect(ev.indexOf(e)).toBeLessThan(prepEnd);
    const expired = ev.filter(
      (e) => e.type === 'status_expired' && e.unitId === HAO && ['attack_buff', 'defense_buff', 'strategy_buff'].includes(e.statusType)
    );
    expect(expired).toHaveLength(0);
  });
});

describe('不动如山：行动时移除有害效果（仅中军 / 前锋）', () => {
  function ctxWith(position: Position): { ctx: CombatContext; me: UnitState } {
    const g = hao(position);
    const me: UnitState = {
      general: g, side: 'my', troops: g.maxTroops, wounded: 0, totalDead: 0, alive: true, statuses: [], preparations: [],
    };
    const foes: UnitState[] = (['大营', '中军', '前锋'] as Position[]).map((p, i) => {
      const f = dummy(`e${i}`, p);
      return { general: f, side: 'enemy' as const, troops: f.maxTroops, wounded: 0, totalDead: 0, alive: true, statuses: [], preparations: [] };
    });
    const ctx: CombatContext = {
      rng: new Rng(3),
      myTeam: [me],
      enemyTeam: foes,
      events: [],
      skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY)),
      lockedCommands: [],
      stackBuffs: [],
      currentRound: 2,
    };
    return { ctx, me };
  }

  function cleansedOnAct(position: Position): number {
    const { ctx, me } = ctxWith(position);
    // 身上挂一条有害效果（怯战，持续 2 回合）
    inflictStatus(ctx, me, { type: 'cowardice', duration: 2 }, 'command', 'probe');
    actUnit(ctx, me);
    return ctx.events.filter(
      (e) => e.type === 'status_expired' && e.unitId === HAO && e.statusType === 'cowardice'
    ).length;
  }

  it('中军行动时移除有害效果', () => {
    expect(cleansedOnAct('中军')).toBeGreaterThan(0);
  });

  it('前锋行动时移除有害效果', () => {
    expect(cleansedOnAct('前锋')).toBeGreaterThan(0);
  });

  it('大营行动时不移除有害效果', () => {
    expect(cleansedOnAct('大营')).toBe(0);
  });
});
