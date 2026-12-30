/** Vietnamese general names confirmed by the user. Chinese source names remain the lookup keys. */
export const HERO_VI: Readonly<Record<string, string>> = Object.freeze({
  文鸯: 'Văn Ương',
  孙权: 'Tôn Quyền',
  吕蒙: 'Lữ Mông',
  乐进: 'Nhạc Tiến',
  赵云: 'Triệu Vân',
  魏延: 'Ngụy Diên',
  关羽: 'Quan Vũ',
  马超: 'Mã Siêu',
  于禁: 'Vu Cấm',
  吕布: 'Lữ Bố',
  郭嘉: 'Quách Gia',
  庞统: 'Bàng Thống',
  陆逊: 'Lục Tốn',
  曹仁: 'Tào Nhân',
  张机: 'Trương Cơ',
  司马炎: 'Tư Mã Viêm',
  刘备: 'Lưu Bị',
  曹操: 'Tào Tháo',
  张姬: 'Trương Cơ',
  羊祜: 'Dương Hỗ',
  马谡: 'Mã Tắc',
  公孙瓒: 'Công Tôn Toản',
  大乔: 'Đại Kiều',
  关银屏: 'Quan Ngân Bình',
  貂蝉: 'Điêu Thuyền',
  张辽: 'Trương Liêu',
  荀彧: 'Tuân Úc',
  木鹿大王: 'Mộc Lộc Vương',
  黄盖: 'Hoàng Cái',
  法正: 'Pháp Chính',
  许褚: 'Hứa Chử',
});

export function heroVi(chineseName: string): string | undefined {
  return HERO_VI[chineseName];
}
