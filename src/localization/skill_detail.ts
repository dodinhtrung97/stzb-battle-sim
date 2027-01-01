/**
 * Vietnamese text for the skill detail page: mechanism names, scene labels, Baijia set names and target phrases.
 * Keys are the Chinese source text; callers fall back to Chinese when a key is missing.
 * Status mechanisms use the same wording as STATUS_VI in `status_effects.ts`.
 * Stat terms: 攻击 → Công, 防御 → Thủ, 谋略 → Mưu, 速度 → Tốc.
 * All entries are provisional; see docs/UI-越南语-待确认.md.
 */

/** Mechanism names, without the scene suffix. */
export const MECHANISM_VI: Readonly<Record<string, string>> = Object.freeze({
  模拟一次普通攻击: 'Mô phỏng một đòn thường',
  对攻击范围进行普通攻击: 'Đòn thường trong phạm vi tấn công',
  合击: 'Hợp kích',
  伤害率波动上限: 'Giới hạn trên tỷ lệ sát thương dao động',
  伤害率波动下限: 'Giới hạn dưới tỷ lệ sát thương dao động',
  多个效果共用次数: 'Nhiều hiệu quả dùng chung số lần',
  受兵种伤害: 'Nhận sát thương từ binh chủng',
  '受兵种伤害+': 'Nhận sát thương từ binh chủng +',
  '受兵种伤害-': 'Nhận sát thương từ binh chủng -',
  攻击属性提高: 'Tăng thuộc tính Công',
  防御属性提高: 'Tăng thuộc tính Thủ',
  谋略属性提高: 'Tăng thuộc tính Mưu',
  速度属性提高: 'Tăng thuộc tính Tốc',
  攻城属性提高: 'Tăng thuộc tính công thành',
  攻击距离提高: 'Tăng khoảng cách công kích',
  兵力上限提高: 'Tăng giới hạn binh lực',
  额外参数: 'Tham số bổ sung',
  数值变化: 'Thay đổi giá trị',
  士气提升: 'Tăng sĩ khí',
  士气降低: 'Giảm sĩ khí',
  战法等级提升: 'Tăng cấp chiến pháp',
  规避负面效果: 'Né hiệu quả bất lợi',
  战法目标数提升: 'Tăng số mục tiêu chiến pháp',
  抵御: 'Kháng cự',
  无法受到来自友军的有益战法影响: 'Không chịu hiệu quả có lợi từ chiến pháp đồng minh',
  不受指挥战法影响: 'Không chịu ảnh hưởng chiến pháp chỉ huy',
  '子技能（有益）': 'Chiến pháp phụ (có lợi)',
  '子技能（有害）': 'Chiến pháp phụ (có hại)',
  '傀儡（有益）': 'Con rối (có lợi)',
  '傀儡（有害）': 'Con rối (có hại)',
  伤害分摊: 'Chia sẻ sát thương',
  远攻: 'Viễn công',
  '再次发动武将主动战法（跳过所有准备回合）': 'Phát động lại chiến pháp chủ động (bỏ qua mọi lượt chuẩn bị)',
  再次发动武将主动战法: 'Phát động lại chiến pháp chủ động (bỏ qua mọi lượt chuẩn bị)',
  再次发动武将追击战法: 'Phát động lại chiến pháp truy kích',
  发动率提高: 'Tăng tỷ lệ phát động',
  解锁效果: 'Mở khóa hiệu quả',
  替换效果: 'Thay thế hiệu quả',
  替换指定战法: 'Thay thế chiến pháp chỉ định',
  生效几率提高: 'Tăng xác suất có hiệu lực',
  '额外触发刚施加的效果   ': 'Kích hoạt thêm hiệu quả vừa áp dụng',
  额外触发刚施加的效果: 'Kích hoạt thêm hiệu quả vừa áp dụng',
  触发指定效果: 'Kích hoạt hiệu quả chỉ định',
  触发效果: 'Kích hoạt hiệu quả',
  移除效果: 'Gỡ hiệu quả',
  '触发效果（受属性影响）': 'Kích hoạt hiệu quả (chịu ảnh hưởng thuộc tính)',
  无视敌方属性: 'Bỏ qua thuộc tính địch',
  战法有效距离提高: 'Tăng khoảng cách hiệu quả chiến pháp',
  战法有效距离降低: 'Giảm khoảng cách hiệu quả chiến pháp',
  无法成为普通攻击目标: 'Không thể là mục tiêu đòn thường',
  无法成为主动战法目标: 'Không thể là mục tiêu chiến pháp chủ động',
  无法成为追击战法目标: 'Không thể là mục tiêu chiến pháp truy kích',
  幻化: 'Huyễn hóa',
  连击: 'Liên kích',
  攻击属性降低: 'Giảm thuộc tính Công',
  防御属性降低: 'Giảm thuộc tính Thủ',
  谋略属性降低: 'Giảm thuộc tính Mưu',
  速度属性降低: 'Giảm thuộc tính Tốc',
  攻城属性降低: 'Giảm thuộc tính công thành',
  攻击距离降低: 'Giảm khoảng cách công kích',
  不可回复兵力: 'Không thể hồi phục binh lực',
  命名flag: 'Cờ định danh',
  免疫围困: 'Miễn nhiễm vây khốn',
  受到燃烧效果伤害提高: 'Nhận sát thương hiệu quả Cháy tăng',
  受到燃烧效果伤害降低: 'Nhận sát thương hiệu quả Cháy giảm',
  发动率降低: 'Giảm tỷ lệ phát động',
  生效几率降低: 'Giảm xác suất có hiệu lực',
  特殊伤害提高: 'Sát thương đặc biệt tăng',
  特殊伤害降低: 'Sát thương đặc biệt giảm',
  受到特殊伤害提高: 'Nhận sát thương đặc biệt tăng',
  受到特殊伤害降低: 'Nhận sát thương đặc biệt giảm',
  造成恢复效果提高: 'Hiệu quả hồi phục gây ra tăng',
  造成恢复效果降低: 'Hiệu quả hồi phục gây ra giảm',
  受到恢复效果提高: 'Hiệu quả hồi phục nhận vào tăng',
  受到恢复效果降低: 'Hiệu quả hồi phục nhận vào giảm',
  攻击伤害: 'Sát thương Công',
  策略攻击伤害: 'Sát thương Mưu Công',
  动摇: 'Dao động',
  恐慌: 'Hoảng loạn',
  燃烧: 'Cháy',
  妖术: 'Yêu thuật',
  火攻: 'Hỏa công',
  控制延长: 'Kéo dài khống chế',
  全体控制延长: 'Kéo dài khống chế toàn thể',
  效果减少1次: 'Giảm 1 lần hiệu quả',
  普通攻击伤害提高: 'Sát thương đòn thường tăng',
  主动战法伤害提高: 'Sát thương chiến pháp chủ động tăng',
  被动战法伤害提高: 'Sát thương chiến pháp bị động tăng',
  指挥战法伤害提高: 'Sát thương chiến pháp chỉ huy tăng',
  追击战法伤害提高: 'Sát thương chiến pháp truy kích tăng',
  普通攻击伤害降低: 'Sát thương đòn thường giảm',
  主动战法伤害降低: 'Sát thương chiến pháp chủ động giảm',
  被动战法伤害降低: 'Sát thương chiến pháp bị động giảm',
  指挥战法伤害降低: 'Sát thương chiến pháp chỉ huy giảm',
  追击战法伤害降低: 'Sát thương chiến pháp truy kích giảm',
  受到普通攻击伤害提高: 'Nhận sát thương đòn thường tăng',
  受到主动战法伤害提高: 'Nhận sát thương chiến pháp chủ động tăng',
  受到被动战法伤害提高: 'Nhận sát thương chiến pháp bị động tăng',
  受到指挥战法伤害提高: 'Nhận sát thương chiến pháp chỉ huy tăng',
  受到追击战法伤害提高: 'Nhận sát thương chiến pháp truy kích tăng',
  受到普通攻击伤害降低: 'Nhận sát thương đòn thường giảm',
  受到主动战法伤害降低: 'Nhận sát thương chiến pháp chủ động giảm',
  受到被动战法伤害降低: 'Nhận sát thương chiến pháp bị động giảm',
  受到指挥战法伤害降低: 'Nhận sát thương chiến pháp chỉ huy giảm',
  受到追击战法伤害降低: 'Nhận sát thương chiến pháp truy kích giảm',
  急救: 'Cấp cứu',
  休整: 'Hồi phục',
  增加1个控制目标: 'Thêm 1 mục tiêu khống chế',
  效果增加1回合: 'Tăng thêm 1 lượt hiệu quả',
  效果增加1次: 'Tăng thêm 1 lần hiệu quả',
  伤害吸收: 'Hấp thụ sát thương',
  伤害释放: 'Giải phóng sát thương',
  同心: 'Đồng tâm',
  处于混乱状态受伤害提高: 'Nhận sát thương khi Hỗn loạn tăng',
  处于犹豫状态受伤害提高: 'Nhận sát thương khi Do dự tăng',
  处于暴走状态受伤害提高: 'Nhận sát thương khi Nóng giận tăng',
  处于怯战状态受伤害提高: 'Nhận sát thương khi Khiếp chiến tăng',
  处于混乱状态受伤害降低: 'Nhận sát thương khi Hỗn loạn giảm',
  处于犹豫状态受伤害降低: 'Nhận sát thương khi Do dự giảm',
  处于暴走状态受伤害降低: 'Nhận sát thương khi Nóng giận giảm',
  处于怯战状态受伤害降低: 'Nhận sát thương khi Khiếp chiến giảm',
  混乱: 'Hỗn loạn',
  犹豫: 'Do dự',
  暴走: 'Nóng giận',
  援护: 'Yểm hộ',
  挑衅: 'Khiêu khích',
  承担攻击伤害: 'Gánh sát thương tấn công',
  洞察: 'Động Sát',
  看破: 'Nhìn thấu',
  镇静: 'Trấn tĩnh',
  规避: 'Lẩn tránh',
  无视规避: 'Bỏ qua lẩn tránh',
  受到攻击伤害提高: 'Nhận sát thương tấn công tăng',
  受到攻击伤害降低: 'Nhận sát thương tấn công giảm',
  受到策略攻击伤害提高: 'Nhận sát thương Mưu Công tăng',
  受到策略攻击伤害降低: 'Nhận sát thương Mưu Công giảm',
  受到友军攻击伤害提高: 'Nhận sát thương tấn công từ đồng minh tăng',
  受到友军攻击伤害降低: 'Nhận sát thương tấn công từ đồng minh giảm',
  受到友军策略攻击伤害提高: 'Nhận sát thương Mưu Công từ đồng minh tăng',
  受到友军策略攻击伤害降低: 'Nhận sát thương Mưu Công từ đồng minh giảm',
  攻击伤害提高: 'Sát thương tấn công tăng',
  攻击伤害降低: 'Sát thương tấn công giảm',
  策略攻击伤害提高: 'Sát thương Mưu Công tăng',
  策略攻击伤害降低: 'Sát thương Mưu Công giảm',
  反射: 'Phản xạ',
  攻心: 'Công tâm',
  先攻: 'Tiên công',
  分兵: 'Phân binh',
  株杀: 'Tru diệt',
  反击: 'Phản kích',
  怯战: 'Khiếp chiến',
  无视反击: 'Bỏ qua phản kích',
  先手: 'Tiên thủ',
  无视兵种相克: 'Bỏ qua khắc chế binh chủng',
  减少自带战法准备回合: 'Giảm lượt chuẩn bị chiến pháp tự mang',
  减少通用战法准备回合: 'Giảm lượt chuẩn bị chiến pháp thông dụng',
  增加主战法准备回合: 'Tăng lượt chuẩn bị chiến pháp chính',
  免疫混乱: 'Miễn nhiễm Hỗn loạn',
  免疫犹豫: 'Miễn nhiễm Do dự',
  免疫暴走: 'Miễn nhiễm Nóng giận',
  免疫怯战: 'Miễn nhiễm Khiếp chiến',
  木材收益提升: 'Tăng sản lượng gỗ',
  石头收益提升: 'Tăng sản lượng đá',
  铁矿收益提升: 'Tăng sản lượng sắt',
  粮食收益提升: 'Tăng sản lượng lương thực',
  钱收益提升: 'Tăng sản lượng tiền',
  经验值收益提升: 'Tăng kinh nghiệm',
  受弓兵伤害降低: 'Nhận sát thương binh Cung giảm',
  受步兵伤害降低: 'Nhận sát thương binh Bộ giảm',
  受骑兵伤害降低: 'Nhận sát thương binh Kỵ giảm',
  对NPC伤害提高: 'Sát thương lên NPC tăng',
  无法行动: 'Không thể hành động',
  无法发动主动战法: 'Không thể phát động chiến pháp chủ động',
  不分敌我目标: 'Mục tiêu không phân địch ta',
  不能普通攻击: 'Không thể đòn thường',
});

