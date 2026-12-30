/**
 * 搜索用的归一化：小写 + 去空白 + 去越南语声调 / 变音（ư→u、ơ→o、ă→a、đ→d…）。
 * 这样「lưu」「luu」「Lưu」都能命中「Lưu Bị」，无需记输入法。
 */
export function foldSearch(raw: string): string {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, '');
}
