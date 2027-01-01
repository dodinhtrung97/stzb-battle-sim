# UI 越南语本地化 · 待确认词条

> 口径：界面文字的越南语表是 `src/localization/ui.ts` 的 `UI_TEXT_VI`，键 = 中文原文，查不到就显示中文（中文兜底）。
> 查表入口 `web/i18n.ts` 的 `t()`。游戏内官方名（武将 / 战法 / 状态）仍走 `HERO_VI` / `SKILL_VI` / `STATUS_VI`，不在本表里。
>
> **状态**：「暂定」= 已写入代码、待确认；「需定」= 暂保留中文，等用户给定。
> 每条附英文直译，方便决定越南语写法。

## 已写入代码（暂定）

| 中文 | 当前越南语（暂定） | 英文直译 | 状态 |
|---|---|---|---|
| 战报 | Chiến báo | battle report | 暂定 |
| 预设 | Team có sẵn | preset team | 已确认（用户定） |
| 战法 | Chiến pháp | war tactic (game skill) | 暂定，建议与战法名保持一致 |
| AI配将 | AI xếp tướng | AI lineup builder (assigns generals) | 暂定 |
| 更多 | Thêm | more | 暂定 |
| 伤害测试 | Thử sát thương | damage test | 暂定 |
| 教程 | Hướng dẫn | tutorial / guide | 暂定 |
| 公告 | Thông báo | announcement | 暂定 |
| 设置 | Cài đặt | settings | 暂定 |
| 返回配将 | Quay lại xếp tướng | return to lineup setup | 暂定 |
| 赛季 | Mùa | season | 暂定 |
| 常规赛季 | Mùa thường | regular season | 暂定 |
| 随机种子 | Hạt giống ngẫu nhiên | random seed | 暂定 |
| 攻击 | Công | attack (stat) | 已确认（术语表） |
| 防御 | Thủ | defense (stat) | 已确认（术语表） |
| 谋略 | Mưu | strategy (stat) | 已确认（术语表） |
| 速度 | Tốc | speed (stat) | 已确认（术语表） |
| 放入阵容 | Đưa vào đội | put into lineup | 暂定 |
| 移除武将 | Gỡ tướng | remove general | 暂定 |
| 卸下副将 | Gỡ phó tướng | unequip deputy | 暂定 |
| 陈寿特性 | Đặc tính Trần Thọ | Chen Shou trait (season feature) | 暂定，需定人名译法 |
| 自动 | Tự động | automatic | 暂定 |
| 最大回合 | Số lượt tối đa | maximum rounds | 暂定 |
| 8（固定） | 8 (cố định) | 8 (fixed) | 暂定 |
| 我方士气 | Sĩ khí ta | our morale | 需定（士气是否用「Sĩ khí」） |
| 敌方士气 | Sĩ khí địch | enemy morale | 需定 |
| 声明 | Tuyên bố | declaration / disclaimer | 需定（「Tuyên bố」或「Miễn trừ trách nhiệm」） |
| 推演模拟 | Mô phỏng diễn biến | step-by-step replay simulation | 需定 |
| 开始模拟 | Bắt đầu mô phỏng | start simulation | 暂定 |

## 暂保留中文（需定）

| 中文 | 英文直译 | 原因 |
|---|---|---|
| 北伐副本 | Northern Expedition instance (event dungeon) | 游戏内活动名，官方越南语名未确认；按规则不自拟官方名，请提供官方写法 |

## 尚未覆盖的界面（下一批）

以下文件仍是中文，本次未改（按中文行数排序，粗估）：

- `web/teamEditor.ts`（配将区、武将详情、战法栏）
- `web/main.ts`（余下的提示语、战报页按钮、预设上场等动态文案）
- `web/battleView.ts`、`web/battleSummary.ts`（战报详情 / 简略）
- `web/heroes.ts`、`web/presetPanel.ts`、`web/settings.ts`、`web/damageLab.ts`
- `index.html` 启动加载页（`web/splash.ts` 接管进度文案）
- 各 `title` 悬停提示（本次未改，文字较长，宜分批）
- `web/advisor/*`、`web/rogue/*`、优化器 / 模拟页等二级工具（优先级低）

## 第二批：配将区 `web/teamEditor.ts`（暂定，待确认）

已写入 `UI_TEXT_VI`。下表只列**不太确定**的词，其余按常规译法写入。

