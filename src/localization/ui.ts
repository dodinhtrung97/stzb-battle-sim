/** Vietnamese UI terms that are not engine/general/skill names. */
export const UI_VI: Readonly<Record<string, string>> = Object.freeze({
  main_skill_prefix: 'CP Chính·',
});

export type UiViKey = keyof typeof UI_VI;

export function uiVi(key: UiViKey): string | undefined {
  return UI_VI[key];
}

/**
 * Vietnamese UI strings, keyed by the Chinese source text (same convention as HERO_VI / SKILL_VI).
 * Missing entries fall back to the Chinese text, so this table can grow screen by screen.
 * Provisional wording: entries not yet confirmed by the operator are listed in docs/UI-越南语-待确认.md.
 */
export const UI_TEXT_VI: Readonly<Record<string, string>> = Object.freeze({
  // 顶栏导航
  战报: 'Chiến báo',
  预设: 'Team có sẵn',
  战法: 'Chiến pháp',
  AI配将: 'AI xếp tướng',
  更多: 'Thêm',
  伤害测试: 'Thử sát thương',
  教程: 'Hướng dẫn',
  公告: 'Thông báo',
  设置: 'Cài đặt',
  返回配将: 'Quay lại xếp tướng',

  // 赛季
  赛季: 'Mùa',
  常规赛季: 'Mùa thường',
  // 北伐副本：游戏内活动名，官方越南语名未确认，按规则暂保留中文（待用户提供官方名）

  // 底栏
  随机种子: 'Hạt giống ngẫu nhiên',
  自动: 'Tự động',
  最大回合: 'Số lượt tối đa',
  '8（固定）': '8 (cố định)',
  我方士气: 'Sĩ khí ta',
  敌方士气: 'Sĩ khí địch',
  声明: 'Tuyên bố',
  推演模拟: 'Mô phỏng diễn biến',
  开始模拟: 'Bắt đầu mô phỏng',

  // 配将区 · 队伍面板
  红队: 'Đội đỏ',
  蓝队: 'Đội xanh',
  部队加成: 'Buff',
  清空本队: 'Xóa team',
  保存预设: 'Lưu team',

  // 武将池筛选 · 势力 / 兵种标签（键是数据值，只译显示文字）
  汉: 'Hán',
  魏: 'Ngụy',
  蜀: 'Thục',
  吴: 'Ngô',
  群: 'Hùng',
  晋: 'Tấn',
  骑: 'Kỵ',
  步: 'Bộ',
  弓: 'Cung',
  筛选: 'Lọc',
  势力: 'Thế lực',
  兵种: 'Binh chủng',
  重置: 'Đặt lại',
  品级: 'Phẩm cấp',
  类别: 'Loại',
  全部: 'Tất cả',

  // 武将详情
  武将详情: 'Chi tiết tướng',
  等级: 'Cấp',
  携带兵力: 'Quân mang theo',
  红度: 'Độ đỏ',
  自由属性剩余: 'Thuộc tính tự do còn lại',
  点: 'điểm',
  '（含红度 +{0}）': '(gồm độ đỏ +{0})',
  详情: 'Chi tiết',
  配点: 'Phân điểm',
  外观: 'Ngoại hình',
  方案: 'Phương án',
  可学习: 'Có thể học',
  主战法: 'CP chính',
  主战法未实现: 'CP chính chưa triển khai',
  无战法: 'Không có chiến pháp',
  攻击距离: 'Khoảng cách công kích',
  自由属性分配: 'Phân bổ thuộc tính tự do',
  剩余: 'Còn lại',
  '（放入阵容后可分配）': '(đưa vào đội rồi mới phân bổ được)',
  最大: 'Tối đa',
  选择宝物: 'Chọn bảo vật',
  未佩戴: 'Chưa trang bị',
  未锻造: 'Chưa rèn',
  稀世: 'Hiếm',
  级: 'cấp',
  该武将暂无额外外观: 'Tướng này chưa có ngoại hình khác',
  客户端只给部分武将配了动态画像: 'Client chỉ có ảnh động cho một số tướng',
  武将外观: 'Ngoại hình tướng',
  切换后配将页大图与战报页同步: 'Đổi xong, ảnh lớn ở trang xếp tướng và chiến báo sẽ đồng bộ',
  当前: 'Hiện tại',
  '（左侧为动态画像）': '(bên trái là ảnh động)',
  观看CG: 'Xem CG',
  '观看 CG': 'Xem CG',

  // 武将详情 · 兵种 / 特性
  兵种转换: 'Chuyển binh chủng',
  '该武将暂无二级兵种转换数据（官方武将表未收录）': 'Tướng này chưa có dữ liệu chuyển binh chủng cấp 2 (chưa có trong bảng tướng chính thức)',
  '专属特性待补（占位）': 'Đặc tính riêng chưa bổ sung (tạm)',
  选择特性: 'Chọn đặc tính',
  '先选择二级兵种，再学习通用特性': 'Chọn binh chủng cấp 2 trước rồi mới học đặc tính chung',
  基础兵种: 'Binh chủng gốc',
  通用特性: 'Đặc tính chung',
  '每个高级兵种 {0} 栏，选自本兵系特性池': 'Mỗi binh chủng nâng cao có {0} ô, chọn từ kho đặc tính cùng hệ',
  '转回基础兵种（{0}）': 'Trả về binh chủng gốc ({0})',

  // 武将详情 · 方案
  套用: 'Áp dụng',
  删除: 'Xóa',
  还没有保存的方案: 'Chưa có phương án nào được lưu',
  '把战法 / 加点 / 宝物 / 红度调成想要的样子，点右上「保存当前配置」；之后在任意队伍里一键套用。':
    'Chỉnh chiến pháp / điểm / bảo vật / độ đỏ theo ý muốn, nhấn "Lưu cấu hình hiện tại" ở góc phải trên; sau đó áp dụng một chạm ở bất kỳ đội nào.',
  配置方案: 'Phương án cấu hình',
  套用只换配置不动武将: 'Áp dụng chỉ đổi cấu hình, không đổi tướng',
  '套用只换配置，不动武将': 'Áp dụng chỉ đổi cấu hình, không đổi tướng',
  保存当前配置: 'Lưu cấu hình hiện tại',
  '从武将池查看：放进阵容后可保存 / 套用方案': 'Xem từ kho tướng: đưa vào đội rồi mới lưu / áp dụng phương án được',
});
