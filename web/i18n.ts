import { UI_TEXT_VI } from '../src/localization/ui';

/**
 * UI 文案的越南语优先查表：键 = 中文原文，查不到就原样返回中文（中文兜底）。
 * 只用于界面静态文字；战法 / 武将 / 状态名走 displayNames.ts 与 src/localization/ 的既有表。
 */
export function t(zh: string): string {
  return UI_TEXT_VI[zh] ?? zh;
}

/**
 * 带占位符的文案：键里用 {0} {1}… 标位置，例如 `'含红度 +{0}'`。
 * 查表命中用越南语模板，否则用中文模板；占位值原样代入。
 */
export function tf(zh: string, ...args: Array<string | number>): string {
  const tpl = UI_TEXT_VI[zh] ?? zh;
  return tpl.replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)] ?? ''));
}