| 中文 | 当前越南语（暂定） | 英文直译 | 需确认 |
|---|---|---|---|
| 部队加成 | Buff | troop bonus | 已确认（用户定） |
| 红度 | Độ đỏ | red-star tier of a general (红 = red) | 名称 |
| 外观 | Ngoại hình | appearance / skin | 名称 |
| 方案 | Phương án | saved configuration plan | 名称 |
| 稀世 | Hiếm | rare (treasure rarity tier) | 名称 |
| 未锻造 | Chưa rèn | not forged (treasure affix) | 「rèn」是否合适 |
| 专属特性待补（占位） | Đặc tính riêng chưa bổ sung (tạm) | exclusive trait pending (placeholder) | — |

**保留中文（需定）**：
- 副将 / 佩戴副将 / 北伐副本相关文字（依赖「北伐副本」官方名）。
- 陈寿特性（陈寿为武将名，官方译名未确认）。
- 兵种名 骑兵 / 步兵 / 弓兵（`TYPE_NAME`，与势力名一起定）。
- 势力 汉 / 魏 / 蜀 / 吴 / 群 / 晋（筛选标签的显示文字；作为数据键保留，仅显示文字可译）。

**技术注记**：`hdTreasureSlotHtml` 内有局部变量 `t`（宝物对象），那里用别名 `tUi`，避免遮蔽翻译函数。

## 第三批：武将池筛选标签（暂定，待确认）

| 中文 | 当前越南语（暂定） | 英文直译 | 需确认 |
|---|---|---|---|
| 汉 | Hán | Han (dynasty / faction) | 已有依据：技能文本「不是 quân Hán」 |
| 魏 | Ngụy | Wei | 已有依据：「Ngụy Diên」「Ngụy Thế」 |
| 蜀 | Thục | Shu | 暂定 |
| 吴 | Ngô | Wu | 暂定 |
| 群 | Hùng | group / warlords (群雄) | 已确认（用户定） |
| 晋 | Tấn | Jin | 暂定 |
| 骑 | Kỵ | cavalry | 已确认（用户定，简称） |
| 步 | Bộ | infantry | 已确认（用户定，简称） |
| 弓 | Cung | archer | 已确认（用户定，简称） |

`data-v` 数据键保持中文不变，只改显示文字。移动端收起态的摘要「势力 … · 兵种 …」也已同步。
配将卡上的兵种小字（骑/步/弓）暂未译，需确认字宽后再改。

## 第四批：主站通知 / 报错 / 战报底栏 `web/main.ts`（暂定，待确认）

已写入 `UI_TEXT_VI`（`main.ts` 的 notice 弹条、预设增删改提示、红蓝配将互斥提示、模拟 / 推演报错、战报底栏「返回配将 · 简略 / 统计 / 详情 · 统计胜率 · 再打一场」）。
含变量的文案改用 `tf('…{0}…', 值)`。

| 中文 | 当前越南语（暂定） | 英文直译 | 需确认 |
|---|---|---|---|
| 热门「{0}」 | Nổi bật「{0}」 | popular / featured preset "{0}" (built-in) | 「热门」译法 |
| 平局 | Hòa | draw | 暂定 |
| 红队胜 / 蓝队胜 | Đội đỏ thắng / Đội xanh thắng | red team wins / blue team wins | 暂定 |
| 简略 / 统计 | Tóm tắt / Thống kê | summary view / statistics view | 暂定 |
| 统计胜率 | Thống kê tỉ lệ thắng | statistics: win rate | 与底栏 tooltip 口径一起定 |
| 再打一场 | Đánh thêm một trận | fight one more battle | 暂定 |
| 推演失败 | Mô phỏng diễn biến thất bại | replay simulation failed | 「推演」= 「Mô phỏng diễn biến」，与底栏按钮一致 |
| 战报视图 | Chế độ chiến báo | battle-report view mode (aria label) | 暂定 |

**暂保留中文（需定）**，原因与英文直译：

