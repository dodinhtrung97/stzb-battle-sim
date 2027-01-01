/**
 * 「我的账号」界面接线（jsdom）：在现有界面上标记「已拥有」，并且数据确实写进存档。
 *
 * 覆盖三个入口 + 一个刷新链路：
 * - 武将详情底部「标记已拥有」按钮 → 存档 `heroIds` 变化，按钮文案 / 状态同步；
 * - 战法详情的「已拥有」复选框（仅可学战法；武将主战法不出现）；
 * - 宝物选择弹窗第 1 步的「已拥有」复选框；
 * - 武将池卡角标：在详情里改了，池子无需手动刷新即显示 ✓。
 */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  emptySlot,
  openHeroDetail,
  openSkillDetail,
  openSkillBag,
  openTreasureBag,
  openTreasurePicker,
  renderHeroPool,
  resetHeroPoolView,
  type EditorHandlers,
  type EditorState,
} from '../web/teamEditor';
import { HEROES, isLearnableSkillListed, isMainSkill } from '../web/heroes';
import { t } from '../web/i18n';
import { SKILL_REGISTRY } from '../src/data/skills';
import { TREASURES } from '../src/data/treasures';
import {
  MY_ACCOUNT_KEY,
  getMyAccount,
  isOwned,
  resetMyAccountCache,
  setOwned,
  type AccountStorage,
} from '../web/myAccount';

/** 界面里只读不写的 handlers 桩（这些用例只关心「已拥有」，不放将 / 不佩戴） */
const noopHandlers = {} as unknown as EditorHandlers;

function emptyState(): EditorState {
  return { red: [emptySlot(), emptySlot(), emptySlot()], blue: [emptySlot(), emptySlot(), emptySlot()] } as unknown as EditorState;
}

const g = globalThis as { localStorage?: AccountStorage };
const hadLs = 'localStorage' in g;
const prevLs = g.localStorage;
let data: Record<string, string>;

beforeEach(() => {
  data = {};
  g.localStorage = {
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
  resetMyAccountCache();
  resetHeroPoolView();
  document.body.innerHTML = '';
});

afterEach(() => {
  if (hadLs) g.localStorage = prevLs;
  else delete g.localStorage;
  resetMyAccountCache();
  document.body.innerHTML = '';
});

/** 一个可学（战法背包里有）且非武将主战法的战法 id */
function learnableSkillId(): string {
  const id = Object.keys(SKILL_REGISTRY).find((k) => isLearnableSkillListed(k) && !isMainSkill(k));
  if (!id) throw new Error('测试前提不成立：找不到可学战法');
  return id;
}

describe('武将详情：「标记已拥有」按钮', () => {
  it('点击后写入存档、按钮变成「已拥有」，再点取消', () => {
    const hero = HEROES[0];
    openHeroDetail(hero.id, { pool: true, handlers: noopHandlers });
    const btn = document.querySelector('.own-toggle') as HTMLButtonElement;
    expect(btn).not.toBeNull();
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    btn.click();
    expect(isOwned(getMyAccount(), 'hero', hero.id)).toBe(true);
    expect(JSON.parse(data[MY_ACCOUNT_KEY]).heroIds).toEqual([hero.id]);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.textContent).toContain(t('已拥有'));

    btn.click();
    expect(isOwned(getMyAccount(), 'hero', hero.id)).toBe(false);
    expect(btn.getAttribute('aria-pressed')).toBe('false');
  });

  it('池内角标即时刷新：详情里标记后，池卡出现 ✓，无需重建池子', () => {
    const hero = HEROES[1];
    const state = emptyState();
    const pool = renderHeroPool(state, noopHandlers);
    document.body.appendChild(pool);
    const card = () => pool.querySelector(`.hero-card[data-hero-id="${hero.id}"]`) as HTMLElement;
    expect(card().querySelector('.own-badge')).toBeNull();

    openHeroDetail(hero.id, { pool: true, handlers: noopHandlers });
    (document.querySelector('.own-toggle') as HTMLButtonElement).click();

    expect(card().querySelector('.own-badge')).not.toBeNull();
  });
});

describe('战法详情：「已拥有」复选框', () => {
  it('可学战法出现复选框，勾选即写入存档', () => {
    const id = learnableSkillId();
    openSkillDetail(id);
    const chk = document.querySelector('.own-chk') as HTMLInputElement;
    expect(chk).not.toBeNull();
    expect(chk.checked).toBe(false);

    chk.checked = true;
    chk.dispatchEvent(new Event('change'));
    expect(isOwned(getMyAccount(), 'skill', id)).toBe(true);
  });

  it('武将主战法不出现复选框（跟着武将走，不单独标记）', () => {
    const mainId = HEROES.map((h) => h.mainSkillId).find((m): m is string => !!m && !!SKILL_REGISTRY[m]);
    if (!mainId) throw new Error('测试前提不成立：没有可用的主战法');
    openSkillDetail(mainId);
    expect(document.querySelector('.own-chk')).toBeNull();
  });
});

