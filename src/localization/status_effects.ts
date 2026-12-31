/**
 * Vietnamese display names for engine status keys.
 * Engine keys remain English so save data, events, tests, and mechanics stay stable.
 */
export const STATUS_VI: Readonly<Record<string, string>> = Object.freeze({
  confusion: 'Hỗn loạn',
  rampage: 'Nóng giận',
  cowardice: 'Khiếp chiến',
  hesitation: 'Do dự',
  evasion: 'Lẩn tránh',
  evade_chance: 'Xác suất lẩn tránh',
  hurt_control: 'Phán định khi bị thương',
  combo: 'Liên kích',
  insight: 'Động Sát',
  cowardice_immune: 'Miễn nhiễm khiếp chiến',
  control_extend: 'Gia hạn khống chế',
  control_immune: 'Miễn nhiễm khống chế',
  no_retaliate: 'Không phản kích',
  taunt: 'Khiêu khích',
  siege: 'Vây khốn',
  control_spread: 'Lan truyền khống chế',

  attack_buff: 'Tăng tấn công',
  defense_buff: 'Tăng phòng thủ',
  strategy_buff: 'Tăng mưu lược',
  speed_buff: 'Tăng tốc độ',
  damage_reduce: 'Giảm sát thương',
  damage_boost: 'Tăng/giảm sát thương',
  heal_boost: 'Tăng hiệu quả hồi phục',
  trigger_boost: 'Tăng tỷ lệ phát động',
  morale_boost: 'Tăng/giảm sĩ khí',
  ignore_def: 'Bỏ qua phòng thủ',
  range_buff: 'Tăng tầm đánh',
  skill_range_buff: 'Tăng tầm chiến pháp',
  priority: 'Ưu tiên hành động',
  repeat_strategy: 'Phát động lại',
  retaliate: 'Phản kích khi bị thương',
  pending_stacks: 'Tầng chờ phát động',
  ignore_evasion: 'Bỏ qua lẩn tránh',
  avoid_charge: 'Tránh công kích',
  strategy_flux: 'Dao động sát thương mưu lược',
  damage_share: 'Chia sẻ sát thương',

  sorcery: 'Yêu thuật',
  burning: 'Thiêu đốt',
  panic: 'Hoảng loạn',
  unrest: 'Dao động',
  curse: 'Yêu thuật',
  ignite: 'Cháy',
  split: 'Chia quân',
  jump_prep: 'Bỏ qua chuẩn bị',
  first_aid: 'Cấp cứu',
  rest: 'Hồi phục',
  hurt_stack: 'Tích tầng khi bị thương',
  hurt_evade_once: 'Tránh né lần bị thương đầu tiên',
  cover: 'Hộ vệ',
  counter: 'Phản kích',

  treasure_basic_count: 'Tích tầng đếm công kích thường',
  treasure_basic_next: 'Tăng sát thương mưu lược lần tiếp theo',
  treasure_basic_purge: 'Loại bỏ tăng ích công kích thường',
  treasure_deal_stack: 'Tích tầng sát thương gây ra',
  heal_out_boost: 'Tăng hiệu quả hồi phục khi gây hồi',
  heal_trigger_reduce: 'Giảm sát thương khi kích hoạt hồi phục',
  treasure_after_main: 'Tăng sát thương sau chủ chiến pháp',
  treasure_ally_active_heal: 'Hồi phục khi đồng minh phát động chủ động',
  treasure_control_amplify: 'Tăng sát thương mục tiêu bị khống chế',
  dot_tick_heal: 'Hồi phục khi DoT kích hoạt',
  treasure_prepare_skip: 'Bỏ qua chuẩn bị lần thứ N',
  no_attack: 'Không thể công kích thường',
  heal_low_troops: 'Hồi phục tăng khi binh lực thấp',
  treasure_extra_pursuit_target: 'Mục tiêu truy kích thêm lần đầu',
  treasure_basic_sweep: 'Quét ngang công kích thường lần đầu',
  treasure_strike_count: 'Đếm sát thương công kích',
});

export function statusVi(type: string): string | undefined {
  return STATUS_VI[type];
}

/** Status terms confirmed from official Vietnamese client screenshots or exact official client text. */
export const OFFICIAL_STATUS_IDS: ReadonlySet<string> = new Set([]);

export function officialStatus(sourceKey: string): boolean {
  return OFFICIAL_STATUS_IDS.has(sourceKey);
}