| 中文 | 英文直译 | 原因 |
|---|---|---|
| 已切到「北伐副本」… / 已切回「常规赛季」… | Switched to "Northern Expedition instance" … / switched back to "regular season" … | 含「副将」「北伐副本」，依赖两者的官方越南语名 |
| 北伐副本佩戴副将后…（只译了「每名武将最多携带 2 个装配战法」那句） | Wearing a deputy general in the Northern Expedition… | 同上 |
| 已把预设 {0} 设为木桩队伍（…「切回侍卫」） | Set preset {0} as the dummy team (…"switch back to guards") | 「木桩队伍」「侍卫」两个词未定 |
| 如：双减魏智（预设名占位符） | e.g. "double-reduce Wei Zhi" (preset name placeholder) | 示例名含武将名，按规则留中文 |
| 以当前双方队伍快速模拟 {0} 场：胜利 = 斩首胜；… | Quick-simulate {0} battles with both current teams: win = beheading win; advantage draw = …; disadvantage draw = …; loss = beheading loss; plus loss-ratio … | 「斩首胜 / 斩首负 / 优势平 / 劣势平 / 战损比」的术语未定（tooltip，本批未动） |
| 战报底栏 `title`、导航 `title` 悬停提示（如「预设：热门队伍一键上场…」） | — | 悬停文字较长，按上批约定分批处理 |

**技术注记**：`main.ts` 里 `SIDE_LABEL[side]`（红队 / 蓝队）在 `tf` 的参数位置用 `t(SIDE_LABEL[side])` 翻译后再代入，避免中文残留。

## 第五批：用户定词（2026-12-30）

| 中文 | 越南语（用户定） | 英文直译 |
|---|---|---|
| 热门 | Team meta | popular / featured (built-in preset tier) |
| 木桩队伍 | Dummy team | training-target team |
| 斩首胜 | Thắng do đại doanh chết | win by the enemy main camp being wiped out (beheading win) |
| 斩首负 | Thua do đại doanh chết | loss by our main camp being wiped out |
| 优势平 | Hòa trên thế thắng | draw with our remaining troops ahead |
| 劣势平 | Hòa trên thế thua | draw with our remaining troops behind |
| 战损比 | Tỉ lệ thua | loss ratio (our dead ÷ enemy dead) |

已写入 `UI_TEXT_VI`：「热门」「木桩队伍」「斩首胜/负」「优势平/劣势平」「战损比」（统计胜率卡片的档名与战损比标签；预设设为木桩的通知）。
仍待定：「胜利 / 失败」（四档里另两档，英文直译 victory / defeat）、「切回侍卫」「侍卫」、统计胜率的规则说明与口径注释（仍为中文）。

## 第六批：主界面可见的中文（2026-12-30，暂定）

| 中文 | 当前越南语（暂定） | 英文直译 | 需确认 |
|---|---|---|---|
| 安卓下载 | Tải Android | Android download (top-bar entry) | 暂定 |
| 点击选择 {0} | Nhấn để chọn {0} | click to choose {0} (empty slot prompt) | 暂定 |
| 搜索武将名 / 拼音 / 势力 / SP… | Tìm tên tướng / thế lực / SP… | search general name / pinyin / faction / SP | 暂定 |
| 显示下架武将（{0}） | Hiện tướng ngừng phát hành ({0}) | show delisted generals (N) | 「下架」译法待定 |

**仍为中文（需定）**：
- 槽位站位名 大营 / 中军 / 前锋（空槽提示里的位置名）— 英文直译：main camp / central army / vanguard。
- 武将卡右上角角标「调整」— 英文直译：adjusted (general with changed stats/skill).
- 「显示下架武将」对应的悬停说明（title，长句，未动）。

## 第七批：用户定词（2026-12-30）

| 中文 | 越南语（用户定） | 说明 |
|---|---|---|
| 安卓下载 | Tải SDK | 顶栏入口（原暂定 Tải Android，已改） |
| 点击选择 {0} | `{0}` | 用户定：删去前缀「Nhấn để chọn」，空槽提示只显示位置名 |
| 大营 / 中军 / 前锋 | Đại doanh / Trung quân / Tiên phong | 槽位站位名 |
| 下架 | Tướng ngừng phát hành | 武将卡角标；「显示下架武将」句内仍用「Hiện tướng ngừng phát hành (N)」，如需统一请告知 |

仍待定：武将卡角标「调整」（英文直译 adjusted：属性 / 技能有改动的武将）。

## 第八批：武将池搜索改按越南语（2026-12-30）

- 武将池搜索（`web/teamEditor.ts` `heroMatchesFilter`）改为匹配：**越南语名**（`displayHeroName`）、**越南语势力名**（`t(势力)`）、拼音；**不再匹配中文名**。
- 新增 `web/searchFold.ts` `foldSearch`：小写 + 去空白 + 去声调 / 变音（đ→d），「luu」「Lưu」命中同一批武将。预设搜索（`web/presetStore.ts`）同用此归一化。
- 注意：搜索只能找到**已有越南语名**的武将。按数据文件统计，170 个武将里 **72 个有越南语名、98 个仍只有中文名**；没有越南语名的武将，搜越南语找不到，只能靠拼音。
- 测试：`tests/hero_pool_view.test.ts` 的两条旧断言（依赖中文名「张」「张辽」）改为越南语口径，并新增「声调无关」「中文名不再命中」两条。

