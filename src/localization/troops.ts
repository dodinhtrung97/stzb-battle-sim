/**
 * Vietnamese text for the secondary troop (troop conversion) page: troop names, lines, shared traits and exclusive traits.
 * Keys are the Chinese source text; callers fall back to Chinese when a key is missing.
 * Stat terms: 攻击 → Công, 防御 → Thủ, 谋略 → Mưu, 速度 → Tốc.
 * All entries are provisional and unchecked against the official client.
 */

/** Secondary troop names. */
export const TROOP_VI: Readonly<Record<string, string>> = Object.freeze({
  长弓兵: 'Trường cung binh',
  弩兵: 'Nỗ binh',
  死士: 'Tử sĩ',
  连弩兵: 'Liên nỗ binh',
  火矢兵: 'Hỏa thỉ binh',
  无当飞军: 'Vô Đương Phi Quân',
  乡勇弓手: 'Hương dũng cung thủ',
  丹阳兵: 'Đan Dương binh',
  黄巾长弓: 'Hoàng Cân trường cung',
  解烦兵: 'Giải Phiền binh',
  白波长弓: 'Bạch Ba trường cung',
  黑山长弓: 'Hắc Sơn trường cung',
  耕战营: 'Canh Chiến doanh',
  青囊兵: 'Thanh Nang binh',
  重步兵: 'Trọng bộ binh',
  长枪兵: 'Trường thương binh',
  禁卫: 'Cấm vệ',
  藤甲兵: 'Đằng giáp binh',
  蛮兵: 'Man binh',
  飞熊军: 'Phi Hùng quân',
  舷卫: 'Huyền vệ',
  黄巾兵: 'Hoàng Cân binh',
  大戟士: 'Đại kích sĩ',
  白毦兵: 'Bạch mao binh',
  乡勇步卒: 'Hương dũng bộ tốt',
  白波轻步: 'Bạch Ba khinh bộ',
  黑山轻步: 'Hắc Sơn khinh bộ',
  陷阵营: 'Hãm Trận doanh',
  黄巾轻步: 'Hoàng Cân khinh bộ',
  重垣军: 'Trọng viên quân',
  白衣死士: 'Bạch y tử sĩ',
  重骑兵: 'Trọng kỵ binh',
  轻骑兵: 'Khinh kỵ binh',
  弓骑兵: 'Cung kỵ binh',
  铁骑兵: 'Thiết kỵ binh',
  象兵: 'Tượng binh',
  羽林骑: 'Vũ Lâm kỵ',
  白马义从: 'Bạch Mã nghĩa tòng',
  虎豹骑: 'Hổ Báo kỵ',
  乡勇轻骑: 'Hương dũng khinh kỵ',
  黄巾轻骑: 'Hoàng Cân khinh kỵ',
  白波轻骑: 'Bạch Ba khinh kỵ',
  黑山轻骑: 'Hắc Sơn khinh kỵ',
  西凉铁骑: 'Tây Lương thiết kỵ',
  伏龙军: 'Phục Long quân',
  木牛流马: 'Mộc Ngưu Lưu Mã',
});

/** Troop lines. */
export const FAMILY_VI: Readonly<Record<string, string>> = Object.freeze({
  步兵系: 'Hệ bộ binh',
  弓兵系: 'Hệ cung binh',
  骑兵系: 'Hệ kỵ binh',
});

/** Shared traits from the troop line pool. */
export const TRAIT_VI: Readonly<Record<string, string>> = Object.freeze({
  守备: 'Phòng bị',
  利刃: 'Lợi nhẫn',
  列阵: 'Liệt trận',
  勇毅: 'Dũng nghị',
  文韬: 'Văn thao',
  地利: 'Địa lợi',
  齐射: 'Tề xạ',
  直射: 'Trực xạ',
  散射: 'Tản xạ',
  迂回: 'Vu hồi',
  出奇: 'Xuất kỳ',
  疾行: 'Tật hành',
  难测: 'Khó đoán',
  扰后: 'Nhiễu hậu',
  挫锐: 'Áp chế nhuệ khí',
});

