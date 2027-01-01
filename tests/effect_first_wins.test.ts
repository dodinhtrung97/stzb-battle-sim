/**
 * 增减伤与四维属性冲突 = 先施加者生效（用户 2027-01-01 实机确认）：
 * 神兵天降 / 大赏三军 / 知己知彼 互相冲突；同队两条指挥减伤，速度高者先挂、后挂者冲突。
 */
import { describe, it, expect } from 'vitest';
import { inflictStatus, type CombatContext } from '../src/engine/action';
import type { CreateStatus, Skill, SkillType, Status, UnitState } from '../src/engine/types';
import { runBattle } from '../src/engine/combat';
import { Rng } from '../src/engine/rng';
import { SKILL_REGISTRY } from '../src/data/skills';

type Boost = Extract<Status, { type: 'damage_boost' }>;
type CreateBoost = Extract<CreateStatus, { type: 'damage_boost' }>;

function unit(): UnitState {
  return {
    general: {
      id: 'u', name: 'u', rarity: '5星', cost: 3, faction: '吴', tags: [], mutualExclusionGroup: null,
      troopType: 'archer', position: '前锋', attack: 100, defense: 100, strategy: 100, speed: 50, attackRange: 3,
      maxTroops: 10000, mainSkillName: '', skillDesc: '', activeSkillIds: [], passiveSkillIds: [],
      commandSkillIds: [], pursuitSkillIds: [], morale: 100,
    },
    side: 'enemy', troops: 10000, alive: true, wounded: 0, totalDead: 0, statuses: [], preparations: [],
  };
}

function setup() {
  const u = unit();
  const ctx: CombatContext = {
    rng: new Rng(1), myTeam: [], enemyTeam: [u], events: [], skills: new Map<string, Skill>(Object.entries(SKILL_REGISTRY)),
    lockedCommands: [], stackBuffs: [], currentRound: 1,
  };
  const add = (skillId: string, s: Omit<CreateBoost, 'type'>, type: SkillType = 'command') =>
    inflictStatus(ctx, u, { type: 'damage_boost', ...s }, type, skillId);
  const boosts = () =>
    u.statuses.filter((s): s is Boost => s.type === 'damage_boost').map((s) => [s.sourceSkillId, s.damageType ?? 'all', s.rate, s.remaining]);
  const conflicts = () => ctx.events.filter((e) => e.type === 'status_conflict').length;
  return { ctx, u, add, boosts, conflicts };
}

const layer = (direction: 'caused' | 'taken', damageType: 'physical' | 'strategy') =>
  ({ rate: 0.08, duration: 999, direction, damageType, stack: true, maxStacks: 5, stacks: 1 }) as const;

describe('增伤冲突：先施加者生效', () => {
  it.each([
    ['shenbing_tianjiang', 'taken'],
    ['dashang_sanjun', 'caused'],
  ] as const)('%s 在场 → 知己知彼两维都不生效，且不顺延其 3 回合时长', (id, direction) => {
    const t = setup();
    t.add(id, { rate: 0.3, duration: 3, direction });
    t.add('zhiji_zhibi', layer(direction, 'physical'));
    t.add('zhiji_zhibi', layer(direction, 'strategy'));
    expect(t.boosts()).toEqual([[id, 'all', 0.3, 3]]);
    expect(t.conflicts()).toBe(2);
  });

  it('先施加者较低也保留：后来的高数值不替换', () => {
    const t = setup();
    t.add('a', { rate: 0.1, duration: 2, direction: 'caused' });
    t.add('b', { rate: 0.5, duration: 9, direction: 'caused' });
    expect(t.boosts()).toEqual([['a', 'all', 0.1, 2]]);
  });

  it('只占一维 → 全域增伤只在空闲维生效；同源再叠只累加那一维', () => {
    const t = setup();
    t.add('zhiji_zhibi', { rate: 0.08, duration: 999, direction: 'taken', damageType: 'physical' });
    const all = { rate: 0.3, duration: 3, direction: 'taken', stack: true } as const;
    t.add('x', all);
    t.add('x', all);
    expect(t.boosts()).toEqual([
      ['zhiji_zhibi', 'physical', 0.08, 999],
      ['x', 'strategy', 0.6, 3],
    ]);
  });

  it('单维占用解除后，同源全域再施加不会与自己重复', () => {
    const t = setup();
    t.add('y', { rate: 0.1, duration: 3, direction: 'taken', damageType: 'physical' });
    t.add('x', { rate: 0.3, duration: 3, direction: 'taken' });
    t.u.statuses = t.u.statuses.filter((s) => s.sourceSkillId !== 'y');
    t.add('x', { rate: 0.3, duration: 3, direction: 'taken' });
    expect(t.boosts().map((b) => b.slice(0, 3))).toEqual([['x', 'strategy', 0.3], ['x', 'physical', 0.3]]);
  });

  it('实机确认：被动【血溅黄砂】与指挥【大赏三军】叠加（真实数据，同为攻击增伤、战法类型不同）', () => {
    const t = setup();
    expect(SKILL_REGISTRY.xuejian_huangsha.type).toBe('passive');
    expect(SKILL_REGISTRY.dashang_sanjun.type).toBe('command');
    t.add('dashang_sanjun', { rate: 0.3, duration: 3, direction: 'caused' }, SKILL_REGISTRY.dashang_sanjun.type);
    t.add('xuejian_huangsha', { rate: 1.2, duration: 999, direction: 'caused', damageType: 'physical' }, SKILL_REGISTRY.xuejian_huangsha.type);
    expect(t.boosts().map((b) => b[2])).toEqual([0.3, 1.2]);
    expect(t.conflicts()).toBe(0);
  });

  it('不同效果仍共存：伏波扬砂普攻增伤、不同战法类型、不同方向、限定 DoT', () => {
    const t = setup();
    t.add('dashang_sanjun', { rate: 0.3, duration: 3, direction: 'caused' });
    t.add('fuboyangsha', { rate: 0.25, duration: 999, direction: 'caused', damageSource: 'basic' });
    t.add('xuejian_huangsha', { rate: 1.2, duration: 999, direction: 'caused', damageType: 'physical' }, 'passive');
    t.add('shenbing_tianjiang', { rate: 0.3, duration: 3, direction: 'taken' });
    t.add('dot', { rate: 0.2, duration: 3, direction: 'taken', dotTypes: ['burning'] });
    expect(t.boosts()).toHaveLength(5);
    expect(t.conflicts()).toBe(0);
  });
});