## 第九批：设置弹窗 `web/settings.ts`（直译，暂定）

用户口径：这一页直译即可。已写入 `UI_TEXT_VI`，按字面译，未做术语定稿：

| 中文 | 越南语（直译） | 英文直译 |
|---|---|---|
| 设置 | Cài đặt | settings |
| ① 模型接入 / ② 额度与确认 / ③ 我的 box / ④ 数据 / ⑤ 调试 | Kết nối mô hình / Hạn mức và xác nhận / Acc của tôi / Dữ liệu / Gỡ lỗi | model access / quota & confirmation / my box / data / debug |
| 接口地址 / 模型 / 密钥 | Địa chỉ API / Model / Secret | endpoint URL / model / key |
| 调用次数上限 / 场次上限 / 词元上限 / 超过多少场先问 | Giới hạn số lần gọi / Giới hạn số trận / Giới hạn token / Hỏi trước khi vượt số trận | call limit / battle limit / token limit / ask beyond N battles |
| 清空跑批缓存 / 当前会话 / 偏好档案 / 我的 box | Xóa bộ nhớ đệm chạy lô / phiên hiện tại / hồ sơ sở thích / Acc của tôi | clear batch cache / current session / preference profile / my box |
| 干跑（不联网…） | Chạy thử (không kết nối mạng, …) | dry run (no network, no tokens) |

「Box」「token」保留英文原词。「干跑」译作「Chạy thử」，如需改为其它词请告知。

## 第十批：武将选择弹窗标题（2026-12-30，暂定）

| 中文 | 越南语（暂定） | 英文直译 |
|---|---|---|
| 选择武将 | Chọn tướng | select general (picker dialog title) |

仍为中文、需定：武将卡上的中文名（如「十常侍」「XP关兴&」「颜良&文丑」「华雄」「小乔&大乔」）——这些武将在 `HERO_VI` 里还没有越南语名，要补名称表才会显示越南语。

## 第十一批：兵种字样（2026-12-30，用户定）

| 中文 | 越南语（用户定） |
|---|---|
| 骑 | Kỵ |
| 步 | Bộ |
| 弓 | Cung |

已应用到：武将卡底部兵种字、槽位兵种字、池内兵种筛选（原 `TYPE_CHAR` 显示处统一经 `t()`）。

## 第十二批：用户定词（2026-12-30）

| 中文 | 越南语（用户定） | 说明 |
|---|---|---|
| 骑兵 / 步兵 / 弓兵 | Kỵ Binh / Bộ Binh / Cung Binh | 兵种全称（详情、槽位提示、兵种转换） |
| 我方士气 / 敌方士气 | Sĩ khí phe ta / Sĩ khí phe địch | 底栏士气输入框标签 |
| 汉 / 魏 / 蜀 / 吴 / 群 / 晋 | Hán / Ngụy / Thục / Ngô / Hùng / Tấn | 势力名，用户确认无需再改 |

已应用：全称经 `t()` 显示（`TYPE_NAME`）。

## 第十三批：北伐副本（2026-12-30，用户定）

| 中文 | 越南语（用户定） |
|---|---|
| 北伐副本 | Bắc Phạt Hưng Hán |

已应用：赛季下拉的选项名。仍为中文的（含「副将」的通知与提示）等副将相关词确认后一起改。

## 第十四批：副将（2026-12-30，用户定）

| 中文 | 越南语（用户定） |
|---|---|
| 副将 | Phó tướng |

已应用：仅单词「副将」本身。含「副将」的整句仍为中文（`web/main.ts` 的北伐副本佩戴提示、「副将主战法占用第二战法格」、赛季切换通知等），待决定句式后再译。

## 第十五批：调整（2026-12-30，用户定）

| 中文 | 越南语（用户定） |
|---|---|
| 调整 | Buffed |

已应用：武将卡角标（原为写死的中文，现经 `t()`）。

## 第十六批：顶栏与设置悬停提示（直译，暂定）

