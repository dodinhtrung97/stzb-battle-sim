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
  北伐副本: 'Bắc Phạt Hưng Hán',
  副将: 'Phó tướng',
  调整: 'Buffed',
  // 顶栏悬停提示（第十六批 · 直译，暂定）
  "预设：热门队伍一键上场，也能保存、搜索自己的预设": "Team có sẵn: đưa team nổi bật vào trận chỉ với một chạm, cũng có thể lưu và tìm các team có sẵn của riêng bạn",
  "更多：伤害测试 / 教程 / 公告": "Thêm: thử sát thương / hướng dẫn / thông báo",
  "更新公告：每个版本的更新改动都在这里": "Thông báo cập nhật: mọi thay đổi của từng phiên bản đều nằm ở đây",
  "设置（模型 / 额度 / 数据）——API key 只在这里": "Cài đặt (mô hình / hạn mức / dữ liệu) — API key chỉ nhập ở đây",
  "赛季模式：常规赛季＝引擎现状；北伐副本＝开启副将机制（主将四维 = 主将 70% + 副将 30%，副将主战法占主将第二战法格）": "Chế độ mùa: mùa thường = hiện trạng của động cơ; Bắc Phạt Hưng Hán = bật cơ chế phó tướng (chỉ số tướng chính = 70% tướng chính + 30% phó tướng; chiến pháp chính của phó tướng chiếm ô chiến pháp thứ hai của tướng chính)",
  // 北伐副本：游戏内活动名，官方越南语名未确认，按规则暂保留中文（待用户提供官方名）

  // 底栏
  随机种子: 'Hạt giống ngẫu nhiên',
  自动: 'Tự động',
  最大回合: 'Số lượt tối đa',
  '8（固定）': '8 (cố định)',
  我方士气: 'Sĩ khí phe ta',
  敌方士气: 'Sĩ khí phe địch',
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
  骑兵: 'Kỵ Binh',
  步兵: 'Bộ Binh',
  弓兵: 'Cung Binh',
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
  // 四维属性（2026-12-30 术语表：攻击→Công、防御→Thủ、谋略→Mưu、速度→Tốc）
  攻击: 'Công',
  防御: 'Thủ',
  谋略: 'Mưu',
  速度: 'Tốc',
  // 详情页按钮 / 陈寿特性槽（暂定）
  放入阵容: 'Đưa vào đội',
  移除武将: 'Gỡ tướng',
  卸下副将: 'Gỡ phó tướng',
  陈寿特性: 'Đặc tính Trần Thọ',
  '点击使用陈寿特性（一名武将仅能使用一种）': 'Nhấn để dùng đặc tính Trần Thọ (mỗi tướng chỉ dùng một loại)',
  放入阵容后可使用陈寿特性: 'Đưa vào đội rồi mới dùng được đặc tính Trần Thọ',
  清除陈寿特性: 'Xóa đặc tính Trần Thọ',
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

  // 预设（第四批 · main.ts 通知 / 报错）
  '本机存储不可用，预设仅在本次会话内有效': "Bộ nhớ máy không khả dụng, team có sẵn chỉ giữ trong phiên này",
  '热门「{0}」': "Team meta「{0}」",
  '队内重复武将（{0}）': "Tướng bị trùng trong đội ({0})",
  '队内互斥：「{0}」与「{1}」不能同队': "Xung đột trong đội: 「{0}」 và 「{1}」 không thể cùng đội",
  '预设已达 {0} 条上限，请先删除不用的预设': "Team có sẵn đã đạt giới hạn {0} mục, hãy xóa bớt trước",
  预设名不能为空: "Tên team có sẵn không được để trống",
  '已覆盖预设 {0}（{1}）': "Đã ghi đè team có sẵn {0} ({1})",
  '已保存预设 {0}（{1}）': "Đã lưu team có sẵn {0} ({1})",
  '{0}还没有武将，先配置队伍再保存': "{0} chưa có tướng, hãy xếp đội trước khi lưu",
  '{0}还没有武将，先配置队伍再保存预设': "{0} chưa có tướng, hãy xếp đội trước khi lưu team có sẵn",
  '热门预设「{0}」无法复制：{1}': "Không sao chép được team nổi bật 「{0}」: {1}",
  '一个武将都没认出来，没法存预设': "Không nhận ra tướng nào, không thể lưu team có sẵn",
  '识别结果不能直接存：{0}': "Kết quả nhận diện không lưu trực tiếp được: {0}",
  '预设 {0} 无法上场：{1}': "Team có sẵn {0} không thể vào trận: {1}",
  '已上场预设 {0} → {1}': "Đã đưa team có sẵn {0} vào {1}",
  '预设不存在（可能已被删除）': "Team có sẵn không tồn tại (có thể đã bị xóa)",
  '已删除预设 #{0}「{1}」（编号不再复用）': "Đã xóa team có sẵn #{0}「{1}」 (số thứ tự không dùng lại)",
  '保存预设 · {0}': "Lưu team có sẵn · {0}",
  '把当前{0}的三将配置（战法 / 兵种转换 / 宝物 / 属性加点）存为预设，下次一键上场': "Lưu cấu hình 3 tướng của {0} (chiến pháp / chuyển binh chủng / bảo vật / điểm thuộc tính) thành team có sẵn, lần sau vào trận chỉ cần một chạm",

  // 主界面（第六批 · 暂定）
  安卓下载: "Tải SDK",
  "点击选择 {0}": "{0}",
  大营: "Đại doanh",
  中军: "Trung quân",
  前锋: "Tiên phong",
  下架: "Tướng ngừng phát hành",
  "搜索武将名 / 拼音 / 势力 / SP…": "Tìm tên tướng / thế lực / SP…",
  "显示下架武将（{0}）": "Hiện tướng ngừng phát hành ({0})",

  // 统计胜率 · 四档与木桩（第五批，用户定）
  木桩队伍: "Dummy team",
  斩首胜: "Thắng do đại doanh chết",
  斩首负: "Thua do đại doanh chết",
  优势平: "Hòa trên thế thắng",
  劣势平: "Hòa trên thế thua",
  战损比: "Tỉ lệ thua",
  "已把预设 {0} 设为{1}（伤害测试敌方，实验室里可「切回侍卫」）": "Đã đặt team có sẵn {0} làm {1} (địch trong thử sát thương, trong phòng thử có thể 「切回侍卫」)",

  // 上阵 / 互斥（第四批）
  '互斥冲突：「{0}」与所选武将不能同队（同名/SP 武将互斥）': "Xung đột: 「{0}」 và tướng đã chọn không thể cùng đội (trùng tên / SP loại trừ nhau)",
  '「{0}」已在{1}上阵（同一队伍不能重复武将）': "「{0}」 đã có trong {1} (một đội không thể có hai tướng trùng nhau)",
  '「{0}」已在{1}（同一队伍不能重复武将）': "「{0}」 đã có trong {1} (một đội không thể có hai tướng trùng nhau)",
  '每名武将最多携带 2 个装配战法（主战法不占位，共最多 3 个）': "Mỗi tướng mang tối đa 2 chiến pháp trang bị (chiến pháp chính không chiếm chỗ, tối đa 3 tổng)",

  // 运行 / 战报 / 同步（第四批）
  '配将区已同步：AI配将 页面写回了新方案': "Khu xếp tướng đã đồng bộ: trang AI xếp tướng đã ghi phương án mới",
  'AI配将进行中，点这里回去看': "AI xếp tướng đang chạy, bấm đây để quay lại xem",
  'AI配将：和配将台同一页，来回切换不会中断': "AI xếp tướng: cùng trang với bàn xếp tướng, chuyển qua lại không bị gián đoạn",
  '模拟失败：{0}': "Mô phỏng thất bại: {0}",
  '推演失败：{0}': "Mô phỏng diễn biến thất bại: {0}",
  '红蓝两队都至少需要 1 名武将': "Hai đội đỏ và xanh đều cần ít nhất 1 tướng",
  红队胜: "Đội đỏ thắng",
  蓝队胜: "Đội xanh thắng",
  平局: "Hòa",
  '{0} · {1} 回合': "{0} · {1} lượt",
  '种子 {0} · 红队剩余 {1} ｜ 蓝队剩余 {2}': "Hạt giống {0} · Đội đỏ còn {1} ｜ Đội xanh còn {2}",
  战报视图: "Chế độ chiến báo",
  简略: "Tóm tắt",
  统计: "Thống kê",
  统计胜率: "Thống kê tỉ lệ thắng",
  再打一场: "Đánh thêm một trận",

  // 设置弹窗（第九批 · 直译，暂定）
  "① 模型接入": "① Liên kết model",
  "接口地址": "Địa chỉ API",
  "模型": "Model",
  "密钥": "Secret",
  "选择武将": "Chọn tướng",
  "密钥只存在本机浏览器里，直连厂商；本页不发往任何服务器。": "Khóa chỉ được lưu trong trình duyệt này, kết nối thẳng tới nhà cung cấp; trang này không gửi đi bất kỳ máy chủ nào.",
  "② 额度与确认": "② Hạn mức và xác nhận",
  "调用次数上限": "Giới hạn số lần gọi",
  "场次上限": "Giới hạn số trận",
  "词元上限": "Giới hạn token",
  "超过多少场先问": "Hỏi trước khi vượt số trận",
  "长搜索先问我（报价 + 确认后才跑）": "Tìm kiếm dài: hỏi tôi trước (báo giá + xác nhận rồi mới chạy)",
  "③ 我的 box": "③ Acc của tôi",
  "严格按我的 box 推荐（与「我的 box」面板同一个开关，只有一份状态）：**配将搜索**只在你有的将法里选；方案里出现没有的将法会被标出来、不能一键应用（比较 / 测算不受它限制）": "Bám sát Acc của tôi khi gợi ý (cùng một công tắc với bảng 「Acc của tôi」): **tìm tướng** chỉ chọn trong các chiến pháp bạn có; phương án có chiến pháp bạn không có sẽ bị đánh dấu và không áp dụng bằng một chạm được (so sánh / tính toán không bị giới hạn)",
  "④ 数据": "④ Dữ liệu",
  "清空跑批缓存": "Xóa bộ nhớ đệm chạy lô",
  "清空当前会话": "Xóa phiên hiện tại",
  "清空偏好档案": "Xóa hồ sơ sở thích",
  "清空我的 box": "Xóa Acc của tôi",
  "键名：": "Tên khóa: ",
  "⑤ 调试": "⑤ Gỡ lỗi",
  "干跑（不联网、不花 token，链路完全一样）": "Chạy thử (không kết nối mạng, không tốn token, luồng xử lý y hệt)",
  "改动即时生效并落盘": "Thay đổi có hiệu lực ngay và được lưu",
  "完成": "Xong",
  "已清空跑批缓存": "Đã xóa bộ nhớ đệm chạy lô",
  "已清空当前会话（刷新后从空白开始）": "Đã xóa phiên hiện tại (tải lại trang sẽ bắt đầu từ trống)",
  "已清空偏好档案": "Đã xóa hồ sơ sở thích",
  "已清空我的 box（当前 {0} 个档案）": "Đã xóa Acc của tôi (hiện có {0} hồ sơ)",
});
