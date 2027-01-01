/** Full trait names. */
const CHENSHOU_FULL_NAME_VI: Readonly<Record<string, string>> = {
  '陈寿·出师·持重': 'Trần Thọ · Xuất sư · Trì trọng',
  '陈寿·出师·争先': 'Trần Thọ · Xuất sư · Tranh tiên',
  '陈寿·纵横': 'Trần Thọ · Tung hoành',
  '陈寿·精进·攻': 'Trần Thọ · Tinh tiến · Công',
  '陈寿·精进·防': 'Trần Thọ · Tinh tiến · Thủ',
  '陈寿·精进·谋': 'Trần Thọ · Tinh tiến · Mưu',
  '陈寿·精进·速': 'Trần Thọ · Tinh tiến · Tốc',
  '陈寿·砥砺': 'Trần Thọ · Chí lệ',
  '陈寿·敏学': 'Trần Thọ · Mẫn học',
  '陈寿·昂扬·攻': 'Trần Thọ · Ngang dương · Công',
  '陈寿·昂扬·谋': 'Trần Thọ · Ngang dương · Mưu',
  '陈寿·审慎·攻': 'Trần Thọ · Thẩm thận · Công',
  '陈寿·审慎·谋': 'Trần Thọ · Thẩm thận · Mưu',
  '陈寿·征募·速': 'Trần Thọ · Chinh mộ · Tốc',
  '陈寿·征募·俭': 'Trần Thọ · Chinh mộ · Kiệm',
  '陈寿·长驱': 'Trần Thọ · Trường khu',
  '陈寿·拔城': 'Trần Thọ · Bạt thành',
};

/** Short trait names, used in the list and the right-column heading. */
const CHENSHOU_SHORT_NAME_VI: Readonly<Record<string, string>> = {
  '出师·持重': 'Xuất sư · Trì trọng',
  '出师·争先': 'Xuất sư · Tranh tiên',
  纵横: 'Tung hoành',
  '精进·攻': 'Tinh tiến · Công',
  '精进·防': 'Tinh tiến · Thủ',
  '精进·谋': 'Tinh tiến · Mưu',
  '精进·速': 'Tinh tiến · Tốc',
  砥砺: 'Chí lệ',
  敏学: 'Mẫn học',
  '昂扬·攻': 'Ngang dương · Công',
  '昂扬·谋': 'Ngang dương · Mưu',
  '审慎·攻': 'Thẩm thận · Công',
  '审慎·谋': 'Thẩm thận · Mưu',
  '征募·速': 'Chinh mộ · Tốc',
  '征募·俭': 'Chinh mộ · Kiệm',
  长驱: 'Trường khu',
  拔城: 'Bạt thành',
};

/** Trait effect descriptions. */
const CHENSHOU_EFFECT_VI: Readonly<Record<string, string>> = {
  '令武将的统率值提升0.5，并提升一定的属性，不同武将有所不同': 'Tăng 0.5 Cost cho tướng, đồng thời tăng một số thuộc tính tùy theo từng tướng',
  '令武将的统率值降低0.5': 'Giảm 0.5 Cost của tướng',
  '令武将改为享受特定阵营的战斗、政策加成': 'Khiến tướng hưởng gia thành chiến đấu và chính sách của phe được chỉ định',
  '提升武将4%-10%的攻击属性': 'Tăng 4%-10% thuộc tính Công của tướng',
  '提升武将4%-10%的防御属性': 'Tăng 4%-10% thuộc tính Thủ của tướng',
  '提升武将4%-10%的谋略属性': 'Tăng 4%-10% thuộc tính Mưu của tướng',
  '提升武将4%-10%的速度属性': 'Tăng 4%-10% thuộc tính Tốc của tướng',
  '提升武将总计6-12点属性，随机分配到攻击、防御、谋略、速度': 'Tăng tổng cộng 6-12 điểm thuộc tính, phân bổ ngẫu nhiên vào Công, Thủ, Mưu, Tốc',
  '提升武将星级至五星，并随机大幅提升属性，有概率进阶高级兵种': 'Nâng tướng lên 5 sao, đồng thời tăng mạnh ngẫu nhiên thuộc tính, có xác suất thăng cấp binh chủng cao hơn',
  '战斗开始后，武将造成的攻击伤害提升4%-10%': 'Sau khi trận chiến bắt đầu, sát thương Công tướng gây ra tăng 4%-10%',
  '战斗开始后，武将造成的策略伤害提升4%-10%': 'Sau khi trận chiến bắt đầu, sát thương Mưu Công tướng gây ra tăng 4%-10%',
  '战斗开始后，武将受到的攻击伤害降低4%-10%': 'Sau khi trận chiến bắt đầu, sát thương Công tướng nhận vào giảm 4%-10%',
  '战斗开始后，武将受到的策略伤害降低4%-10%': 'Sau khi trận chiến bắt đầu, sát thương Mưu Công tướng nhận vào giảm 4%-10%',
  '自身征兵所需时间降低5%': 'Giảm 5% thời gian chiêu mộ của bản thân',
  '自身征兵资源消耗降低5%': 'Giảm 5% tài nguyên chiêu mộ tiêu hao của bản thân',
  '自身行军速度提升10': 'Tăng 10 tốc độ hành quân của bản thân',
  '自身的攻城属性提升8': 'Tăng 8 thuộc tính công thành của bản thân',
};