| 中文（title） | 越南语（直译，暂定） |
|---|---|
| 预设：热门队伍一键上场，也能保存、搜索自己的预设 | Team có sẵn: đưa team meta vào trận, cũng có thể lưu và tìm các team có sẵn của riêng bạn |
| AI配将：和配将台同一页… | AI xếp tướng: cùng một trang với feature xếp tướng, chuyển qua lại không bị gián đoạn |
| 更多：伤害测试 / 教程 / 公告 | Thêm: thử sát thương / hướng dẫn / thông báo |
| 更新公告：每个版本的更新改动都在这里 | Thông báo cập nhật: mọi thay đổi của từng phiên bản đều nằm ở đây |
| 设置（模型 / 额度 / 数据）——API key 只在这里 | Cài đặt (mô hình / hạn mức / dữ liệu) — API key chỉ nhập ở đây |
| 赛季模式…（赛季下拉的悬停说明） | Chế độ mùa: … tướng chính / phó tướng / chiến pháp chính … （见下方待定） |

**待定词（直译里用到，需确认）**：「主将」→ tướng chính（main general）；「引擎现状」→ hiện trạng động cơ（engine behaviour）。

## 第十七批：宝物选择弹窗（「选择宝物」入口，暂定）

范围：`web/teamEditor.ts` 的 `openTreasurePicker`（三步：选宝物 / 选词条 / 选数值）+ 槽位宝物卡的名字、词条与悬停提示。
名字与词条说明走 `src/localization/treasures.ts`（已有词典）；静态文案走 `UI_TEXT_VI`（`src/localization/ui.ts`）。

| 中文 | 越南语（直译，暂定） |
|---|---|
| ① 选宝物 / ② 选词条 / ③ 选数值 | ① Chọn bảo vật / ② Chọn thuộc tính rèn / ③ Chọn chỉ số |
| 锻造词条（第 4 条） | Thuộc tính rèn (thuộc tính thứ 4) |
| 稀世 | Hi Thế |
| 蓝 / 粉 / 红（档位） | Lam / Hồng / Đỏ |
| 当前档位 / 官方区间 | Bậc hiện tại / Khoảng chính thức |
| 确认佩戴 / 不锻造（仅用自带特效） | Xác nhận trang bị / Không rèn (chỉ dùng hiệu ứng sẵn có) |
| 自带特效 / 自带特效按宝物等级计算… | Hiệu ứng sẵn có / Hiệu ứng sẵn có được tính theo cấp bảo vật… |
| 该宝物由客户端热更表补录… | Bảo vật này được bổ sung từ bảng cập nhật của client… |

**待定**：「锻造词条」译为 Thuộc tính rèn（未与运营确认）；「稀世」译为 Hi Thế（未确认）。
**未译**：自带特效的数值描述由词条模板 + 本宝物实际数值生成（见 `effectDescVi`），与词典一致；词条模板本身的越南语需运营逐条确认。

## 第十八批：顶栏「预设」弹窗（Team có sẵn，暂定）

范围：`web/presetPanel.ts`（预设面板、保存 / 重命名 / 另存为弹窗、详情与空态）+ `web/presetPanel.ts` 的 `slotDetailHtml`（木桩队伍面板共用）。
上传识图弹窗（`web/presetUpload.ts`）与伤害测试实验室另行处理。

| 中文 | 越南语（直译，暂定） |
|---|---|
| 热门预设 / 热门 | Team meta（沿用「热门」译法） |
| 我的预设 | Team của tôi |
| 内置 · 不可编辑 / 内置热门预设 · 版本 {0} | Có sẵn · không sửa được / Team meta có sẵn · phiên bản {0} |
| 设为木桩队伍 | Đặt làm Dummy team（沿用「木桩队伍」译法） |
| 另存为我的预设 / 存为我的预设 | Lưu team của tôi（按钮，缩短以便四键同排）/ Lưu vào team của tôi |
| 上场到红队 / 上场到蓝队 | Vào trận đội đỏ / Vào trận đội xanh |
| 保存红队 / 保存蓝队 | Lưu đội đỏ / Lưu đội xanh |
| 上传图片 | Tải ảnh lên |
| 筛选出 {0} / {1} 条 · 热门预设 {0} 条 · 我的预设 {0} / {1} 条 | Lọc ra {0} / {1} team · Team meta: {0} team · Team của tôi: {0} / {1} team |
| 空缺 / 无加点 / 加点 | Trống / Không cộng điểm / Điểm cộng |
| 未佩戴宝物 / （未锻造） | Chưa trang bị bảo vật / (chưa rèn) |
| 装配战法 / （主战法）/ 无战法（主战法未实装） | Chiến pháp trang bị / (CP chính) / Không có chiến pháp (CP chính chưa triển khai) |
| 重命名 / 保存名称 / 再点一次确认删除 | Đổi tên / Lưu tên / Bấm lần nữa để xác nhận xóa |
| 预设名 / 我的预设名 / 取消 | Tên team / Tên team của tôi / Hủy |