/** Scene suffixes shown in parentheses after a mechanism name. */
export const MECHANISM_SCENE_VI: Readonly<Record<string, string>> = Object.freeze({
  预备: 'Chuẩn bị',
  设施: 'Công trình',
});

/** Baijia set names (`BAIJIA_SKILL_META.setName`), provisional: transliteration plus meaning. */
export const BAIJIA_SET_VI: Readonly<Record<string, string>> = Object.freeze({
  慈悲: 'Từ bi',
  调伏: 'Điều phục',
  般若: 'Bát-nhã',
  禅悟: 'Thiền ngộ',
  清净: 'Thanh tịnh',
  靖边: 'Tĩnh biên',
  挫锐: 'Tỏa nhuệ',
  选锋: 'Tuyển phong',
  振旅: 'Chấn lữ',
  坚壁: 'Kiên bích',
  汪: 'Uông',
  汪汪汪: 'Uông uông uông',
  嗷呜: 'Ngao ô',
  鹿鸣: 'Lộc minh',
  鹿踪: 'Lộc tung',
  鹿影: 'Lộc ảnh',
  息交: 'Tức giao',
  守拙: 'Thủ chuyết',
  晏如: 'Yến như',
  结庐: 'Kết lư',
  挂印: 'Quải ấn',
});