/** Notes on how the engine treats each trait. */
const CHENSHOU_NOTE_VI: Readonly<Record<string, string>> = {
  '包内只给统率 +0.5；「提升一定的属性，不同武将有所不同」无区间数据 → 只结算统率': 'Dữ liệu gốc chỉ có Cost +0.5; phần "tăng một số thuộc tính tùy tướng" không có dữ liệu khoảng → chỉ tính Cost',
  '需选定目标阵营；结算时把该武将的阵营改为所选阵营（影响阵营加成计数）': 'Cần chọn phe mục tiêu; khi tính, phe của tướng được đổi thành phe đã chọn (ảnh hưởng đếm gia thành phe)',
  '包内为随机分配 → 引擎禁随机：总量滑杆 + 玩家自行分配到四维（合计 = 总量）': 'Dữ liệu gốc phân bổ ngẫu nhiên → engine cấm ngẫu nhiên: thanh tổng + tự phân bổ vào bốn thuộc tính (tổng = tổng điểm)',
  '「随机大幅提升属性」包内无区间 → 不结算数值；只作星级/兵种进阶提示，不参与战斗模拟': '"Tăng mạnh thuộc tính ngẫu nhiên" không có khoảng trong dữ liệu → không tính số liệu; chỉ là gợi ý sao / binh chủng, không tham gia mô phỏng',
  '内政（征兵时间）——战斗模拟器量不出，仅 UI 展示': 'Nội chính (thời gian chiêu mộ) — mô phỏng chiến đấu không đo được, chỉ hiển thị trên UI',
  '内政（征兵资源）——战斗模拟器量不出，仅 UI 展示': 'Nội chính (tài nguyên chiêu mộ) — mô phỏng chiến đấu không đo được, chỉ hiển thị trên UI',
  '大地图行军速度——战斗模拟器量不出，仅 UI 展示': 'Tốc độ hành quân trên bản đồ lớn — mô phỏng chiến đấu không đo được, chỉ hiển thị trên UI',
  '攻城属性——引擎无攻城维（对部队战斗无影响），仅 UI 展示': 'Thuộc tính công thành — engine không có chiều công thành (không ảnh hưởng chiến đấu), chỉ hiển thị trên UI',
};

/**
 * Vietnamese text for Chen Shou traits (season feature), keyed by the Chinese source text.
 * Callers fall back to Chinese when a key is missing.
 * Stat terms: 攻击 → Công, 防御 → Thủ, 谋略 → Mưu, 速度 → Tốc.
 * All entries are provisional and unchecked against the official client.
 */
export const CHENSHOU_VI: Readonly<Record<string, string>> = Object.freeze({
  ...CHENSHOU_FULL_NAME_VI,
  ...CHENSHOU_SHORT_NAME_VI,
  ...CHENSHOU_EFFECT_VI,
  ...CHENSHOU_NOTE_VI,
});