**保留中文**：名称示例「如：双减魏智」「双减魏智」「战磐魏智」按「示例名含武将名，按规则留中文」处理（同上一批）。
**待定**：「Team meta」「Team của tôi」「Dummy team」三个叫法未与运营确认；「侍卫」在木桩提示语中暂保留中文（同既有通知）。

## 战报 · 统计 / 详情（2026-12-31，暂定）

| 中文 | 当前越南语（暂定） | 英文直译 | 状态 |
|---|---|---|---|
| 详 / 简 / 上 / 下 / 播 / 停 / 始（战报详情轨） | CT / TT / ▲ / ▼ / ▶ / ❚❚ / CB | detail / simple / prev / next / play / stop / prep | 暂定（侧栏宽仅 34px，只能用缩写与符号；悬停提示给全称） |
| 此次伤害共计提升 / 降低 · 增减伤统计 | Tổng sát thương lần này tăng / giảm · Thống kê tăng / giảm sát thương | total damage change / modifier stats | 暂定 |
| 大幅降低 | giảm mạnh | greatly reduced | 暂定（「大幅度」类哨兵值的统一说法） |
| 伤害率 / 浮动 | Tỉ lệ sát thương / dao động | damage rate / fluctuation | 暂定 |
| 当前生效几率 | Tỉ lệ hiệu lực hiện tại | current effective chance | 暂定（发动率含士气修正后的值） |
| 玉玺结转 | chuyển ngọc tỉ | seal carry-over | 暂定（僭号天子） |
| 坚毅 | kiên nghị | resolute (trait name) | 暂定 |
| 武将统计 / 战法统计 | Thống kê tướng / Thống kê chiến pháp | hero / skill stats | 暂定 |

**未覆盖**：战报引擎内生成的状态详情文案（如「执行来自…」「累计受到 N 次伤害」「混乱 1 回合」类，见 src/engine/action.ts 的 detail 模板）仍是中文——需要改引擎文案（会动 golden 快照）或在网页层做映射，待定。

## 第十九批：「我的账号」标记已拥有（2026-12-31，暂定）

| 中文 | 当前越南语（暂定） | 英文直译 | 状态 |
|---|---|---|---|
| 已拥有 | Đã sở hữu | owned | 暂定（角标 ✓、复选框、按钮状态共用） |
| 标记已拥有 | Đánh dấu đã sở hữu | mark as owned | 暂定（武将详情底部按钮） |
| （记入「我的账号」） | (ghi vào «Tài khoản của tôi») | (recorded in "My account") | 暂定（战法详情复选框的提示） |
| 记入「我的账号」：以后按账号找阵容时用得上 | Ghi vào «Tài khoản của tôi»: sau này tìm đội hình theo tài khoản sẽ dùng đến | recorded in "My account": useful later for finding teams by account | 暂定（按钮悬停提示） |

**待定**：「Tài khoản của tôi」这个存档名本身是我临时起的越南语名（界面上目前没有独立入口，只在提示文案里出现），正式命名待运营确认。

## 称号名（`src/localization/titles.ts`，汉越音暂定）