/** Exclusive traits (built into the troop, not replaceable), keyed by the full source sentence. */
export const EXCLUSIVE_TRAIT_VI: Readonly<Record<string, string>> = Object.freeze({
  '先发：前 2 回合优先行动': 'Tiên phát: 2 lượt đầu ưu tiên hành động',
  '远离：攻击距离 +1': 'Viễn ly: khoảng cách công kích +1',
  '弩弓：造成的所有伤害提高 8%': 'Nỗ cung: mọi sát thương gây ra +8%',
  '无畏：攻击、防御、谋略 +18': 'Vô úy: Công, Thủ, Mưu +18',
  '短兵：攻击距离 −1': 'Đoản binh: khoảng cách công kích −1',
  '连射：每回合 30% 再普攻一次，首回合必定': 'Liên xạ: mỗi lượt 30% đánh thường thêm một lần, lượt đầu chắc chắn',
  '火矢：火攻、燃烧造成的伤害 +20%': 'Hỏa thỉ: sát thương Hỏa công, Cháy +20%',
  '点燃：普攻后额外触发目标身上已有燃烧一次': 'Điểm hỏa: sau đòn thường, kích hoạt thêm một lần Cháy đang có trên mục tiêu',
  '隐蔽：非建筑领地受到所有伤害 −10%（无地图时默认生效）': 'Ẩn nấp: trên lãnh địa không phải công trình, nhận mọi sát thương −10% (không có bản đồ thì mặc định có hiệu lực)',
  '毒矢：普攻后随机动摇/恐慌/妖术 80% 1 回合': 'Độc thỉ: sau đòn thường, 80% ngẫu nhiên Dao động / Hoảng loạn / Yêu thuật trong 1 lượt',
  '乌合：克制乡勇弓手，被其余兵种克制': 'Ô hợp: khắc chế Hương dũng cung thủ, bị các binh chủng khác khắc chế',
  '乌合：克制乡勇步卒，被其余兵种克制': 'Ô hợp: khắc chế Hương dũng bộ tốt, bị các binh chủng khác khắc chế',
  '自愈：驻守恢复伤兵（战斗外）': 'Tự lành: đồn trú hồi phục thương binh (ngoài trận)',
  '乌合：克制乡勇轻骑，被其余兵种克制': 'Ô hợp: khắc chế Hương dũng khinh kỵ, bị các binh chủng khác khắc chế',
  '轻装：受到所有伤害 +8%': 'Khinh trang: nhận mọi sát thương +8%',
  '果劲：前 2 回合受到所有伤害 −20%': 'Quả kình: 2 lượt đầu nhận mọi sát thương −20%',
  '观隙：造成的持续性伤害 +20%': 'Quan khích: sát thương từ hiệu quả kéo dài gây ra +20%',
  '劫粮：战胜获得征兵资源（战斗外）': 'Kiếp lương: thắng trận nhận tài nguyên chiêu mộ (ngoài trận)',
  '绝援：普攻后 20% 使目标无法恢复兵力，持续 1 回合': 'Tuyệt viện: sau đòn thường, 20% khiến mục tiêu không thể hồi phục binh lực trong 1 lượt',
  '谨慎：前 2 回合受到谋略伤害 −20%': 'Cẩn thận: 2 lượt đầu nhận sát thương Mưu −20%',
  '自愈：非枯竭地驻守战后恢复伤兵（战斗外）': 'Tự lành: đồn trú trên lãnh địa không cạn kiệt, sau trận hồi phục thương binh (ngoài trận)',
  '竭力：枯竭地造成伤害逐回合叠加（无地图不生效）': 'Kiệt lực: sát thương gây ra trên lãnh địa cạn kiệt cộng dồn theo lượt (không có bản đồ thì không có hiệu lực)',
  '趋利：除攻城外最高属性 +10、最低属性 −20': 'Thú lợi: thuộc tính cao nhất +10, thấp nhất −20 (trừ công thành)',
  '繁盛：非建筑领地造成所有伤害 +15%（无地图时默认生效）': 'Phồn thịnh: gây mọi sát thương trên lãnh địa không phải công trình +15% (không có bản đồ thì mặc định có hiệu lực)',
  '军屯：征兵消耗降低（战斗外）': 'Quân đồn: giảm chi phí chiêu mộ (ngoài trận)',
  '兴仁：受到恢复后下回合受伤 −6%，可叠 3 层': 'Hưng nhân: sau khi được hồi phục, lượt sau nhận sát thương −6%, cộng dồn tối đa 3 tầng',
  '青囊：每受到 2 次伤害恢复兵力（恢复率 60%）': 'Thanh nang: cứ mỗi 2 lần nhận sát thương thì hồi phục binh lực (tỷ lệ hồi 60%)',
  '披甲：受到主动战法伤害 −12%，行动前额外 −8%': 'Phi giáp: nhận sát thương chiến pháp chủ động −12%, trước khi hành động thêm −8%',
  '负重：速度 −15': 'Phụ trọng: Tốc −15',
  '长柄：造成所有伤害 +8%': 'Trường bính: mọi sát thương gây ra +8%',
  '弃盾：克制骑兵系，被弓兵系克制': 'Khí thuẫn: khắc chế hệ kỵ binh, bị hệ cung binh khắc chế',
  '铁意：受到所有伤害 −6%': 'Thiết ý: nhận mọi sát thương −6%',
  '护主：受到追击战法伤害 −20%': 'Hộ chủ: nhận sát thương chiến pháp truy kích −20%',
  '藤甲：除火攻、燃烧外受到所有伤害 −30%': 'Đằng giáp: nhận mọi sát thương −30% trừ Hỏa công và Cháy',
  '惧火：受到火攻、燃烧时暴走 2 回合': 'Cụ hỏa: khi nhận Hỏa công hoặc Cháy thì Nóng giận 2 lượt',
  '野战：非建筑领地造成所有伤害 +18%，建筑领地 −8%（无地图时按非建筑）': 'Dã chiến: gây mọi sát thương trên lãnh địa không phải công trình +18%, trên công trình −8% (không có bản đồ thì tính như lãnh địa không phải công trình)',
  '肉搏：每回合对距离 1 的敌军攻击一次（伤害率 25%）': 'Nhục bác: mỗi lượt tấn công một lần kẻ địch ở khoảng cách 1 (tỷ lệ sát thương 25%)',
  '异士：兵力低于 50% 时每回合行动前恢复兵力': 'Dị sĩ: khi binh lực dưới 50%, trước mỗi lượt hành động hồi phục binh lực',
  '舷战：水域攻击距离 +1（无水域不生效）': 'Huyền chiến: khoảng cách công kích trên mặt nước +1 (không có mặt nước thì không có hiệu lực)',
  '豪夺 / 煽动：资源与征兵（战斗外）': 'Hào đoạt / Xúi giục: tài nguyên và chiêu mộ (ngoài trận)',
  '涣散：全属性 −10%': 'Hoán tán: toàn bộ thuộc tính −10%',
  '铁戟：攻击方攻击 +8%，防守方防御 +8%': 'Thiết kích: bên công Công +8%, bên thủ Thủ +8%',
  '巨盾：克制骑兵及弓兵系，被步兵系克制': 'Cự thuẫn: khắc chế kỵ binh và hệ cung binh, bị hệ bộ binh khắc chế',
  '巧变：兵力高于 50% 时攻击与策略伤害 +10%，低于 50% 时受到的攻击与策略伤害 −10%': 'Xảo biến: binh lực trên 50% thì sát thương Công và Mưu +10%, dưới 50% thì nhận sát thương Công và Mưu −10%',
  '救主：我军大营兵力首次低于 80% 时援护大营 2 回合': 'Cứu chủ: lần đầu binh lực đại doanh quân ta dưới 80% thì yểm hộ đại doanh 2 lượt',
  '混战：受到攻击距离 ≤3 的普攻伤害 −20%': 'Hỗn chiến: nhận sát thương đòn thường từ khoảng cách ≤3 −20%',
  '陷阵：兵力首次低于 90%、70% 后造成伤害各 +10%': 'Hãm trận: lần đầu binh lực dưới 90% và 70% thì sát thương gây ra mỗi lần +10%',
  '金戈：进攻方前 4 回合首次攻击伤害 +25%': 'Kim qua: bên công, 4 lượt đầu, sát thương đòn công đầu tiên +25%',
  '止戈：前 3 回合受伤有 15% 进入规避': 'Chỉ qua: 3 lượt đầu khi bị thương có 15% vào trạng thái né tránh',
  '固守：建筑领地防守方受到所有伤害 −15%（无地图不生效）': 'Cố thủ: bên thủ trên lãnh địa công trình nhận mọi sát thương −15% (không có bản đồ thì không có hiệu lực)',
  '蛰伏：首次受到的伤害大幅降低': 'Trập phục: sát thương nhận vào lần đầu giảm mạnh',
  '奇袭：前 2 回合优先行动，受到所有伤害 −15%': 'Kỳ tập: 2 lượt đầu ưu tiên hành động, nhận mọi sát thương −15%',
  '迎击：前 2 回合受到普攻时反击（伤害率 75%）': 'Nghênh kích: 2 lượt đầu khi bị đòn thường thì phản kích (tỷ lệ sát thương 75%)',
  '冲阵：前 4 次造成的所有伤害 +18%': 'Xung trận: 4 lần đầu, mọi sát thương gây ra +18%',
  '轻装：速度 +15': 'Khinh trang: Tốc +15',
  '骑射：所有战法距离 +1': 'Kỵ xạ: khoảng cách chiến pháp +1',
  '善弓：可学习弓兵战法': 'Thiện cung: có thể học chiến pháp hệ cung',
  '不屈：混乱、暴走、怯战、犹豫状态下受到所有伤害 −25%': 'Bất khuất: khi Hỗn loạn, Nóng giận, Khiếp chiến, Do dự, nhận mọi sát thương −25%',
  '野性：不受指挥战法影响，受到所有伤害 −10%': 'Dã tính: không chịu ảnh hưởng chiến pháp chỉ huy, nhận mọi sát thương −10%',
  '忠诚：国家占领郡内受到所有伤害 −15%（无地图不生效）': 'Trung thành: trong quận do quốc gia chiếm giữ, nhận mọi sát thương −15% (không có bản đồ thì không có hiệu lực)',
  '急行：10 格内行军速度 +50%（战斗外）': 'Cấp hành: tốc độ hành quân trong 10 ô +50% (ngoài trận)',
  '策马：攻击距离 +1': 'Sách mã: khoảng cách công kích +1',
  '疾射：首回合普攻后对附近敌军造成伤害（伤害率 50%）': 'Tật xạ: sau đòn thường lượt đầu, gây sát thương lên địch gần (tỷ lệ sát thương 50%)',
  '冲锋：首次普攻使目标混乱 1 回合': 'Xung phong: đòn thường đầu tiên khiến mục tiêu Hỗn loạn 1 lượt',
  '急速：每有一个指挥战法，速度 +10%': 'Cấp tốc: mỗi chiến pháp chỉ huy, Tốc +10%',
  '势众：普攻目标下一次造成的所有伤害 −30%': 'Thế chúng: mục tiêu bị đòn thường lần sau gây mọi sát thương −30%',
  '横行：攻击无视目标 10% 防御': 'Hoành hành: Công bỏ qua 10% Thủ của mục tiêu',
  '马铠：前 3 回合攻击无视兵种相克，受普攻和追击伤害 −20%': 'Mã khải: 3 lượt đầu công kích bỏ qua khắc chế binh chủng, nhận sát thương đòn thường và truy kích −20%',
  '奇正：主动或追击后使敌军单体下次受到策略伤害 +15%': 'Kỳ chính: sau chiến pháp chủ động hoặc truy kích, địch đơn lẻ bị nhắm lần sau nhận sát thương Mưu +15%',
  '勃发：每回合开始谋略 +4%，可叠 4 次': 'Bột phát: đầu mỗi lượt Mưu +4%, cộng dồn tối đa 4 lần',
  '木械：受妖术、恐慌、动摇伤害 −30%，受火攻、燃烧伤害 +15%': 'Mộc giới: nhận sát thương Yêu thuật, Hoảng loạn, Dao động −30%, nhận sát thương Hỏa công, Cháy +15%',
  '粮援：第 2/4/6/8 回合行动前恢复兵力（恢复率 60%）': 'Lương viện: trước hành động ở lượt 2/4/6/8 hồi phục binh lực (tỷ lệ hồi 60%)',
});

/**
 * Short Vietnamese name of a trait. Shared traits come from TRAIT_VI. Exclusive traits exist only as
 * full-sentence keys in EXCLUSIVE_TRAIT_VI ("name：effect"), so the translated part before the colon is used.
 * Falls back to the source text.
 */
export function traitVi(name: string): string {
  const direct = TRAIT_VI[name];
  if (direct) return direct;
  const prefix = `${name}：`;
  for (const [zh, vi] of Object.entries(EXCLUSIVE_TRAIT_VI)) {
    if (zh.startsWith(prefix)) return vi.split(':')[0].trim();
  }
  return name;
}