describe('战法背包：点击=标记已拥有，悬停=浮出说明', () => {
  it('点卡片切换已拥有（不弹详情）；悬停浮出说明，移开即收', () => {
    openSkillBag();
    const firstCard = () => document.querySelector('.bag-grid .bag-item') as HTMLElement;
    const id = learnableSkillIdInBag(); // 与背包第一张卡同一排序（注册表顺序）
    expect(id).not.toBe('');

    firstCard().click();
    expect(isOwned(getMyAccount(), 'skill', id)).toBe(true);
    expect(firstCard().classList.contains('owned')).toBe(true);
    expect(document.querySelector('.skill-detail-modal')).toBeNull();

    firstCard().dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.querySelector('.skill-hover')).not.toBeNull();
    firstCard().dispatchEvent(new MouseEvent('mouseleave'));
    expect(document.querySelector('.skill-hover')).toBeNull();
  });
});

describe('武将池：点击=标记已拥有，悬停=浮出武将详情', () => {
  it('点卡片切换已拥有（不弹详情）；悬停浮出详情，移开即收', () => {
    const pool = renderHeroPool(emptyState(), noopHandlers);
    document.body.appendChild(pool);
    const firstCard = () => pool.querySelector('.hero-card') as HTMLElement;
    const id = firstCard().getAttribute('data-hero-id')!;

    firstCard().click();
    expect(isOwned(getMyAccount(), 'hero', id)).toBe(true);
    expect(firstCard().querySelector('.own-badge')).not.toBeNull();
    expect(document.querySelector('.hero-detail-modal')).toBeNull();

    firstCard().dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.querySelector('.hero-hover')).not.toBeNull();
    firstCard().dispatchEvent(new MouseEvent('mouseleave'));
    expect(document.querySelector('.hero-hover')).toBeNull();

    firstCard().click();
    expect(isOwned(getMyAccount(), 'hero', id)).toBe(false);
  });
});

/** 战法背包第一张卡对应的战法 id（卡片不带 id，按同一排序重算） */
function learnableSkillIdInBag(): string {
  return Object.keys(SKILL_REGISTRY).find((k) => isLearnableSkillListed(k) && !isMainSkill(k)) ?? '';
}

describe('「只显示账号已有的」筛选按钮', () => {
  it('武器背包：开启后只剩已拥有的宝物，再点恢复全部', () => {
    setOwned('treasure', String(TREASURES[2].id), true);
    openTreasureBag();
    const toggle = () => document.querySelector('.bag-tools .own-only-input') as HTMLInputElement;
    expect(toggle().closest('.own-switch')!.textContent).toContain(t('只显示账号已有的'));
    expect(document.querySelectorAll('.bag-grid .bag-item').length).toBe(TREASURES.length);

    toggle().checked = true;
    toggle().dispatchEvent(new Event('change'));
    expect(document.querySelectorAll('.bag-grid .bag-item').length).toBe(1);

    toggle().checked = false;
    toggle().dispatchEvent(new Event('change'));
    expect(document.querySelectorAll('.bag-grid .bag-item').length).toBe(TREASURES.length);
  });

  it('武将池：开启后只剩已拥有的武将卡', () => {
    setOwned('hero', HEROES[0].id, true);
    const pool = renderHeroPool(emptyState(), noopHandlers);
    document.body.appendChild(pool);
    const total = pool.querySelectorAll('.hero-card').length;
    const input = pool.querySelector('.own-only-input') as HTMLInputElement;
    input.checked = true;
    input.dispatchEvent(new Event('change'));
    expect(pool.querySelectorAll('.hero-card').length).toBe(1);
    expect(pool.querySelector('.hero-card')!.getAttribute('data-hero-id')).toBe(HEROES[0].id);
    expect(total).toBeGreaterThan(1);
  });
});

describe('「武器」背包（顶栏入口）：点卡片切换已拥有', () => {
  it('列出全部宝物；点卡片写入存档并出现角标；再点取消', () => {
    openTreasureBag();
    const cards = document.querySelectorAll('.bag-grid .bag-item');
    expect(cards.length).toBe(TREASURES.length);
    expect(document.querySelector('.bag-note')!.textContent).toContain(`0 / ${TREASURES.length}`);

    // 每次切换都会重绘网格（节点换新），所以每次都重新取第一张卡
    const firstCard = () => document.querySelector('.bag-grid .bag-item') as HTMLElement;
    firstCard().click();
    expect(isOwned(getMyAccount(), 'treasure', String(TREASURES[0].id))).toBe(true);
    expect(firstCard().classList.contains('owned')).toBe(true);
    expect(firstCard().querySelector('.own-badge')).not.toBeNull();
    expect(document.querySelector('.bag-note')!.textContent).toContain(`1 / ${TREASURES.length}`);

    firstCard().click();
    expect(isOwned(getMyAccount(), 'treasure', String(TREASURES[0].id))).toBe(false);
    expect(firstCard().classList.contains('owned')).toBe(false);
  });
});

describe('宝物选择弹窗：第 1 步不再放「已拥有」复选框（标记请在「武器」背包里做）', () => {
  it('详情区没有已拥有复选框，且已拥有宝物的网格角标仍然显示', () => {
    const treasure = TREASURES[0];
    setOwned('treasure', String(treasure.id), true);
    openTreasurePicker({
      heroId: HEROES[0].id,
      team: 'red',
      idx: 0,
      slot: emptySlot(),
      handlers: noopHandlers,
    });
    expect(document.querySelector('.tp-own-chk')).toBeNull();
    const card = document.querySelector(`.tp-card[data-tid="${treasure.id}"]`) as HTMLElement;
    expect(card.querySelector('.own-badge')).not.toBeNull();
  });
});