| 中文 | 当前越南语（暂定） | 状态 |
|---|---|---|
| 一门虎将 | Nhất Môn Hổ Tướng | 暂定 |
| 三国智将 | Tam Quốc Trí Tướng | 暂定 |
| 三足鼎立 | Tam Túc Đỉnh Lập | 暂定 |
| 不忘初心 | Bất Vong Sơ Tâm | 暂定 |
| 东吴大都督 | Đông Ngô Đại Đô Đốc | 暂定 |
| 东吴老将 | Đông Ngô Lão Tướng | 暂定 |
| 二乔 | Nhị Kiều | 暂定 |
| 五子良将 | Ngũ Tử Lương Tướng | 暂定 |
| 五虎上将 | Ngũ Hổ Thượng Tướng | 暂定 |
| 偏安一隅 | Thiên An Nhất Ngung | 暂定 |
| 南蛮王者 | Nam Man Vương Giả | 暂定 |
| 叔侄阋墙 | Thúc Điệt Huých Tường | 暂定 |
| 司马氏霸府 | Tư Mã Thị Bá Phủ | 暂定 |
| 吴之智 | Ngô Chi Trí | 暂定 |
| 孟德之子 | Mạnh Đức Chi Tử | 暂定 |
| 少帝父子 | Thiếu Đế Phụ Tử | 暂定 |
| 末路尽忠 | Mạt Lộ Tận Trung | 暂定 |
| 枭雄父子 | Kiêu Hùng Phụ Tử | 暂定 |
| 桃园结义 | Đào Viên Kết Nghĩa | 暂定 |
| 母仪天下 | Mẫu Nghi Thiên Hạ | 暂定 |
| 汉朝仕官 | Hán Triều Sĩ Quan | 暂定 |
| 汉朝官军 | Hán Triều Quan Quân | 暂定 |
| 汉朝皇族 | Hán Triều Hoàng Tộc | 暂定 |
| 河北四庭柱 | Hà Bắc Tứ Đình Trụ | 暂定 |
| 温侯无双 | Ôn Hầu Vô Song | 暂定 |
| 献帝父子 | Hiến Đế Phụ Tử | 暂定 |
| 纵横江海 | Tung Hoành Giang Hải | 暂定 |
| 老当益壮 | Lão Đương Ích Tráng | 暂定 |
| 苍天已死 | Thương Thiên Dĩ Tử | 暂定 |
| 苦肉计 | Khổ Nhục Kế | 暂定 |
| 蜀之智 | Thục Chi Trí | 暂定 |
| 行刺太师 | Hành Thích Thái Sư | 暂定 |
| 驰马西凉 | Trì Mã Tây Lương | 暂定 |
| 魏之智 | Ngụy Chi Trí | 暂定 |
| 魏武强将 | Ngụy Vũ Cường Tướng | 暂定 |

## Skill and general name status

Official skill names are listed in `OFFICIAL_SKILL_NAME_IDS` (`src/localization/skills.ts`). Every other `SKILL_VI` name is provisional. Two official names rest on the operator's confirmation instead of a client screenshot: `wenqi` and `hanyun_kuangye`.

### Skill names provided by the operator or provisional

| Skill id | Vietnamese | Basis |
|---|---|---|
| `mouding_houdong` | Lập Mưu | operator-provided |
| `jihuo_zuogong` | Cực Hỏa Tá Công | operator-provided; client screenshot shows only Chinese |
| `zuoming_jinwu` | Phò tá Tấn Vũ | operator-provided |
| `lv_er_fang_ya` | Phong nhã của bạn | operator-provided |
| `chixi_xingbing` | Hưng Binh | operator-provided |
| `qianji_moubian` | Thiên Cơ Mưu Biến | provisional, no official name yet |
| `jianzu_budai` | Bất Bại | operator-provided; client screenshot shows only Chinese |
| `shiwu_xudong` | Thế Vô Hư Động | operator-provided; client screenshot shows only Chinese |
| `shenxian_bujv` | Thậm Hãm Bất Cụ | operator-provided; client screenshot shows only Chinese |
| `bingwu_changshi` | Vô Thường | operator-provided; client screenshot shows only Chinese |

### Ad hoc skill names, to replace once official names are known