/** Complete target phrases, replaced before TARGET_TOKENS so they are not split into words. */
const TARGET_PHRASES: Array<[string, string]> = [
  ['敌军单体', 'Đơn địch'],
  ['敌军群体', 'Nhóm địch'],
  ['敌军全体', 'Toàn bộ địch'],
  ['我军单体', 'Đơn quân ta'],
  ['我军群体', 'Nhóm quân ta'],
  ['我军全体', 'Toàn quân ta'],
  ['友军单体', 'Đơn đồng minh'],
  ['友军群体', 'Nhóm đồng minh'],
  ['友军全体', 'Toàn bộ đồng minh'],
  ['敌我群体', 'Nhóm địch-ta'],
  ['敌我全体', 'Toàn bộ địch-ta'],
  ['敌友单体', 'Đơn địch-bạn'],
  ['攻击目标', 'Mục tiêu tấn công'],
  ['自己', 'Bản thân'],
  ['自身', 'Bản thân'],
];

/** Word-level fallback for text that TARGET_PHRASES does not cover. */
const TARGET_TOKENS: Array<[string, string]> = [
  ['有效距离内', 'trong phạm vi hiệu quả'],
  ['敌军', 'địch'],
  ['我军', 'quân ta'],
  ['友军', 'đồng minh'],
  ['敌我', 'địch-ta'],
  ['敌友', 'địch-bạn'],
  ['全体', 'toàn bộ'],
  ['群体', 'nhóm'],
  ['单体', 'đơn'],
  ['目标', 'mục tiêu'],
];

