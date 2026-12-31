/**
 * 「我的账号」存档（浏览器本地）：记录玩家**已经拥有**哪些武将 / 战法 / 宝物。
 *
 * 用途（用户口径，2026-12-31）：先由玩家在现有界面上手动标记「我有哪些」，
 * 以后做「按这个账号找最优阵容」功能时，直接读这份数据即可，不必再问一遍。
 *
 * 设计要点（与 `presetStore.ts`「我的预设」同一套存储方式）：
 * - 一把 localStorage 键 `stzb_my_account`，退出浏览器也还在；
 * - 三张**去重的 id 列表**（武将 heroId / 战法 skillId / 宝物 treasureId），只记 id，名字一律查库；
 * - 读取容错：解析失败 / 结构损坏 → 空账号（静默降级，绝不抛）；
 * - 写盘失败（隐私模式 / 配额满）→ 本次会话内仍生效（内存缓存），返回 false 供调用方如实提示；
 * - 变更通知：界面上打开着的武将池 / 战法背包 / 宝物选择，改动后要即时刷新角标。
 *
 * 纯逻辑部分（`normalizeAccount` / `withOwned` …）不碰 DOM、不依赖引擎注册表，便于单测。
 */

/** 可标记的三类对象 */
export type OwnKind = 'hero' | 'skill' | 'treasure';

export interface MyAccount {
  v: 1;
  /** 已拥有的武将 heroId（如 `h478`） */
  heroIds: string[];
  /** 已拥有的战法 skillId（只记可学战法，武将主战法不在此列） */
  skillIds: string[];
  /** 已拥有的宝物 treasureId（字符串化的数字） */
  treasureIds: string[];
  /** 最近一次改动时间（毫秒） */
  updatedAt: number;
}

/** 只用 getItem/setItem，避免依赖完整 Storage（单测注入内存实现） */
export interface AccountStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const MY_ACCOUNT_KEY = 'stzb_my_account';
/** 每类列表的防御性上限（正常数据远小于此；防止手改 localStorage 撑爆） */
export const MY_ACCOUNT_LIST_MAX = 1000;

const LIST_OF: Record<OwnKind, keyof Pick<MyAccount, 'heroIds' | 'skillIds' | 'treasureIds'>> = {
  hero: 'heroIds',
  skill: 'skillIds',
  treasure: 'treasureIds',
};

export function emptyAccount(now = 0): MyAccount {
  return { v: 1, heroIds: [], skillIds: [], treasureIds: [], updatedAt: now };
}

/** 取默认存储（localStorage 不可用 → null，静默降级为仅内存） */
export function defaultAccountStorage(): AccountStorage | null {
  try {
    const s = (globalThis as { localStorage?: AccountStorage }).localStorage;
    return s ?? null;
  } catch {
    return null;
  }
}

/** 清洗一列 id：只留非空字符串、去重、截断到上限 */
function cleanIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== 'string') continue;
    const id = x.trim();
    if (!id || out.includes(id)) continue;
    out.push(id);
    if (out.length >= MY_ACCOUNT_LIST_MAX) break;
  }
  return out;
}

/** 校正任意输入（手改 / 旧数据）为合法账号 */
export function normalizeAccount(raw: unknown): MyAccount {
  const o = (raw ?? {}) as Partial<MyAccount>;
  const at = Number(o.updatedAt);
  return {
    v: 1,
    heroIds: cleanIds(o.heroIds),
    skillIds: cleanIds(o.skillIds),
    treasureIds: cleanIds(o.treasureIds),
    updatedAt: Number.isFinite(at) && at > 0 ? at : 0,
  };
}

/** 读存档：缺失 / 坏档 / 存储不可用 → 空账号（绝不抛） */
export function readAccount(storage: AccountStorage | null = defaultAccountStorage()): MyAccount {
  try {
    const raw = storage?.getItem(MY_ACCOUNT_KEY);
    if (!raw) return emptyAccount();
    return normalizeAccount(JSON.parse(raw));
  } catch {
    return emptyAccount();
  }
}

/** 写存档：返回 false = 存储不可用 / 超配额（调用方决定是否提示） */
export function writeAccount(acc: MyAccount, storage: AccountStorage | null = defaultAccountStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(MY_ACCOUNT_KEY, JSON.stringify(normalizeAccount(acc)));
    return true;
  } catch {
    return false;
  }
}

/** 纯函数：标记 / 取消标记一项，返回新账号（不改入参）。超出上限的新增直接忽略。 */
export function withOwned(acc: MyAccount, kind: OwnKind, id: string, owned: boolean, now = Date.now()): MyAccount {
  const key = LIST_OF[kind];
  const cur = acc[key];
  const has = cur.includes(id);
  let list = cur;
  if (owned && !has && cur.length < MY_ACCOUNT_LIST_MAX) list = [...cur, id];
  else if (!owned && has) list = cur.filter((x) => x !== id);
  if (list === cur) return acc;
  return { ...acc, [key]: list, updatedAt: now };
}

export function isOwned(acc: MyAccount, kind: OwnKind, id: string): boolean {
  return acc[LIST_OF[kind]].includes(id);
}

export function ownedCount(acc: MyAccount, kind: OwnKind): number {
  return acc[LIST_OF[kind]].length;
}

// ─── 会话缓存 + 变更通知（界面用；纯函数部分不依赖它） ───

let cache: MyAccount | null = null;
const listeners = new Set<() => void>();

/** 当前账号（首次读取后缓存；存储不可用时也能正常工作，只是不持久） */
export function getMyAccount(): MyAccount {
  if (!cache) cache = readAccount();
  return cache;
}

/**
 * 标记 / 取消标记并落盘，然后通知所有订阅者刷新。
 * 返回 false = 写盘失败（仍在本次会话内生效）。
 */
export function setOwned(kind: OwnKind, id: string, owned: boolean): boolean {
  const next = withOwned(getMyAccount(), kind, id, owned);
  cache = next;
  const ok = writeAccount(next);
  for (const fn of [...listeners]) fn();
  return ok;
}

/** 订阅变更；返回取消订阅函数 */
export function onMyAccountChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** 丢弃会话缓存（下次 `getMyAccount` 重新读存档；测试切换存储时用） */
export function resetMyAccountCache(): void {
  cache = null;
}