| Skill id | Vietnamese |
|---|---|
| `tujin` | Đột Tiến |
| `zaochuan` | Tạc Xuyên |
| `jiagong` | Giáp Công |
| `mingshi_zaiye` | Danh Sĩ Tại Dã |
| `insight_skill` | Động Sát |
| `liaoru_zhizhang` | Liễu Như Chỉ Chưởng |
| `gongqi_yaohai` | Công Kỳ Yếu Hại |
| `zhuiji` | Truy Kích |
| `qixi` | Kỳ Tập |
| `yuxue` | Dục Huyết |
| `zhongshang` | Trọng Thương |
| `jianshou_bingfa` | Kiên Thủ Binh Pháp |
| `qianggong_bingfa` | Cường Công Binh Pháp |
| `suzhan_bingfa` | Tốc Chiến Binh Pháp |
| `jianshou_tuji` | Kiên Thủ Đột Kích |
| `chengzhu_zaixiong` | Thành Trúc Tại Hung |
| `wentao_wulue` | Văn Thao Võ Lược |
| `jifeng_tuji` | Tật Phong Đột Kích |
| `yunchou_weiwo` | Vận Trù Trướng Mạc |
| `suzhan_jianshou` | Tốc Chiến Kiên Thủ |
| `tiebi` | Thiết Bích |
| `fubing` | Phục Binh |
| `yanggong` | Dương Công |
| `chongfeng` | Xung Phong |
| `baozha` | Băng Bó |
| `fanji` | Phản Kế |
| `benxi` | Bôn Tập |
| `jieduan` | Tiệt Đoạn |
| `judun` | Cự Thuẫn |
| `duquan` | Độc Tuyền |
| `youji` | Du Kích |
| `kuidi` | Vỡ Đê |
| `huojian` | Hỏa Tiễn |
| `huoozi` | Hỏa Tư |
| `langyan` | Lang Yên |
| `yibing` | Nghi Binh |
| `qiebing` | Đoạt Binh |
| `juedao` | Tuyệt Đạo |
| `luoshi` | Lạc Thạch |
| `guibi` | Né Tránh |
| `shefu` | Thiết Phục |
| `pojin` | Bức Cận |
| `tuibi` | Thoái Tị |
| `xianjing` | Bẫy Rập |
| `quefu` | Tước Phục |
| `qishe` | Tề Xạ |
| `luanji` | Loạn Kích |
| `luanzhen` | Loạn Trận |
| `jiatu` | Giả Đồ |
| `jieliang` | Kiếp Lương |
| `guzhen` | Cố Trận |
| `jianshou` | Kiên Thủ |
| `fenqi` | Phấn Khởi |
| `weiya` | Uy Áp |
| `qianggong` | Cường Công |
| `jijiu` | Cấp Cứu |
| `hengsao` | Hoành Tảo |
| `kaolao` | Khao Lao |
| `youdi` | Dụ Địch |
| `jinyan` | Cẩn Ngôn |
| `wankang` | Ngoan Kháng |
| `feihong` | Phi Hồng |
| `xiuzheng` | Hưu Chỉnh |
| `shoulong` | Thu Lũng |
| `ji_ang` | Kích Ngang |
| `yuangong_zhiche` | Viễn Công Chi Sách |
| `yuangong_qilue` | Viễn Công Kỳ Lược |
| `yuangong_qianghua` | Viễn Công Cường Hóa |
| `jingong` | Cận Công |
| `yuanshe` | Viễn Xạ |
| `fanji_counter` | Phản Kích |
| `kanpo` | Khán Phá |
| `suodi` | Sách Địch |
| `quzhu` | Khu Trục |
| `yuanhu` | Viện Hộ |
| `yihuajiemu` | Di Hoa Tiếp Mộc |
| `bingui_shensu` | Binh Quý Thần Tốc |
| `bj_550002` | Phụng Trì Bát Giới |
| `bj_550003` | Phụng Trì Bát Giới |
| `bj_550004` | Phụng Trì Bát Giới |
| `bj_550005` | Phụng Trì Bát Giới |
| `bj_550006` | Phụng Trì Bát Giới |
| `bj_550008` | Tây Thùy Lập Công |
| `bj_550010` | Tây Thùy Lập Công |
| `bj_550012` | Tây Thùy Lập Công |
| `bj_550014` | Tây Thùy Lập Công |
| `bj_550016` | Tây Thùy Lập Công |
| `bj_550019` | Công Nhân Công Cẩu |
| `bj_550021` | Công Nhân Công Cẩu |
| `bj_550022` | Công Nhân Công Cẩu |
| `bj_550028` | Lâm Hà Cứu Nịch |
| `bj_550029` | Lâm Hà Cứu Nịch |
| `bj_550030` | Lâm Hà Cứu Nịch |
| `bj_550032` | Đào Nguyên Vấn Tân |
| `bj_550034` | Đào Nguyên Vấn Tân |
| `bj_550036` | Đào Nguyên Vấn Tân |
| `bj_550037` | Đào Nguyên Vấn Tân |
| `bj_550038` | Đào Nguyên Vấn Tân |

### Ad hoc Baijia general names, to replace once official names are known

| Source name | Vietnamese |
|---|---|
| 张恭 | Trương Cung |
| 朱士行 | Chu Sĩ Hành |
| 麦子 | Mạch Tử |
| 九色鹿 | Cửu Sắc Lộc |
| 陶渊明 | Đào Uyên Minh |

### Notes on client screenshots

- `xiaoxiong`: the additional clause in the Vietnamese client differs from the Chinese source text.
- `changban_zhihou`: only the level-10 text was captured.
