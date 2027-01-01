import { describe, expect, it } from 'vitest';
import { runBattle } from '../src/engine/combat';
import { SKILL_REGISTRY } from '../src/data/skills';
import { buildGeneral } from '../web/heroes';

/**
 * 「自身无法发动主动战法」类代价（包内 effect 902）：携带者整场不得发动主动战法，被动 / 普攻照常。
 * 案底：马超【血溅黄砂】只实现了增伤、漏了代价；只挂自缚犹豫还不够 —— 准备阶段已有洞察时会被免疫。
 */
const free = { attack: 40, defense: 0, strategy: 0, speed: 0 };
const ACTIVE = 'sata_ruxing';
const PASSIVE = 'xiansheng_duoren';

function castsOf(heroId: string): { active: number; passive: number; attacks: number } {
  const out = { active: 0, passive: 0, attacks: 0 };
  for (let seed = 1; seed <= 20; seed += 1) {
    const report = runBattle({
      myTeam: [buildGeneral(heroId, [ACTIVE, PASSIVE], free, '前锋')],
      enemyTeam: [buildGeneral('h615', [], free, '前锋')],
      seed,
      maxRounds: 8,
    });
    for (const e of report.events) {
      if (e.type === 'attack_hit' && e.sourceId === heroId) out.attacks += 1;
      if (e.type !== 'skill_cast' || e.unitId !== heroId) continue;
      if (SKILL_REGISTRY[e.skillId].type === 'active') out.active += 1;
      if (e.skillId === PASSIVE) out.passive += 1;
    }
  }
  return out;
}

describe('自缚主动战法的代价', () => {
  it('马超·血溅黄砂：主动战法一次都不发动（开局洞察也解不掉），被动与普攻照常', () => {
    const c = castsOf('h13');
    expect(c.active).toBe(0);
    expect(c.passive).toBeGreaterThan(0);
    expect(c.attacks).toBeGreaterThan(0);
  });

  it('对照：无此代价的武将（马腾）带同一套战法会发动主动战法', () => {
    expect(castsOf('h785').active).toBeGreaterThan(0);
  });
});
