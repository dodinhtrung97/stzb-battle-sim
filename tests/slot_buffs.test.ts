// @vitest-environment jsdom
/** 槽位卡：宝物 / 站位越南语展示 + 「部队加成」行（兵种 / 势力 / 称号，数值 = 引擎结算值） */
import { describe, expect, it } from 'vitest';
import { emptySlot, slotBuffsHtml, slotTreasureHtml, type SlotState } from '../web/teamEditor';
import { TITLE_REGISTRY } from '../src/data/titles';
import { TITLE_VI } from '../src/localization/titles';

const slot = (heroId: string | null, extra: Partial<SlotState> = {}): SlotState => ({ ...emptySlot(), heroId, ...extra });
const rows = (html: string) => {
  const box = document.createElement('div');
  box.innerHTML = html;
  return [...box.querySelectorAll('.sb-row')];
};

describe('槽位卡部队加成行', () => {
  it('桃园结义（刘备步 / 张飞骑 / 关羽 h451 骑）：三类加成各归各位', () => {
    const [zhangfei, liubei, guanyu] = slotBuffsHtml([slot('h22'), slot('h16'), slot('h451')]).map(rows);
    expect(zhangfei.map((r) => r.className)).toEqual(['sb-row troop', 'sb-row faction', 'sb-row title']);
    expect(guanyu).toHaveLength(3);
    expect(liubei.map((r) => r.className)).toEqual(['sb-row faction', 'sb-row title']);
    expect(zhangfei[0].textContent).toContain('×2');
    expect(zhangfei[1].textContent).toContain('×3');
    expect(zhangfei[2].textContent).toContain('Đào Viên Kết Nghĩa');
    expect(zhangfei[2].textContent).toContain('+40');
  });

  it('驰马西凉：速度 +32 之外写出恢复效果', () => {
    const title = rows(slotBuffsHtml([slot('h13'), slot('h19'), slot('h615')])[0]).find((r) => r.classList.contains('title'));
    expect(title?.textContent).toContain('Trì Mã Tây Lương');
    expect(title?.textContent).toContain('+32');
    expect(title?.textContent).toContain('hồi phục 10% sát thương gây ra');
  });

  it('空槽与无加成武将不出行，下标与槽位对齐', () => {
    expect(slotBuffsHtml([slot(null), slot('h16'), slot(null)])).toEqual(['', '', '']);
  });

  it('宝物条不再出现中文', () => {
    const html = slotTreasureHtml(slot('h22', { treasure: { treasureId: 1087, affix: { name: '亢厉', value: 30 }, level: 10 } }));
    expect(html).toContain('Đằng Xà');
    expect(html).toContain('Khích Lệ');
    expect(html).not.toMatch(/[\u4e00-\u9fff]/);
    expect(slotTreasureHtml(slot('h22'))).not.toMatch(/[\u4e00-\u9fff]/);
  });

  it('每个称号都有越南语名', () => {
    expect(TITLE_REGISTRY.filter((x) => !TITLE_VI[x.id]).map((x) => x.name)).toEqual([]);
  });
});