/** A target count limited to the effective range, such as "（有效距离内3个目标）" or "(有效距离内2-3目标)". */
const IN_RANGE_COUNT_SUFFIX = /[（(]\s*有效距离内\s*([\d-]+)\s*个?目标\s*[）)]/g;

/** A bare target count, such as "(2)" or "(2-3)". */
const BARE_COUNT_SUFFIX = /\((\d(?:-\d)?)\)/g;

function replaceAllPairs(text: string, pairs: ReadonlyArray<readonly [string, string]>): string {
  return pairs.reduce((result, [source, translation]) => result.split(source).join(translation), text);
}

/** Translates a skill's target phrase into Vietnamese. Unknown fragments are kept as they are. */
export function targetPhraseVi(zh: string): string {
  const withCounts = zh
    .trim()
    .replace(IN_RANGE_COUNT_SUFFIX, ' (trong phạm vi hiệu quả $1 mục tiêu)')
    .replace(BARE_COUNT_SUFFIX, ' ($1 mục tiêu)');
  const withPhrases = replaceAllPairs(withCounts, TARGET_PHRASES);
  return replaceAllPairs(withPhrases, TARGET_TOKENS).replace(/\s+/g, ' ').trim();
}

/** Translates a "name(scene)" mechanism label. An unknown name or scene stays in Chinese. */
export function mechanismLabelVi(label: string): string {
  const m = label.match(/^(.*)\(([^()]*)\)$/);
  const name = m ? m[1] : label;
  const scene = m ? m[2] : '';
  const key = name.trim();
  const nameVi = MECHANISM_VI[key] ?? name;
  if (!m) return nameVi;
  return `${nameVi} (${MECHANISM_SCENE_VI[scene] ?? scene})`;
}
