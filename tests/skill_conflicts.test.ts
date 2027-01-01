// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildGeneralForSlot } from '../web/deputy';
import { HERO_RECORDS } from '../web/heroes';
import { attachConflictRows, conflictDetail, findSkillConflicts } from '../web/skillConflicts';
import { emptySlot } from '../web/teamEditor';
import type { General } from '../src/engine/types';

const carrierOf = (mainSkillId: string): string =>
  Object.keys(HERO_RECORDS).find((id) => HERO_RECORDS[id].mainSkillId === mainSkillId)!;
const general = (heroId: string, position: General['position'], extraSkillIds: string[] = []): General =>
  buildGeneralForSlot({ ...emptySlot(), heroId, extraSkillIds }, position, 120, 'classic')!;

const reportedTeam = (): General[] => [
  general(carrierOf('mouyi_hongtu'), '大营', ['zhanbi_duanjin', 'wuxin_lianzhan']),
  general(carrierOf('jinkui_yaolue'), '中军'),
  general(carrierOf('jinwu_feijiang'), '前锋'),
];

describe('team skill conflicts', () => {
  it('finds the two team-wide command damage reductions, on every ally and in every battle', () => {
    const conflict = findSkillConflicts(reportedTeam()).find((c) => c.skillIds.includes('mouyi_hongtu'))!;
    expect(conflict.skillIds).toEqual(['jinkui_yaolue', 'mouyi_hongtu']);
    expect(conflict.carrierIds).toHaveLength(2);
    expect(conflict.effects).toHaveLength(1);
    expect(conflict.effects[0]).toMatchObject({
      winnerId: 'jinkui_yaolue', loserId: 'mouyi_hongtu', statusType: 'damage_reduce',
      outcome: 'rejected', onEnemies: false, frequency: 1,
    });
    expect(conflict.effects[0].allies).toHaveLength(3);
    expect(conflictDetail(conflict)).not.toMatch(/[\u4e00-\u9fff]|conflict\./);
  });

  it('reports nothing once the rival skill is gone', () => {
    const [emperor, , vanguard] = reportedTeam();
    expect(findSkillConflicts([emperor, vanguard]).some((c) => c.skillIds.includes('mouyi_hongtu'))).toBe(false);
  });

  it('detects conflicts between two skills of one general', () => {
    const solo = general(carrierOf('jinwu_feijiang'), '前锋', ['dashang_sanjun', 'zhiji_zhibi']);
    const conflict = findSkillConflicts([solo]).find((c) => c.skillIds.includes('dashang_sanjun'));
    expect(conflict?.carrierIds).toEqual([solo.id]);
    expect(conflict?.skillIds).toContain('zhiji_zhibi');
  });
});

describe('conflict row on slot cards', () => {
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  const cards = (): HTMLElement => {
    const box = document.createElement('div');
    box.innerHTML = '<div><div><div class="slot-meta"></div></div></div>'.repeat(3);
    document.body.appendChild(box);
    return box;
  };

  it('appears only on the carriers, with details on hover, and at once when the team is cached', () => {
    vi.useFakeTimers();
    const team = reportedTeam();
    const first = cards();
    attachConflictRows(first, team);
    expect(first.querySelector('.conflict')).toBeNull();
    vi.runAllTimers();
    const pairsIn = (box: HTMLElement) =>
      [...box.children].map((c) => [...c.querySelectorAll<HTMLElement>('.conflict .sb-name')].filter((x) => x.textContent === 'Kim Quỹ ✕ Mưu Nghị'));
    expect(pairsIn(first).map((x) => x.length)).toEqual([1, 1, 0]);
    expect(pairsIn(first)[0][0].title).toContain('Giảm sát thương phải chịu');

    const second = cards();
    attachConflictRows(second, team);
    expect(pairsIn(second).map((x) => x.length)).toEqual([1, 1, 0]);
  });
});
