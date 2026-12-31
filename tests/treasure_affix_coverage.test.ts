/**
 * 锻造词条引擎覆盖守护：词条池里（`AFFIXES`）每一个词条都必须有引擎落点。
 *
 * 背景：藏锋（tang_phong）录入时只补了数据与译名，没有引擎机制，玩家选了也不会生效。
 * 这条守护让「数据加了词条、引擎忘了接」在测试里直接变红。
 * 落点 = `MECHANICS` / `OVERRIDES['affix:…']` / `ROUND_START_HOOKS` / `PENDING` 之一（见 `hasAffixMechanic`）。
 */
import { describe, it, expect } from 'vitest';
import { AFFIXES, TREASURES } from '../src/data/treasures';
import { hasAffixMechanic } from '../src/engine/treasure';

describe('锻造词条引擎覆盖', () => {
  it('AFFIXES 里每个词条都有引擎落点（否则玩家选了不会生效）', () => {
    const lost = Object.keys(AFFIXES).filter((name) => !hasAffixMechanic(name));
    expect(lost, `这些词条没有引擎机制：${lost.join('、')}`).toEqual([]);
  });

  it('词条池里引用的每个词条都在 AFFIXES 中（池子不能指向未定义词条）', () => {
    const missing = TREASURES.flatMap((t) => t.affixPool.filter((name) => !AFFIXES[name]).map((name) => `${t.name}·${name}`));
    expect(missing).toEqual([]);
  });
});