describe('减伤冲突：先施加者生效', () => {
  const reduce = (rate: number, extra: object = {}) => ({ type: 'damage_reduce', rate, duration: 3, ...extra }) as CreateStatus;
  const rates = (u: UnitState) => u.statuses.flatMap((s) => (s.type === 'damage_reduce' ? [[s.sourceSkillId, s.rate]] : []));

  it('指挥 + 指挥冲突；主动 / 被动 / 普攻限定 / 怯战限定的减伤不冲突', () => {
    const t = setup();
    const put = (id: string, c: CreateStatus, type: SkillType) => inflictStatus(t.ctx, t.u, c, type, id);
    put('biqi_fengmang', reduce(0.3), 'command');
    put('niaoyun_shanbing', reduce(0.8, { damageType: 'physical' }), 'command');
    expect(rates(t.u)).toEqual([['biqi_fengmang', 0.3]]);
    expect(t.conflicts()).toBe(1);
    put('act', reduce(0.5), 'active');
    put('pas', reduce(0.2), 'passive');
    put('basic', reduce(0.1, { damageSource: 'basic' }), 'command');
    put('chue_wujin', reduce(0.1, { requireSelfStatus: 'cowardice' }), 'command');
    expect(rates(t.u)).toHaveLength(5);
    expect(t.conflicts()).toBe(1);
  });

  it('逐目标判定：避其锋芒覆盖 1、2，鸟云山兵覆盖 2、3 → 只有 2 冲突，3 从第 1 回合就生效', () => {
    const { ctx } = setup();
    const [g1, g2, g3] = [unit(), unit(), unit()];
    for (const u of [g1, g2]) inflictStatus(ctx, u, reduce(0.3), 'command', 'biqi_fengmang');
    for (const u of [g2, g3]) inflictStatus(ctx, u, reduce(0.8, { damageType: 'physical' }), 'command', 'niaoyun_shanbing');
    expect([g1, g2, g3].map(rates)).toEqual([[['biqi_fengmang', 0.3]], [['biqi_fengmang', 0.3]], [['niaoyun_shanbing', 0.8]]]);
    expect(ctx.events.filter((e) => e.type === 'status_conflict')).toHaveLength(1);
  });

  it.each([
    [200, 100, 'Tị Phong'],
    [100, 200, 'Kim Quỹ'],
  ])('同队 避其锋芒(速 %i) 与 金匮要略(速 %i) → 速度高者 %s 生效', (a, b, winner) => {
    const g = (id: string, speed: number, commandSkillIds: string[]) => ({ ...unit().general, id, name: id, speed, commandSkillIds, position: '中军' as const });
    const r = runBattle({
      myTeam: [g('a', a, ['biqi_fengmang']), { ...g('b', b, ['jinkui_yaolue']), position: '前锋' }],
      enemyTeam: [{ ...g('e', 10, []), position: '前锋' }],
      seed: 1, maxRounds: 1,
    });
    const details = r.events.flatMap((e) => (e.type === 'status_conflict' && e.statusType === 'damage_reduce' ? [e.detail] : []));
    expect(details.length).toBeGreaterThan(0);
    expect(details.every((d) => d.includes(winner))).toBe(true);
  });
});
