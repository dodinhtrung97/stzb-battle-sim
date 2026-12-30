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
