/**
 * 「我的账号」存档：纯逻辑 + 会话缓存（不依赖 DOM）。
 * 界面接线（角标 / 复选框 / 退订）见 `tests/my_account_ui.test.ts`。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  MY_ACCOUNT_KEY,
  MY_ACCOUNT_LIST_MAX,
  emptyAccount,
  getMyAccount,
  isOwned,
  normalizeAccount,
  onMyAccountChange,
  ownedCount,
  readAccount,
  resetMyAccountCache,
  setOwned,
  withOwned,
  writeAccount,
  type AccountStorage,
} from './myAccount';

/** 内存存储（单测注入） */
function memStorage(init: Record<string, string> = {}): AccountStorage & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe('normalizeAccount：任意输入校正为合法账号', () => {
  it('丢弃非字符串、去首尾空白、去重', () => {
    const acc = normalizeAccount({
      heroIds: [' h1 ', 'h1', 42, null, '', 'h2'],
      skillIds: 'not-an-array',
      treasureIds: ['1123'],
      updatedAt: 'abc',
    });
    expect(acc.heroIds).toEqual(['h1', 'h2']);
    expect(acc.skillIds).toEqual([]);
    expect(acc.treasureIds).toEqual(['1123']);
    expect(acc.updatedAt).toBe(0);
    expect(acc.v).toBe(1);
  });

  it(`每类列表截断到 MY_ACCOUNT_LIST_MAX（${MY_ACCOUNT_LIST_MAX}）`, () => {
    const many = Array.from({ length: MY_ACCOUNT_LIST_MAX + 50 }, (_, i) => `s${i}`);
    expect(normalizeAccount({ skillIds: many }).skillIds).toHaveLength(MY_ACCOUNT_LIST_MAX);
  });
});

describe('readAccount / writeAccount：存储容错', () => {
  it('无存档 / 坏 JSON / 无存储 → 空账号（不抛）', () => {
    expect(readAccount(memStorage())).toEqual(emptyAccount());
    expect(readAccount(memStorage({ [MY_ACCOUNT_KEY]: '{坏的' }))).toEqual(emptyAccount());
    expect(readAccount(null)).toEqual(emptyAccount());
  });

  it('写入后读回一致（往返）', () => {
    const st = memStorage();
    const acc = withOwned(emptyAccount(), 'hero', 'h478', true, 1000);
    expect(writeAccount(acc, st)).toBe(true);
    expect(readAccount(st)).toEqual(acc);
  });

  it('无存储 / 写盘抛错 → 返回 false（调用方据此提示）', () => {
    expect(writeAccount(emptyAccount(), null)).toBe(false);
    const broken: AccountStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    };
    expect(writeAccount(emptyAccount(), broken)).toBe(false);
  });
});

describe('withOwned：纯函数标记 / 取消', () => {
  const base = emptyAccount(1);

  it('新增、取消，且不改入参', () => {
    const a = withOwned(base, 'skill', 'wubing_zhilie', true, 5);
    expect(isOwned(a, 'skill', 'wubing_zhilie')).toBe(true);
    expect(base.skillIds).toEqual([]);
    expect(a.updatedAt).toBe(5);
    const b = withOwned(a, 'skill', 'wubing_zhilie', false, 6);
    expect(isOwned(b, 'skill', 'wubing_zhilie')).toBe(false);
    expect(b.updatedAt).toBe(6);
  });

  it('三类列表互不串（武将 id 不会因为同名出现在战法里）', () => {
    const a = withOwned(base, 'hero', 'x', true);
    expect(isOwned(a, 'hero', 'x')).toBe(true);
    expect(isOwned(a, 'skill', 'x')).toBe(false);
    expect(isOwned(a, 'treasure', 'x')).toBe(false);
  });

  it('重复标记 / 重复取消 → 原样返回（引用不变，不推进时间戳）', () => {
    const a = withOwned(base, 'treasure', '1123', true, 7);
    expect(withOwned(a, 'treasure', '1123', true, 99)).toBe(a);
    expect(withOwned(base, 'treasure', '1123', false, 99)).toBe(base);
    expect(ownedCount(a, 'treasure')).toBe(1);
  });
});

describe('会话缓存 + 变更通知（setOwned / getMyAccount / onMyAccountChange）', () => {
  let st: ReturnType<typeof memStorage>;
  const g = globalThis as { localStorage?: AccountStorage };
  const hadLs = 'localStorage' in g;
  const prevLs = g.localStorage;

  beforeEach(() => {
    st = memStorage();
    g.localStorage = st;
    resetMyAccountCache();
  });
  afterEach(() => {
    if (hadLs) g.localStorage = prevLs;
    else delete g.localStorage;
    resetMyAccountCache();
  });

  it('setOwned 落盘并通知订阅者；取消订阅后不再通知', () => {
    let calls = 0;
    const off = onMyAccountChange(() => {
      calls += 1;
    });
    expect(setOwned('hero', 'h478', true)).toBe(true);
    expect(isOwned(getMyAccount(), 'hero', 'h478')).toBe(true);
    expect(JSON.parse(st.data[MY_ACCOUNT_KEY]).heroIds).toEqual(['h478']);
    expect(calls).toBe(1);
    off();
    setOwned('hero', 'h478', false);
    expect(calls).toBe(1);
  });

  it('重新加载（丢缓存）后从存档恢复', () => {
    setOwned('treasure', '1123', true);
    resetMyAccountCache();
    expect(isOwned(getMyAccount(), 'treasure', '1123')).toBe(true);
  });

  it('存储不可用：仍在本次会话内生效，但 setOwned 返回 false', () => {
    delete g.localStorage;
    resetMyAccountCache();
    expect(setOwned('skill', 'wubing_zhilie', true)).toBe(false);
    expect(isOwned(getMyAccount(), 'skill', 'wubing_zhilie')).toBe(true);
  });
});
