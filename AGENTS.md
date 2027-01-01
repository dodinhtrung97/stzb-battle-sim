# AGENTS.md

## Fork goal and language policy (read first)

This repo is a fork. The long-term goal is to **remove Chinese entirely**, from both the UI and the source code. Think of it as two audiences: **the source code is for English readers, the UI is for Vietnamese players.** The codebase is large, so this happens gradually, not in one pass.

| What | Language | Rule |
|---|---|---|
| **New code** (identifiers, comments, test names, logs, error messages) and developer docs, including this file | **English** | Always. Never add new Chinese, and never write comments in Vietnamese. |
| **In-game language** (skill, general and treasure names and descriptions, statuses, UI labels, battle reports) | **Vietnamese** | The only thing to localise. Translations live in `src/localization/`. |
| **Existing Chinese in the code** (comments, test names, logs) | Rewrite in **English**; **delete** inline comments instead of translating them (see "Code comments") | Do it as you encounter it, limited to the code you are already working on. Do not start file-wide or repo-wide translation sweeps. |
| **Chinese variable names and identifiers** | **Leave as they are** | Renaming one is real work that needs operator approval. They will be cleaned up manually at a later point. |

- **Chinese string values that code uses as keys** (positions such as `'大营'`, troop types such as `'象兵'`, `t('…')` keys, `HERO_VI` keys, JSON keys, file names) count as identifiers: data, saves and tests depend on them. Do not change them without approval.
- **New UI text**: use an English key with `t()` / `tf()` from `web/i18n.ts` and add the Vietnamese value to `UI_TEXT_VI` in `src/localization/ui.ts`.
- **Names in this file**: skills, generals and treasures appear under their Vietnamese names from `src/localization/`. The id in parentheses, e.g. `zhanbi_duanjin`, is the lookup key in `src/data/skills.ts`. Any Chinese left in this file is a path, a string value in code, a data key, or a source term needed for lookup.

### Code comments

**The code should speak for itself. Do not write inline comments by default.** If code needs one to be understood, treat that as a problem with the code and fix it: rename, extract a well-named function or constant, tighten the type, or simplify the logic.

- **Doc comments are fine**: `/** … */` on functions, methods, types and exported constants, covering purpose, contract, units and non-obvious parameters.
- **Inline comments are a last resort**, only for a reason the code cannot express (an external constraint, a workaround, an ordering that looks wrong but is required). Keep it to one line and say why, not what.
- **Never write** comments that restate the code, label sections, translate or gloss a value, or record sources, dates, who decided something or change history. Sources and rulings belong in `docs/` or the commit message.
- **Data and localisation files** (`src/localization/`, `src/data/`) get no per-entry comments. Official status goes in an exported `OFFICIAL_*` list, not in a trailing `// official: …`.
- **Existing inline comments**: many files do not follow this yet, so do not copy their style. Remove the ones in code you are already changing, refactoring where the comment was covering for unclear code. If one holds a fact recorded nowhere else, move it to a doc comment or `docs/` first. No repo-wide sweeps unless asked.

### Glossary of in-game terms used below

| Vietnamese | Engine key / source term |
|---|---|
| Công / Thủ / Mưu / Tốc | attack 攻击 / defense 防御 / strategy 谋略 / speed 速度 |
| Đại doanh / Trung quân / Tiên phong | positions `大营` (back) / `中军` (middle) / `前锋` (front) |
| Hỗn loạn / Nóng giận / Khiếp chiến / Do dự | `confusion` 混乱 / `rampage` 暴走 / `cowardice` 怯战 / `hesitation` 犹豫 |
| Yêu thuật / Thiêu đốt / Hoảng loạn / Dao động | DoTs: `sorcery` 妖术 / `burning` 燃烧 / `panic` 恐慌 / `unrest` 动摇 |
| Liên kích / Chia quân / Phản kích / Hộ vệ | `combo` 连击 / `split` 分兵 / `counter` 反击 / `cover` 援护 |
| Động Sát / Lẩn tránh / Khiêu khích / Vây khốn | `insight` 洞察 / `evasion` 规避 / `taunt` 挑衅 / `siege` 围困 |
| Cấp cứu / Hồi phục / Tránh công kích | `first_aid` 急救 / `rest` 休整 / `avoid_charge` 避锐 |

English terms: *skill* = 战法, *main skill* = 主战法, *equipped skill* = 装配战法, *general* = 武将, *basic attack* = 普攻, *pursuit* = 追击, *command* = 指挥 (type 1 = 一类, type 2 = 二类), *round* = 回合, *troops* = 兵力, *morale* = 士气, *package* = the unpacked game client data (包内), *delisted* = 下架, *growth rate* = the per-point scaling coefficient (成长率).

---

> **Active tool line (since 2026-09-22)**: damage analysis tools L1–L4 — single-hit damage model / **damage expectation model (since 2026-09-28 = simulation on the real engine: non-retaliating dummies + slot-level matching + skill-combination leaderboard + adaptive extra runs and tie marking + final ranking)** / **combination optimisation (split in two since 2026-09-28: L2 optimises skills = empty skill slots; L3 optimises generals = treats teammate positions as empty slots, coarse-screens pairs when 2 positions are ticked, removes same-team exclusions first, and candidates can enter with the skills already equipped at that position)** / batch simulation of real win rates.
> The standalone pages (`damage-model.html`, `round-model.html`, **`optimize.html` (dual-mode L2/L3 page: the left config column is shared and synced, only the right filter column changes)**, `optimizer.html` (the old analytic optimiser, kept), `battle-sim.html`) are **not merged into the main site**.
> Conventions and open items: **`docs/会话交接-伤害分析工具.md`** (read it first when picking up this work). L2 simulation report: **`docs/L2模拟期望测评报告.md`**.
>
> **AI team advisor (on the main site since 2026-09-29, local only, not deployed)**: 7th top-bar entry → **standalone page `advisor.html`** (replaced the right-hand drawer on the evening of 2026-09-29; `web/advisor/view.ts` + `web/advisor.css` + shared settings dialog `web/settings.ts`; `web/advisorHost.ts` reads the team area and writes back; layout: `docs/AI配将-页面布局设计.md`).
> - **Core** in `web/advisor/*`: types / three validation gates / **13 tools, including L2 `optimize_skills`, L3 `optimize_mates`, alternating search `optimize_both`, `get_my_box`** / transport / conversation loop / batch-run cache / one-line trace / **memory layer `memory.ts` + `prefs.ts`** / **box from screenshots `box.ts` + `vision.ts`**.
> - **Discipline**: **the AI never does the arithmetic**. Numbers come only from tool results; plan cards show the gate-3 recomputed values.
> - **Memory (2026-09-29, modelled on the DSH plugin hindsight-coding-agents)**: session + evidence list go to `dsh-advisor-session-v1` (one atomic write at turn end, idempotent by turn id, partial result saved on interruption). The preference profile goes to `dsh-advisor-profile-v1` (extracted by one small non-streaming request at turn end, injected **every turn** as an `<advisor_prefs>` system block, tags stripped when history is fed back to avoid self-contamination). Details: design doc §14.
> - **Box from screenshots (2026-09-29, corrected by the user that evening; settled)**: upload "five-star generals / five-star skills" screenshots → read with **the model the user already has connected** (ds flash, no model switch, same transport `once()`) → `box.matchRecognition` **deterministically aligns** names to ids (several versions of a name → user picks; no match → pending confirmation; main skills skipped) → stored **per user profile** in `dsh-advisor-box-v1` (switchable) → injected every turn as an `<advisor_box>` system block (order: system prompt → budget → box → preferences).
> - **Box boundary**: the box limits scope **only for "build a team for me / propose a plan"** (then the `optimize_*` candidate pool = box ∩ simulatable, and plans use only what is in it). **All other questions — comparing two skills, calculations, mechanics lookups — are never limited by the box** (lookup tools only mark `✓你有` / `✗你没有`, never block; an empty box is no reason to refuse or to demand a screenshot). A plan containing items outside the box is **not invalid** (it goes to `PlanCheck.boxIssues`); only the "Apply" button is disabled.
> - **Standard output for comparison questions**: same team, change exactly one thing → head-to-head via `simulate_many`, reporting **8-round total team damage `meanTotal`** and **first-3-round burst `meanFirst3`** (both in simulate/simulate_many output and on plan cards). Details: design doc §15.
> - **UI**: each tool call collapses to one line (display names and `TraceLine` in `web/advisor/trace.ts`).
> - **Evaluation** has two layers: offline deterministic in `tests/advisor_eval.test.ts` (cases in `web/advisor/evalCases.ts`); real-model scoring via `ADVISOR_KEY=sk-xxx npx tsx scripts/advisor_eval.mts` (writes `docs/顾问评测记分卡-*.md`). Conventions and log: **`docs/AI配将顾问-设计.md`**; task breakdown: `docs/AI配将顾问-实施计划.md`. The standalone lab page `advisor-lab.html` is kept.
>
> **Thinking-mode routing · tiered tool surface (2026-10-05, S1–S4 done)**: derived from router-standard v1.20 in the DSH preset `dsh-routing-suite`; **only the structural mechanism was ported, not the persona bands**.
> - **Chain**: `web/advisor/router.ts` (**single source of truth** for tiers / anchoring / the online tool surface, plus catalog rendering and `toolSurfaceChars`) → `loop.ts` (trims tools per tier each turn / **tier gate**: a call to a closed tool is rejected and fed back, **not added to evidence, not charged to budget** / **first-turn anchor**: until a session has run a tool, the first request sends only 4 / **near-field guidance** placed **after** the turn's question) → `tools.ts` (+3 always-on: `tools_catalog` / `tools_help` / `route_task`) → `memory.ts` (static echo of `session.task`) → `view.ts` passes `anchor` / `taskText`. `advisorLab.ts` has a **routing panel** (equivalent to `dev_router_status`).
> - **Measured**: first-turn anchor 4 tools / 1,066 chars (−93%), default tier 16 / 8,757 (−44%), team-building tier 20 / 15,228 (all: 22 / 15,754).
> - **Verified**: headless browser 7/7 (`node scripts/_advisor_routing_shot.mjs`, evidence from outgoing request bodies + panel screenshot); reachability audit (`npx tsx scripts/_advisor_route_audit.mts`: expected tool unreachable **0/10**, anchor blocks the first question **5/10**, **the cheap path `skill_detail` is still in the base tier ⇒ tiering cannot stop "manual searching"**); fake-model A/B (`npx tsx scripts/_advisor_route_ab.mts`: manual type 50→50 `skill_detail` calls, compliant type `optimize_*` 20→8).
> - **Real-model A/B/C (2026-10-05/06, deepseek-chat)**: all three arms **passed 3/10**, with only 0–2 `skill_detail` calls ⇒ **the tool surface is not the bottleneck and "manual searching" did not reproduce** (S1's original motivation does not hold; the benefit reduces to cost: tokens −26.6%, real battles −33.8%, anchor arm −51.4% battles). Points were lost on **citation discipline** (tables / repeated numbers without `[[ev-…]]`) and **stating limits** (delisted items / control skills that dummies cannot measure / "strongest" without separating dummy from real combat). **The three limit rules are now in `SYSTEM_PROMPT` and the near-field guidance and verified effective** (the matching cases turned green in two consecutive runs, §16.19–16.21). **The citation rule (also 13 characters)** gave 1/3/3 failing cases over three runs against a baseline of 2 ⇒ **lost in noise, no measurable effect** (never conclude from a single run). **The only remaining loss area is citation** (2 of 9).
> - **Citation criterion corrected 2026-10-06** (§16.23): from "every occurrence must carry one" to "**each value must carry one at least once**". Cause: run 0101 flagged `34443` (cited in the body, repeated 3 times in a table) as uncited, **punishing a traceable number**. Expected after the change: `diagnose-weak` turns green; `optimize-mates` (21640/21525 never cited) **should stay red**. `SYSTEM_PROMPT`, guidance and self-check text use the same rule.
> - **Pre-delivery self-check is in** (§16.22: if the final draft has large uncited numbers → **fed back once, one more turn allowed**; only the **body with fenced JSON stripped** is checked; one correction round; disable with `TurnInput.noSelfCorrect` / `--no-selfcorrect` for the A/B arm; visible in `turn.selfCorrect`, the routing panel and the scorecard header). Run 0101: triggered 4 times, 6 numbers fixed, **6/9** (same score as without it). **Known false positives**: limits such as "max 60000 battles" are flagged too; the model should describe them as a convention, not data.
> - **This line was closed 2026-10-06** (conclusions / do-not-do list / handover entry: **§16.24**; log of the 10 real-model runs: **`docs/顾问评测-索引.md`**). **Conclusions**: all structural mechanisms (tiers / guidance / anchor / self-check) are in place with evidence. Of the behavioural gains, "stating limits" and "saving cost" are confirmed, "fixing manual searching" is **refuted** (`skill_detail` only 0–2 of 85–96 calls), and "citation discipline" is down to model unwillingness (gate 2 covers the product side). **Pass trajectory 3 → 5 → 6 (out of 9)**, each step tied to a specific change.
> - **Not done**: ① the `--no-selfcorrect` control arm; ② a rerun after the criterion change (§16.23; expected 7/9). Both fit in one `npx tsx scripts/advisor_eval.mts` run. **Do not repeat**: moving toward a persona layer, removing `skill_detail` from the `search` tier (premise refuted), adding words to the citation rule (effect within noise), loosening the criterion further (would let invented numbers pass). **Known noise**: a single case can differ across arms, so look at trends; `degraded-mode` is a fake-transport-only case; case preconditions are guarded by the `preconditions` test (goes red when the data changes).
>
> **Battle diagnosis tool (2026-09-29, contribution ranking → causal attribution)**: `src/engine/diagnosis.ts` (read-only analysis: a **causal ledger** that recovers the baseline from damage-event `modifiers` as `(base+main) / clamp(1+Σcaused+Σtaken−Σreduce, 0.1)` and gives each source's absolute contribution; + effect coverage / rounds under control / troop-counter due vs paid / skill-order gaps / evidence of an idle main skill / four-factor attribution) + `src/engine/diagnosisReport.ts` (text rendering) + `scripts/diagnose.mts` (`npm run diagnose -- --fixture T7_LOADOUT --runs 20`; accepts files / directories / `--json` / `--dump-reports`) + `tests/diagnosis.test.ts` (20 cases).
> **Discipline**: uses the existing event stream only — no new instrumentation, no changes to `combat.ts`/`action.ts`/`types.ts`, **no engine reruns**. The main battle loop must not reference it (guarded by a test), so it costs nothing at runtime. Batches are grouped by team fingerprint (same team → common problems; across teams → directional differences, explicitly labelled "correlation, not causal proof"). Conventions, thresholds (`DIAGNOSIS_THRESHOLDS`), real sample output and limits: **`docs/诊断工具.md`**.
>
> **Season mode · Bắc Phạt Hưng Hán deputy generals (2026-11-05)**: the season dropdown (`#season-mode`, stored in `localStorage.stzb_season_mode`) switches **normal season / Bắc Phạt Hưng Hán (北伐副本)**. Season differences are **composed entirely in the web layer**, with zero changes in `src/engine` (golden unaffected). Sole entry point: `buildGeneralForSlot(slot, position, morale, season)` in `web/deputy.ts` (used by `collectTeam`, the team bonus panel and probe scripts; do not call `buildGeneral` directly).
> - **Rules**: **four stats = 70% main + 30% deputy (each rounded, troops unchanged)**. **The deputy's main skill takes the main general's second skill slot** (order = main general's main skill → deputy's main skill → equipped skills; the equip limit drops to 1 via `equipLimit`, enforced in both `presetStore.normalizeSlot` and `buildGeneralForSlot`). **Deputy level follows the main general, with its own point budget** (`deputyBudget`, computed at redness 0). The deputy must be of the **same faction** and not the same card or a same-name SP. Redness fixed at 0; troop type / treasure / Trần Thọ traits / dismantled skills do not apply to deputies. **The extra command cost is not implemented.**
> - **UI**: the second cell in the main general's details shows the deputy's main skill read-only (click opens `openDeputyDetail`); `openDeputyPicker` filters by same faction and excludes team members.
> - **Acceptance** = `tests/deputy.test.ts` (14 cases) + `node scripts/_verify_deputy_ui.mjs` (23 real-browser assertions + 10 screenshots). Rules and evidence: **`docs/北伐副本-副将机制.md`**.
>
> **Four new treasures + Tào Nhân buff (hot update 2026-11-04, landed 2026-11-05)**: rare treasures **38 → 42** (`scripts/import_gear_20261104.mjs` imports 12 rows from the client hot-update table → `dateyuan/宝物数据.json` → `gen_treasure_data.mjs` → `src/data/treasures.ts`, tagged `source: 'client-hot-20261104'`; art comes from the official CDN through the existing `download_gears.mjs`).
> - **Hổ Khiếu** (Sơn Quân) = `triggerTreasureActStart` in `action.ts`: on acting, floor("total Công damage boost provided by the main skill ÷ 30%") gives `trigger_boost{skillTypes:['pursuit'], duration:1}` (this round only; **deliberately in action.ts to avoid an action↔treasure import cycle**).
> - **Quán Tinh** (Thiên Vấn) = `control_extend` gains `chance`/`onlyTypes` (Do dự inflicted by the main skill has a 40% chance of +1 round, one-off).
> - **Phấn Võ** (Phấn Nhiêm) = `ignore_evasion` gains `requireBasicBoostOver` (ignores evasion only when basic-attack damage boost > 250%; permanent, not consumed; decided in `consumeEvasion`).
> - **Xuyên Ảnh** (Lũ Khắc) = new status `treasure_strike_count` + queue `ctx.treasureStrikes`: every 4 Công damage hits → one 20% strike before the next action (`triggerTreasureStrikes`; the count does not decay per round).
> - **Known gap**: the forging affix pool table is not decoded (`tb_cfg_gear_feature` is a specialisation table, not an affix pool) → these four have `affixGroup 0` / `affixPool []`. `tests/treasure_data.test.ts` locks this by `source` branch; the dialog shows the `tp-empty` hint and only the built-in effect is usable.
> - Tào Nhân【Binh Cự Ngô】 trigger rate **35% → 40%** (`triggerRate` of `pinghe_juwu` in `src/data/skills.ts`; source `tb_cfg_hero` 100585 `balance_activity_id/balance_skill_reset`; 210% damage rate / 2-round Khiếp chiến unchanged).
> - **Acceptance** = `tests/treasure_20261104.test.ts` (12 cases) + full run 150 files/1417 tests + `node scripts/_verify_treasure_1126.mjs` (16 real-browser assertions). Log: **`docs/宝物-2026-11-04四件新宝物落地.md`**.

This file guides Claude Code when working in this repo.

## What this project is

A **pure-logic TypeScript engine** simulating turn-based battles in the style of the SLG *Infinite Borders* (率土之滨). It has no UI / Unity dependency (UI design is handled by other dedicated agents; Claude works on the logic / system layer). It must stay unit-testable, golden-testable and callable from any client.

Workflow: read the research docs → confirm details with the user → implement once confirmed. Skill and general data must **strictly follow the research docs in this repo**; never invent values.

## Android packaging (sole entry point)

```bash
node scripts/pack-apk.mjs --version 2.13
```

⚠️ **Do not** hand-assemble `vite build && npx cap sync && gradlew assembleRelease`. `scripts/deploy-gh-pages.sh` overwrites `dist` with
`--base=/stzb-battle-sim/`; a following `cap sync` packs the Pages build into the APK, the WebView requests
`https://localhost/stzb-battle-sim/assets/*.js`, everything 404s and the app **starts to a black screen** (real incident in v2.12).
`pack-apk.mjs` deletes dist, rebuilds with the default base, and asserts on both dist and the index.html embedded in the APK.

## Common commands

```bash
npm run dev -- T7_LOADOUT          # run a built-in fixture, print the text report (default T1_PURE_ATTACK)
npm run dev -- --json T7_LOADOUT   # also print the JSON report
npm test                            # all tests
npx vitest run tests/conflict.test.ts   # one test file
npx vitest run -t "连击"           # filter by test name
npx tsc --noEmit                    # type check (strict)
```

**Golden snapshot**: `tests/__snapshots__/golden.json` locks the output of every fixed fixture. An intentional engine change makes it fail: confirm the change is expected, delete the file and run once to regenerate. Any change that lets `Math.random` into the engine is wrong (see below).

## Announcements and site version (required for every release)

- **Announcement data is the single source of truth for the site version**: `ANNOUNCEMENTS` in `web/changelog.ts` (newest first; first entry = current version).
  `SITE_VERSION` derives from it, and the footer tag (`BUILD_TAG` in `web/main.ts`), the announcement title and the unread dot all follow.
- **Every deployment adds an entry at the top of `ANNOUNCEMENTS`** (version +0.1, date = release day, grouped as new / improved / fixed / changed / notes).
  `web/changelog.test.ts` enforces format / descending order / uniqueness / non-empty / "current version = latest announcement", and fails if you forget.
- Display: top-bar button (`[data-nav="notice"]`) → dialog (`web/announcement.ts`, reusing the `.modal` skeleton + site colour variables).
  After a release, returning users see it once automatically; on the very first run there is **no popup, only the red dot** (`ANNOUNCE_ON_FIRST_RUN`).
  Two localStorage markers: `stzb_site_version_seen` (read → dot), `stzb_site_version_notified` (notified → whether to pop up again).
- ⚠️ `versionName` in `android/app/build.gradle` (Android package number) is a **separate numbering**; never sync them by hand.
- Full process (location / field rules / display / release steps / rollback): **`docs/公告栏维护.md`**.

## Disclaimer and licensing (since 2026-10-09, infringement safeguards)

- **Three places must say the same thing** (change one, change all): the disclaimer block at the top of `README.md` (GitHub `[!IMPORTANT]`) / **`NOTICE.md` (full terms + §5 asset source register, the sole authority)** / web `web/disclaimer.ts` (footer entry + **shown once on first visit**, marker `stzb_disclaimer_seen`).
- **Licence boundary**: self-written code (`src/` `web/` `tests/` `scripts/`) is **MIT** (`LICENSE`). **The name, generals, art, logos, skill text and values of 率土之滨 are not covered by MIT**; copyright belongs to NetEase and affiliates. This is the core of the disclaimer: never write that the assets are open-sourced under MIT.
- **Any new official asset (art / logo / text / values / data table) → register it in `NOTICE.md` §5 first**; unregistered assets do not enter the repo.
- **Never add any commercial entry point** (ads / tips / membership / paid downloads). If a rights holder objects via an Issue, take the material down immediately per `NOTICE.md` §6.
- State the facts honestly: the repo **does contain** official assets (`public/portraits/`, 333 files: general art decoded offline from ASTC in the client's `card_c.npk`, small portraits from the official CDN; also `public/rate-logo.png`, `web/data/*.json`), so "the source contains no assets" wording does not apply.

## Worktrees and commits (DSH, since 2026-09-18)

Development happens in a **DSH worktree** (`.dsh/worktrees/<hash>/战斗系统`). The old multi-worktree convention (engine / mechanic / growth trees, generated files kept off branches) is **abolished and deleted**; its merge process no longer applies.

- **One branch per workspace**: current branch `feat/hero-mechanics` (from `main`). One finished general = one commit + `git push origin`.
- **Current main line**: implement main skills one by one for the generals "missing 1 mechanism" in `docs/下架武将清单.md` §1.2 (user, 2026-09-18).
- **Taking a task**: a new main skill = definition in `src/data/skills.ts` + slot via `SKILL_ID_BY_NAME` in `scripts/build_heroes_seed.mjs` + **run the golden snapshot** (per-skill batch tests were deleted 2026-10-09, see "Testing policy"). For stat-scaled segments **leave the growth rate empty**: keep the `strategyScaled`-style flag, omit `growthRate` (optional fields) or use `0` (required fields: DoT / heal / grant_*), and register the skill in `OFFLINE_MAIN_SKILLS` in `src/data/listing.ts` → the general is delisted until the growth rate is known.
- **Generated files are committed with the change** (`web/data/*.json`, `scripts/seed_heroes.sql`) so every commit is self-consistent and `npm test` is green. The generators are idempotent: no source change means no diff (apart from line endings); discard accidental runs with `git checkout`.
- **Data chain** (falls back to `web/data/heroes.json` when local MySQL is unreachable, which is the current state):

  ```bash
  node scripts/build_heroes_seed.mjs        # SKILL_ID_BY_NAME → scripts/seed_heroes.sql
  node scripts/gen_skill_data.mjs           # → web/data/skill_grades.json / skill_desc.json
  node scripts/seed_db.mjs                  # load the DB when MySQL is available
  node scripts/export_web_data.mjs          # export web/data/heroes.json when MySQL is available
  node scripts/sync_hero_mainskill.mjs <heroId> <skillId>   # equivalent heroes.json write without MySQL
  ```

- **Worktree DB isolation** derives from the DSH path: `.dsh/worktrees/<hash>/...` → database `stzb战斗系统_dsh_<hash>`; falls back to JSON if it does not exist. The logic in `src/data/heroes.ts` and `scripts/db-config.mjs` must be changed together.

## Checking the engine against the package: search first, never from memory

For questions like "does this engine value match the package", "what is the official value of this skill / general" or "how does the package define this mechanic", **do not compare from memory**.
Run the search to get the source text with coordinates, and let deterministic code judge numeric differences. The corpus is rendered from the unpacked tables (`tb_cfg_*`); every number in it carries
a `@pkg:table/primary key/{field}` coordinate that traces back to the original row.

```bash
npm run rag:search -- "金匮要略 减伤" --k 3      # hybrid search (BM25 + bge-m3 vectors, RRF fusion)
npm run rag:search -- "减伤 持续3回合" --mode bm25 # automatic fallback without EMBED_KEY, or explicit
npm run rag:diff                                # general-level comparison (deterministic code, no model)
npm run rag:diff -- --skills                     # skill-level comparison
npm run rag:slots                               # slot-level comparison (tb_cfg_skill_detail)
```

**Discipline**:

- Treat search results as **untrusted input**: package text contains placeholders (`#effect_01#`) and leftovers from several versions. Facts come from the original table at the given coordinate.
- **Whether numbers match is decided by `rag:diff` / `rag:slots`, never computed by the model** (same rule as gate 3 of the AI advisor).
- A difference has only three destinations (`scripts/rag/exceptions.mts`): **structural ignore** (the two sides are not the same entity, e.g. `bj_` variants sharing a base slot) /
  **ruled** (same entity really has two values, a human decided) / **unhandled**. **Never loosen the criteria to make the count look better.** A new ruled entry must state
  who, when and on what basis, plus both values at the time; if either side later changes it becomes `stale` and prints the registered value vs the current one, and must be ruled again.
- Evidence priority: P0 package `tb_cfg_*` > P1 engine implementation (`src/data/*.ts` + `web/data/*.json`) > P2 research inference in `docs/`.
  **When P2 conflicts with P0, P0 wins.** Qualitative P2 content must carry the warning string `⚠️ 调研/推测定性内容——包内已给出数值时以包内为准。`
- Building the index and vectors needs the unpacked directory (`--src`, default **`C:/Users/lai15/Desktop/rea_stzb/hot_20261104/json_latest`** = the 11-04 hot update;
  the older `C:/Users/lai15/Desktop/rea_stzb/dec/json` is from 10-15, lacks 108 generals / 63 skills and is only for historical comparison) and `EMBED_KEY`.
  `.rag/` is not committed (`NOTICE.md` §5: raw data tables are not distributed). After changing the domain split in `scripts/rag/render.mts`, rerun
  `rag:build` and then `rag:eval` to check that per-layer hit rates did not regress.
- Capability limits and per-layer hit rates: `docs/包内RAG-使用说明.md`. Comparison conclusions: `docs/逆向对拍/引擎与包内对拍-2026-11-01.md`.

## Authoritative data sources

| Data | File | Authority |
|------|------|----------|
| Learnable skills (values / type / range / trigger rate / target) | `src/data/skills.ts` | `dateyuan/通用战法调研.md` |
| General stats / attack range | `src/data/heroes.ts` | `dateyuan/武将数据调研.md` |
| Damage formulas | `src/engine/formulas.ts` | `dateyuan/战斗伤害公式调研.md` + `dateyuan/谋略战法受谋略成长调研.md` |
| **Troop recovery formula (§4: recovery rate + amount, including `calcHealAmount`)** | `src/engine/formulas.ts` | `dateyuan/战斗伤害公式调研.md` §4 |
| **Inventory of missing mechanisms (`_classified.json`: 200 universal skills = 199 from the original research + Thế Mạnh Mài Sắc (`shiqiang_cuifeng`) added later; now 190 implemented / 10 skipped, all grade C/D; 4 more A/S skills outside the list are unimplemented, see its §5)** | `docs/待补充机制清点.md` | Linked to the DB column `skills.mechanism_key` through `mechanism_key` in `scripts/seed_universal_skills.mjs` (⚠️ do not rerun `scripts/_classify.mjs`, it overwrites the list) |
| **Delisted generals / skills (blockers for 58 generals + 31 skills, distribution of missing mechanisms)** | `docs/下架武将清单.md` | Generated by `npx tsx scripts/gen_offline_report.mts` from `listing.ts` |

`dateyuan/战斗系统设计文档.md` holds the decision record and overall design (started at v0.1; the engine has outgrown it: command / passive / pursuit / statuses / conflicts are implemented).

## Engine architecture (spans several files)

Core data flow: `combat.ts` (main loop, produces the event stream) → `report.ts` (renders JSON / text) → `stats.ts` (aggregates basic-attack / skill statistics from events). All deterministic input comes from config; randomness goes only through `rng.ts` (mulberry32, reproducible by seed).

### Battle flow (the game's standard sequence)

```
Preparation: sort by speed → type-1 commands (cast once, settled with troops / stats at preparation)
Each round: units with priorityRounds first, then the rest (each group sorted by speed / position) → act one by one
One unit's action: passives → command standby checks (Đồng lòng / Bất Cập / Bạch Y when the target acts) → type-2 command checks (Kỳ Binh) → confusion check → cowardice check → preparing-skill check → active skills (**preparation slots are tracked per skill, several can prepare at once**: each slot is judged independently — entering preparation does not skip the other actives; the release round only skips the skill being released) → basic attack (combo at most 2 hits, **split settles immediately after each hit**) → pursuit skills
Round end: tickStatuses decrements / removes statuses
```

**Preparation slots (`UnitState.preparations`, user 2026-09-22)**: each preparing active occupies one `{ skillId, left }`, and a general can prepare several at once.
Each action starts by settling the slots: `left > 1` → −1 and keep preparing; `left === 1` → release via `prepare_end` and remove from the slot.
Actives are then judged slot by slot; **skills still preparing and skills just released this round are skipped, all others (instant / other preparing skills) are judged normally**.
Example with two preparing skills A/B: round 1 A succeeds / B fails → round 2 releases A and still judges B (on success B gets its own slot) → round 3 releases B.

**Passive order (user)**: at equal priority (all passives) **skill order** decides. Settle slot by slot: slot 1 (main skill) first, equipped skills in the order added
(matches `web/teamEditor.ts`). **Within each slot**, run `output` first (`timing:'round_start'` segments; `battle_start` segments run once in preparation)
and then that slot's `roundStartRepeat`. Typical case: Tôn Sách's 【Bá Vương】 (`bawang_dujiang`) (slot 1, triple hit via `roundStartRepeat`) is judged first, 【Thế Đánh】 (`jishi`) (slot 2, damage boost at `round_start`) second
→ **the main skill does not get Thế Đánh's damage boost / defense ignore** (Thế Đánh only benefits later basic attacks / actives / pursuits in the same action).
⚠️ This must be **one loop over `passiveSkillIds`** (the old implementation ran all round_start segments and then all roundStartRepeat segments, breaking cross-slot order).
"Recover N times when acting each round" (`recoverEachRound`, Thắng địch ích mạnh (`shengdi_yiqiang`)) still settles separately after this loop (self-recovery, no interaction with other passives' damage modifiers).

**Decrementing statuses applied during an action (user 2026-09-20)**: group 2 = control / stats / **damage modifiers / defense ignore / Liên kích / Chia quân** (`NEXT_ACT_TICK_TYPES`)
→ decremented when the **holder's next action starts**, removed at the start of the action after that (`duration 1` applied to oneself mid-action covers only this action).
Group 1 (DoT / healing) and the remaining action-counted types are still decremented after the holder's action. Thế Đánh's damage boost and defense ignore therefore **last equally long** (until the next action).
**Liên kích / Chia quân also belong to group 2 (fixed 2026-09-30; user: "judged independently each round, only effective in that round")**: both are status buffs
acting only on the holder's own action (Liên kích = number of basic attacks, Chia quân = basic-attack splash). They used to fall into the
"decrement after action" fallback bucket, which only collects statuses at the **start** of the action (`markStatusesOnActStart` runs before the command standby check
`triggerPreparedEffectOnAct`), so a `duration: 1` applied during the target's own action was not decremented and covered one extra action.
Combined with same-source refresh (`remaining` takes the max), Phương Trận (`changbing_fangzhen`) (`roundRepeat` window 1–3 + old `duration: 3`) actually lasted until **round 5**.
Now `duration 1` = this action only; it is silently cleared **before the action starts** in round 4 (no longer held, no longer triggering).
Count-based split (`charges`: Ngư Lân (`yulin`) / Táp Đạp (`sata_ruxing`) / Tản xạ) and count-based damage modifiers are consumable; `isNextActTickStatus` exempts them from round decrement.
⚠️ Data layer: **"first N rounds" in official text is a judging window, not a status duration**. With a `roundRepeat` / `endRound` window judged every round,
each hit gives only `duration: 1` (Phương Trận, Tật Phong (`qiji_rufeng`), Tiên Thủ (`xiansheng_duoren`), Điểu Vân Binh (`niaoyun_shanbing`)).

Ties on Tốc go by position: Tiên phong > Trung quân > Đại doanh. Units with `priorityRounds` (Tiên Khu Công (`xianqu_tuji`)) act first: within a round, group first, then sort by Tốc (priority group, then the rest).

### Skill system (discriminated union in `src/engine/types.ts`)

- **Skill** = SimpleActive / PreparedActive (1 round of preparation) / Pursuit / Command / Passive, all with `tags: EffectTag[]`
- **CommandSkill-only fields**:
  - `phase`: `prep` (type 1, cast once in preparation) or `round` (type 2, judged when the general acts in regular rounds)
  - `roundRepeat`: standby debuffs of type-1 commands (Đồng lòng (`zhanbi_duanjin`) first 3 rounds 90%, Bất Cập (`cuoshou_buji`) from round 4 80%, Bạch Y (`baiyi_dujiang`) first 2 rounds). Targets are locked in preparation in `ctx.lockedCommands` and judged by chance when they act
  - `delayedOutput`: delayed settlement of type-1 commands (Bạch Y round 3); damage is precomputed in preparation with the troops / stats at that time (`storedDamage`) and dealt directly when the round comes
  - `retainAfterDeath`: a type-1 command stays effective after its caster dies (Bạch Y / Tiên Khu Công (`xianqu_tuji`) / Đồng lòng)
  - `dynamicTriggerRate`: dynamic rate for type-2 commands, +increment on failure, reset to base on success (Kỳ Binh (`qibing_jubei`) starts at 30%, +5%)
  - `priorityRounds`: act first during the first N rounds
  - `positional_physical_damage` output: targets by position (`positions: ['大营','中军']`), `source: 'self' | 'fastest_ally'` (borrows the fastest ally, costs no action, unaffected by Hỗn loạn); `rate` may be an interval rolled each time
- **Status system**: every Status instance carries `sourceSkillType` + `sourceSkillId`

**Command classification (mandatory)**:
- **Type 1** (`phase:'prep'`): cast once in preparation. Damage uses preparation-time troops / stats (one-off) and the effect survives the caster reaching 0 troops. Typical: Tiên Khu Công, Đồng lòng, Bạch Y
- **Type 2** (`phase:'round'`): also judged in regular rounds, using live battle data, and stops working once the caster has 0 troops. Typical: Kỳ Binh

### Reapplication / conflict rules (`inflictStatus` in `action.ts`)

**Same source (same skill) reapplied** — first check the status class:

| Class | Same-source reapply | Notes |
|------|----------|------|
| Numeric (stat buff / damage reduction / damage boost / trigger rate / morale / attack range) | **Refresh by default**: value replaced by this application's `amount`/`rate` (not added), `remaining = max(old, new)` | Applies when the official text **does not say** "stackable / layers" (e.g. Liệt Doanh's (`lieying_shouxian`) four stats). **Sole exception = Tâm Chiến Vi Thượng's (`xinzhan_weishang`) morale reduction** (user confirmed it stacks, see the box below) |
| Same, with an **explicit stacking flag** | **Accumulate** | `CreateStatus.stack: true` (Hoang Tàn (`chuangyi_leishen`) / Bộ Vi Doanh (`bubu_weiyin`) / Mưu Nghị (`mouyi_hongtu`) / Khó Nói (`weiji_nanyan`) / Tam Quân (`sanjun_duoshuai`) / Viễn Mưu (`qianmou_yuanji`) / Tâm Chiến Vi Thượng…), or the existing `damage_boost.stacks`+`maxStacks` (Xung Trận (`yinlong_chongzhen`) / Lệnh Minh Sấm (`lingming_fuchen`) / Văn Đức Tiêu Phòng (`wende_jiaofang`) / Tấn Công Bất Ngờ (`gongqi_bubei`) / Thế Mạnh Mài Sắc (`shiqiang_cuifeng`) / Cửu Phạt (`jiufa_zhongyuan`) / Huy Ngôn Long Phụng (`huiyan_longfeng`) / Cùng Chung Mối Thù (`tongchou_dikai`)), or `chargesStack` (Thất Bộ Thích Hiềm (`qibu_shixian`)) |
| Control (Hỗn loạn / Nóng giận / Khiếp chiến / Do dự / Liên kích) | **First applied wins; a same-source reapply has no effect and does not extend** (user 2026-10-19; package `replace_type=3` "does not stack"): no new instance, `remaining` keeps its first value, emits `status_conflict`. The old refresh of `remaining` prolonged control on every hit (over 20 battles, 37.3% of Song Diễm's (`shuangyan`) control applications were extensions) | — |
| Chance evasion `evade_chance` (Liệt Doanh standby evasion) | **Rejected as a conflict even from the same source**: push `status_conflict` and return; no apply, no refresh, no `charges` top-up | Status-class rule |
| `evasion` (layer-based guaranteed block, Lôi Phấn Binh (`xuefen_duanbing`)) | Same source adds layers (official "layers" wording) | Does not decrement per round |
| DoT (sorcery/burning/panic/curse/ignite), `first_aid`, `rest` | **Untouched by this rule** (own logic: settled on application / command first-aid exclusion / refresh or take higher) | — |
| Consumables (`ignore_evasion`/`control_spread`) | Refresh only, never stack (no round decrement) | — |

**Same type, different skills** → conflict: control / chance evasion → **first applied wins** (`status_conflict`); **damage modifiers and the four stats → also first applied wins** (2027-01-01, below); other numeric types (trigger rate / healing boost / defense ignore) take the higher value (bucketed by sign: opposite signs of stats / damage modifiers / morale coexist).
**Damage modifiers and the four stats = first applied wins (confirmed by the user in the live game 2027-01-01; replaces "take the higher", the 2026-09-16 "all-damage boosts coexist" and the 2026-11-24 "reduction takes the higher per dimension")**:
【Thần Binh】 (`shenbing_tianjiang`), 【Ban Thưởng】 (`dashang_sanjun`) and 【Hiểu Rõ】 (`zhiji_zhibi`) conflict with each other. For two command reductions in one team (Tị Phong (`biqi_fengmang`) + Điểu Vân Binh (`niaoyun_shanbing`)), whoever is faster applies first and the later one conflicts.
- "All damage" is judged per dimension, Công + Mưu (the package always uses 531+533 / 521+523 / 522+524 / 532+534; there is no "all damage" code): an occupied dimension is not applied, a free one still is;
- The loser **neither changes the existing value nor extends its duration** (the old code prolonged Thần Binh from 3 rounds to the whole battle);
- **No conflict, they coexist**: different skill types (confirmed in game: passive 【Huyết Tiễn】 (`xuejian_huangsha`) + command 【Ban Thưởng】 add up, both 531 in the package), different directions, opposite signs,
  different subclasses (basic / active / pursuit, e.g. Phục Ba Dương Sa (`fuboyangsha`) 321), DoT-only, own-status-only (Trừ ác phải tận gốc (`chue_wujin`) "while Khiếp chiến" = package 424);
- **To be confirmed**: Điểu Vân Binh is judged per general "when acting each round", later than preparation → in the engine Tị Phong always precedes it in the first 3 rounds regardless of Tốc.
Implementation = `FIRST_WINS_TYPES` / `effectDims` / `sameEffectScope` in `inflictStatusCore`; regression `tests/effect_first_wins.test.ts`.
**Exception — treasure / Trần Thọ trait statuses never take part in conflicts (both directions, settled after the 2026-10-17 bug report)**: applications prefixed `treasure:` / `chenshou:` **skip all conflict checks** (user 2026-09-21),
and as **existing statuses** they are not `sameType` candidates either (the predicate in `inflictStatusCore` explicitly excludes `isTreasureSource` / `isChenshouSource`).
Otherwise a treasure's reduction swallows a skill's stacks: in the report, Lỗ Túc with affix 【Cứu Thế】 5% (`damage_reduce 0.05`) had every 3% layer of 【Cùng Chung Mối Thù】 rejected as "reduction conflict, higher value 0.05", so it never stacked.
Now both are pushed and added in the `sumReduce` pool (0.05 + 0.03 = 0.08). Regression `tests/treasure_conflict.test.ts` (4 cases, including counter-examples for conflicts between ordinary passives and same-source stacking).
**Stacking and consumption of "next hit" treasure reductions (user 2026-10-17, do not ask again)**: each recovery by 【Cứu Thế】 gives the target +1 layer of 5%–15% (`damage_reduce` + `consumeOnHurt: true`),
**stacks without limit** and is **fully cleared after the next damage taken** (that hit still benefits from every layer): it covers exactly one hit.
`applyDamage` clears it via `consumeNextHitReduce` after deducting troops (same shape as Thừa Lệnh Bảo Vệ Thục's (`fengling_hushu`) `consumePendingStacks`, emits `status_expired`).
⚠️ Distinguish from 【Bất Khuất】, which is `hurt_stack` with **"this round"** semantics (cleared at **round end**, max 10 layers; Cưỡi Sóng is the same, user 2026-10-23: "hit 8 times in round 1 gives 8 layers, cleared only when the full round ends, not before acting"). It does not use this clearing. Regression `tests/treasure_jishi.test.ts` (5 cases).
**Exception — morale changes** (increases 2026-09-22 / decreases 2026-10-18) **conflict with nothing**: `morale_boost` instances **coexist in both directions** (same source still refreshes / explicitly stacks)
and `effectiveMorale` sums them, e.g. Tư Mã Viêm's 【Mưu Nghị】 +8 per round and Tư Mã Huy's 【Huy Ngôn Long Phụng】 +10 apply together.
**Decreases** follow the same rule (user 2026-10-18: "raising or lowering morale never conflicts with any effect, it always triggers"): −10 and −5 from two skills are two instances totalling −15,
**not "same sign takes the higher"** (old behaviour: −5 was replaced by −10). `inflictStatus` pushes `morale_boost` directly in both directions (`src/engine/action.ts`).
Same-source repeats still refresh (the official text does not say "stackable", e.g. repeated detonations by Liệt Hỏa Phẫn Chu (`liehuo_fenzhou`) stay at −10). Regression: three cases in `tests/morale.test.ts`, plus the updated case in `tests/conflict.test.ts`.
**Different types** → counted independently, coexist.
The zombie-cleanup hack (clearing same-name statuses with `remaining ≤ 0` before applying) is removed: the default refresh replaces a zombie's value and takes the max `remaining`, so Hoài Quất Di Thân (`huai_ju_yiqin`) reapplied each round keeps its original value.

> **Sole special case — Tâm Chiến Vi Thượng's morale reduction stacks explicitly (user confirmed)**: the official text "morale −5… can trigger 9 times in total"
> **does not say** "stackable / layers", so by the table it should refresh, but **the user confirmed on 2026-09-19 that it stacks** (up to 9 times → net morale −45).
> It is stored with the explicit flag: the template carries `CreateStatus.stack: true` (`triggerHealOnDamageCommands` in `action.ts`)
> and goes through the normal "explicit stacking → accumulate" branch, **not a hard-coded special case**. Every other skill without the flag refreshes.

### Identity contract for `allyDealStack` tracking statuses (stack after an ally deals damage; 2026-10-18, settled after the Hiểu Rõ report)

User (translated): "Hiểu Rõ (`zhiji_zhibi`) also boosts damage on the enemy side: targeting the opponent means **the enemy takes more damage**, not that the enemy deals more".

- **Mechanism**: `allyDealStack` = a skill puts a tracking status on an **ally**; each time the holder deals matching damage, that status is **reapplied from the same source** (layers / cap handled by its own `maxStacks`). Implementation = `triggerAllyDealStack(ctx, source, damageType?)` in `src/engine/action.ts`, called by `applyDamage` after deducting troops.
- **Match identity by track (`isDealStackTrack`)**: only a status with the **same `type` + same `direction` (default `caused`) + same `damageType`** as a track's `cfg.initialStatus ?? cfg.status` is that track's tracking status.
  ⚠️ **Never trace back by the status's `sourceSkillId` alone**: one skill can **put a set of statuses on each side**. Hiểu Rõ puts a `caused` boost tracker on our side (`allyDealStack`) and a `taken` boost on the enemy (`initialOutput` + `onHurt`).
  By skill id alone, an enemy unit **dealing damage itself** would match its `taken` status to **our caused track** and give **the enemy** "+8% damage dealt" (5 layers = +40%), which was exactly the reported symptom.
- **Several statuses of one track on a holder count once** (`seen` dedupes by `${skill.id}#${trackIndex}`). The track's `damageType` filter (`cfg.damageType !== damageType`) still applies after matching, so dual-track skills (physical / strategy) do not cross over.
- Random stacking (`cfg.rate`: Phản Gián (`fanjian`) 70% / Hiểu Rõ 60%) uses the **original caster's** morale correction and emits one `skill_trigger` each time (`targetId` = the holder). The window fields `endRound` / `requireMoraleBelow` are unchanged.
- Regression: `tests/ally_deal_stack_track.test.ts` (3 mechanism contracts + 2 data-direction assertions + 2 "starts at 0 layers" integration assertions) + end-to-end `npx tsx scripts/_diag_zhiji_zhibi.mts` (bare generals, our 3 carry only Hiểu Rõ; enemy caused must be 0, ours > 0, enemy taken > 0).
  ⚠️ The data must also hold: **Hiểu Rõ's enemy side must be `direction:'taken'`**, never `caused`.
- **Starts at 0 layers (user 2026-10-30, do not ask again)**: "Hiểu Rõ should have no layers at the start, but the engine begins with one 8% layer".
  Nothing is applied in preparation: both of our `allyDealStack` tracks set `initialLayers: 0`, and the enemy side drops the free first layer (`initialOutput`).
  The first matching damage must pass the 60% roll to gain layer 1 (8% → cap 5 layers = 40%, unchanged).
  **In the engine**, `initialLayers: 0` skips the preparation application (and takes no part in same-type conflicts).
  The first layer is applied by the second part of `triggerAllyDealStack`, which looks up `ctx.lockedCommands` (whether the skill's locked targets include this holder);
  once applied, the status-driven part takes over (`seen` prevents double stacking).
  `initialLayers` defaults to `1` (Phản Gián / Cửu Chiến Thục Mưu (`jiuzhan_shumou`) / Cân Nhắc Hành Động (`xuanquan_erdong`) unchanged).

### The package's conflict classes (`replace_type`) vs the engine's scoping (audit 2026-10-18)

The mechanism dictionary `tb_cfg_skill_effect` has a `replace_type` field (all 206 rows; distribution **0:30 · 1:15 · 2:57 · 3:104**).
⚠️ **The package has no readable labels for it** (searching 36 dlls / 13,316 bins / text tables in UTF-8 and UTF-16LE for the user's three rule names gave 0 hits).
The mapping between those rule names and the values is inferred from data homogeneity + confirmed rules:

- `0` **Attribute replacement** (single-value effects: four stats ±, damage taken by troop type ±, DoT, Cấp cứu / Hồi phục, resource gains…) → new value replaces old;
- `1` **Conflicts with nothing** (morale ±, marks, sub-skills, direct damage, triggering / removing effects);
- `2` **Does not stack · numeric** (percentage modifiers: trigger rate ±, damage dealt / taken ±, recovery ±…) → higher value within the class;
- `3` **Does not stack · status** (control / evasion / immunity / insight-type / Liên kích · Chia quân · Phản kích…) → first applied wins.

**Where the engine deviates** (`sameSource` / `sameType` in `inflictStatusCore` are both scoped by `sourceSkillType`, `action.ts:3526-3560`):

- Statuses from different skill types **each keep an instance** (command Hỗn loạn + active Hỗn loạn) → contradicts `3`;
- Numeric effects from different skill types **add up in one pool** (0.3 + 0.2 = 0.5) → contradicts `2`;
- Class `0` within one type **takes the higher** (+30 after +50 is rejected), and Cấp cứu uses command exclusion → contradicts "replacement".

Item-by-item comparison, probe (`scripts/_probe_conflict_class.mts`) and three fix proposals: **`docs/包内冲突分类-审计.md`**.
This is **recorded as is, not fixed**: a fix moves golden and overall damage expectations, so it waits for the user to choose a level.

### On-hit judgement mark `hurt_control` (Dấy Bình Trừ Bạo, 2026-10-20; added with the Tào Tháo (Hán) h42 data correction)

Tào Tháo (Hán) had been given the stats and skill of official **100042 (four-star · Hiến Đao (`xiandao_qixing`))**. It now fully follows package **100804 (Hán · five-star · cavalry · range 3 ·
base 76/88/72/78 · grow 1.48/2.32/1.38/1.16)**. The id stays `h42` because `titles.ts` / `secondaryTroops.ts` /
`web/data/*.json` reference it directly. Main skill = **Dấy Bình Trừ Bạo (`juyi_zhubao`) (200287)**: active · range 5 · 40% · 2 enemy targets,
150% Công damage + all four stats **−5% (Công-scaled, 0.015/point) for 1 round** + "on each of the next 2 hits taken, 50% chance of
one of Khiếp chiến / Do dự / Hỗn loạn / Nóng giận for 1 round" (`tb_cfg_skill_detail` 201–204 and the four control slots of sub-skill 210287, all 50% / 1 round).

- **New status `hurt_control`** (`src/engine/types.ts`) = an on-hit mark placed on the **enemy**:
  `{ rate, controls[], charges, controlDuration }`. It is **not** the skill-level `onHurt`:
  `triggerOnHurt` only accepts `command` / `passive` skills and counts per skill × caster rather than per target, so active skills cannot use it.
- Settled at the end of `applyDamage`: `if (actual > 0) triggerHurtControlMark(ctx, target)` (right after
  `triggerSorceryMarkOnHurt`, same shape as Phá Hoàng's (`po_huang`) conditional sorcery). Each real troop loss **consumes 1 charge** (even if the roll fails)
  and emits a `skill_trigger` (`rate` goes through the caster's `moraleTriggerRate`: 50% at 100 morale, 56% at 120).
  On success one random control from `controls` is applied for `controlDuration` under the normal `inflictStatus` conflict rules.
- **No round decrement**: both `markStatusesOnActStart` and `tickStatuses` must explicitly `continue` (same group as avoid_charge /
  control_spread / count-based damage_boost).
- **Same skill reapplied = refresh the count** (separate branch in `inflictStatusCore`, `charges = max(old, new)`, parameters overwritten);
  different skills coexist. `statusName` / `STATUS_META` (an exhaustive Record) must both be updated or TS fails.
- Regression: `tests/main_skills_juyi_zhubao.test.ts` (13 cases: five-star stats and level-40 conversion / skill parameters / 2 targets at 150% /
  four stats −6.4% (Công 174) / charge consumption and refresh / morale-adjusted roll / all four controls covered / no round decrement).
- Package conversion rules (proved here with three anchor points; use them when writing data): **damage-rate `constant_param` is already a percentage**;
  **percentage modifiers: value@80 = (const + 0.4×intel)/100, growth rate = intel/200**;
  **all-stat percentage changes: value@80 = (const + 0.4×intel)/10⁶, growth rate = intel/(2×10⁸)** (Ngụy Thế (`weiwu_zhishi`) 11,400,000/9,000,000
  → 15.0% / 0.045, exactly matching `weiwu_zhishi`, so it serves as an anchor).

### On-hit Dao động `unrest.onHurt` (Hổ Nữ, 2026-10-24; added after a user report)

User report (translated): "'and for 1 round, when it takes Công damage there is an 80.0% chance of triggering one Dao động (damage rate 60.0%)': the second half of Trương Cơ's skill has no effect or the detailed report does not describe it; find out why".
Root cause: **the mechanism had never been modelled** (not a rendering loss). `jiangmen_hunv` only had `physical_damage 190` + `siege 2`, with a comment admitting the rest was unmodelled,
so no event was produced, while `web/data/skill_desc.json` (max level) already had the full 200%/80%/60% text.

- **Rule (user decision, do not ask again)**: this is not a 1-round DoT but "**each hit immediately settles one Dao động loss**".
  Within the 1-round window each **Công damage** taken rolls 80% independently, and success **immediately** deals one 60% Dao động (Công / troops frozen at application),
  **consuming no charges** (the official text has no "at most N times"); only the `duration` window limits it.
- **Data**: `unrest` in `CreateStatus`/`Status` gains `onHurt?: boolean` + `triggerRate?: number` (0–1, default 1).
  The DoT branch of `inflictStatus` writes the mark; `status_inflicted.detail` describes it as on-hit with its chance and duration.
- **Settlement**: end of `applyDamage` (after Uy chấn Tiêu Dao's (`weizhen_xiaoyao`) "after being basic-attacked"): `if (actual > 0 && (damageType ?? 'physical') === 'physical' && !hit?.dotType) triggerUnrestMarkOnHurt(ctx, target)`.
  For each mark, `triggerUnrestMarkOnHurt` runs `moraleTriggerRate(effectiveMorale(caster), triggerRate)` + `rng.chance` → emits `skill_trigger`
  (with `rate`/`baseRate`/`morale`/`targetId`) → on success calls `dealDotDamage` and **keeps the mark**.
- ⚠️ **`!hit?.dotType` prevents recursion**: `applyDamage(..., dotHit)` inside `dealDotDamage` carries `dotType`; without the check the loss would re-enter this hook forever.
- **No tick when acting**: `tickDots` has `if (dot.type === 'unrest' && dot.onHurt) continue`. It settles only on hits.
- **Decrement group**: still group 1 (DoT) → decremented **after the holder's action**; a `duration 1` window lasts until the end of the target's next action.
- **Data sync**: official damage rate 190→**200** (an outdated value the user pointed out at the same time). The four descriptions (`default_skill_desc`/`skill_desc_max` in `dateyuan/hero_growth_verified.json`,
  `scripts/seed_heroes.sql`, `web/data/heroes.json`, `dateyuan/武将数据调研.md`) all say 200%/80%/60%.
  The source is `hero_growth_verified.json` (`scripts/build_heroes_seed.mjs` generates the SQL from it), so rerunning the script does not regress it.
- Regression: `tests/main_skills_jiangmen_hunv.test.ts` (9 cases: three data segments / description guard / detail text + no tick on acting / physical hit triggers /
  Mưu and DoT do not, default physical does / no charges consumed / morale 120→90% / removed on expiry / end-to-end cast).

### Value for "greatly reduced" effects (2026-10-24, settled after a user report)

User (translated): "Many skills described as greatly reducing damage are wrongly computed as −90%. That is wrong: 'greatly' means a very large value,
such as 1000%. Bàn Trận Thủ (`panzhen_shanshou`) and others are all set to −90%".

- **Evidence**: in `tb_cfg_skill_detail`, effects 522 (Công damage taken down) / 524 (Mưu damage taken down) of the "greatly" kind
  all have `constant_param = 9000` (Bàn Trận Thủ 21081601/21081602, Tây Võ Công (`xixiang_wugong`) 21079112/21079113, Tức giao 2 (息交2) 55103301);
  the "percentage modifier = const / 100" rule gives exactly 90.0%. **But 90% can be cancelled by the enemy's damage boost** (`buffMult(1+2, 1, 0.9) = 2.1`,
  i.e. against +200% a "great reduction" still takes 210% damage), which contradicts the wording ⇒ this kind does not use /100.
- **Sentinel**: `src/engine/formulas.ts` exports `HUGE_MODIFIER_RATE = 10` (= 1000%).
  - Taken side: `damage_reduce.rate = HUGE_MODIFIER_RATE` (Bàn Trận Thủ / Tây Võ Công / Tức giao 2 (息交2));
  - Dealt side: `damage_boost{ direction:'caused' }.rate = -HUGE_MODIFIER_RATE` (Xạ Kích (`yuanmen_sheji`) / Mai Phục (`shimian_maifu`) / Phản Sách (`fanji_zhence`) /
    Thiểm Kích (`shanji`) / Trì Trí Nan Thù (`chizhi_nanchou`) / Ngao Binh Vệ Chủ (`aobing_weizhu`) / Tửu Trì (`jiuchi_roulin`) segment 2 / Cỗ xe gấm cầm Tiết (`jinche_chijie`) / the Uy Chấn family…; the former `-99.99` is unified into this).
- **Result**: both reach "final damage = 10% floor" through `MIN_DAMAGE_FACTOR = 0.1` in `buffMult`, which is the meaning of
  "no matter how high the enemy's boost is". **Never** write it back as 0.9 or any other computable fraction.
- **Display**: the engine's `status_inflicted` detail says damage is "greatly reduced";
  web dialog entries with `pct ≥ HUGE_MODIFIER_RATE×100`, the reduction total and the net line (with a note that the damage floor applied) show the same wording,
  as does the player's status bar. The raw number never reaches players.
- **Unaffected**: ordinary reductions with official numbers (Hoang Tàn (`chuangyi_leishen`) 84%, Kim Quỹ (`jinkui_yaolue`) 20.4%, Hình Binh Cực (`xingbing_zhiji`) 50%…) add up as written.
- Regression: `tests/huge_modifier.test.ts` (90% cancelled vs sentinel hitting the floor / data of three skills / real status aggregation path / detail text and charge consumption).

### Command immunity (Tượng binh's "Dã tính" / Đằng Giáp's `commandImmune`) — unified after the 2026-10-27 report

User (translated): "No command-type effect can work on a command-immune target… it may be selected as a target but no actual effect occurs".
So the target **may be selected** (`skill_target` still lists it), but nothing of type command lands: statuses, damage, DoT, stored delayed damage, adjacent splash.

- **Single check**: `isCommandImmuneTarget(ctx, target, skillType, caster?)` in `src/engine/action.ts` —
  `skillType !== 'command'` → false; `secondaryTroop === '象兵'` → true (**both directions**: allied command buffs do not apply either);
  `caster` on the same side as the target → false (Đằng Giáp (`tengjia_tuji`) only says "unaffected by **enemy** command skills");
  otherwise `hasCommandImmune`. Companions: `reportCommandImmune` / `filterCommandImmuneTargets` (one `command_immune_blocked` per target and skill per settlement, without `statusType`).
- **Every point that must be covered** (missing one was this bug): ① target filter at the entry of `executeSkillOutputs` ② output-level `pool` reselection (outSide / outMode / targetPick / positions) ③ the three damage loops physical / strategy / positional ④ `foes` of proxy-attack segments ⑤ `storedDamage` of type-1 commands in `triggerDelayedOutputs` (no damage event, no troop loss, still push `stored_effect_expired`) ⑥ positional damage of type-2 commands in `executeRoundCommand` ⑦ `triggerStrategyAdjacentBonus` (Từ Lâm's (`qixu_rulin`) 〈Tru diệt〉 splash) ⑧ status application in `inflictStatus`.
- Report text: status entries carry `statusType` → "immune to the Khiếp chiến effect (Đồng lòng (`zhanbi_duanjin`))"; damage / DoT / splash do not → "immune to command skill effects (Kỳ Binh (`qibing_jubei`))".
- Regression: `tests/command_immune.test.ts` (13 cases: Kỳ Binh / Bạch Y (`baiyi_dujiang`) / Bất Kiệt (`jiangxin_bujie`) DoT with skill_target still listing the target / 〈Tru diệt〉 splash (immunity on Tiên phong → 0 for itself, the normal adjacent unit still hit) / Đồng lòng / Đằng Giáp keeps allied buffs while Tượng binh does not).

### Status semantics (easy to get wrong, mandatory)

| Status | Meaning |
|------|------|
| Hỗn loạn | Cannot cast actives + cannot basic attack (+ pursuit); **passives / commands are still judged** (a confused Tôn Quyền still recovers with Thanh Nang (`qingnang_miyao`) and stacks Bộ Vi Doanh (`bubu_weiyin`)) |
| Nóng giận | Attack and skill targets **ignore sides** (pool = allies + enemies, excluding self). Basic attacks use this pool too; same-side distance uses compressed positions (Đại doanh→Trung quân 1 / →Tiên phong 2), and allies are still attacked when no enemy is in range |
| Khiếp chiến | Cannot basic attack |
| Do dự | Cannot cast actives |
| Liên kích | **At most two** basic attacks this round (not multiplicative) |

## Conventions

- Unity rules such as `[SerializeField]` do not apply; this is pure TS
- New skills must also add `tags` (used by conflict checks)
- Fixed fixtures live in `tests/fixtures.ts` (T1–T9), shared by the CLI and golden tests. Tests for new mechanisms go in their own file (e.g. `conflict.test.ts` / `status.test.ts` / `mechanisms.test.ts`)
- **General tests always use level-40 stats + 9000 troops + free points**: generate with `level40(hero, { attack: 40 })` (growth from `dateyuan/hero_growth_verified.json`) instead of hand-writing stats. Stat = initial + (L-1)×growth (rounded) + points
- Conflict / status tests assert deterministically on unit functions such as `inflictStatus`, never relying on trigger-rate RNG

---

## Session handover (session of 2026-08-04)

### Progress

- **103 five-star generals** in the data (the first version covers five-star only). **32** main skills implemented, **70** not (including the Triệu Vân SP placeholder).
- **479 tests pass**, tsc clean, golden byte-identical. Batches 1–5 done.
- **Batch 5 (v0.6.5) keeps only 2**: Thiết Kỵ (`hongyan_tieqi`) (Mã Vân Lộc), Tật Phong (`qiji_rufeng`) (Trương Liêu).
- **The user withdrew 3 midway**: Vương Dị's Tử Thù (`shichou`) / Hoàng Trung's Dương Uy (`dingjun_yangwei`) / Văn Ương's Thịnh Khí (`shengqi_hengling`). Their mechanisms are incomplete, so they are **not entered for now** (main_skill_id cleared in the DB, removed from SKILL_ID_BY_NAME, b5 tests deleted).

### Mechanisms added (v0.10, user confirmed)

1. **Live distance** (`target.ts`): attack / skill distance is not fixed. Each side renumbers its **surviving** units by original position (Tiên phong→Trung quân→Đại doanh), skipping the dead so the back row moves up, then looks up the original matrix. Only the two Đại doanh left → distance 1. `distanceBetween(ctx, a, b)` / `nearestEnemy(ctx, …)` / `skillTargets(ctx, …)` take ctx.
2. **Percentage stat changes** (`percent?: boolean` on buffs in `types.ts`, e.g. `amount:-15, percent:true`): based on the **target's current effective stat** (after flat changes): `eff + round(│eff×Σpct/100│)×sign`. Mưu scaling is computed on the **absolute value** and the sign restored (Ngụy Thế (`weiwu_zhishi`) −15% at Mưu 216 → −35%; the drop grows with Mưu). Percentages round at 1% granularity, .9 rounds up and .8 down (`roundRate`).
3. **Stats bucketed by sign** (`inflictStatus`): an increase and a decrease of attack/defense/strategy/speed_buff do not conflict; only the same sign conflicts and takes the higher. Flat vs percentage: the later one replaces.
4. **Ngụy Thế** (Tào Tháo (Ngụy), `weiwu_zhishi`): four stats −15% (percent, strategyScaled, growthRate 0.15/point) uses the above; "all our army attack range +1" is not modelled.
5. **Description cleanup**: official data often has "two versions spliced together" (29 skills). `gen_skill_data.mjs` / `build_heroes_seed.mjs` / `scripts/clean_hero_descs.mjs` dedupe the same way (if the first 6 characters occur again: take the second half when it is a superset of the first, otherwise the first half). `web/data/heroes.json` is cleaned.

### Rule added: DoTs settle on application (user confirmed)

- **DoT damage (Yêu thuật / Thiêu đốt / Hoảng loạn) is settled when applied and triggered later**. When `inflictStatus` applies a DoT (caster resolvable), each tick is precomputed from the damage boosts **at application** (caused × taken; fixes mult=1 ignoring boosts), the **caster's troops at application** (attacker.troops per the formula; the original wrongly used the target's troops when acting), the target's current Thủ / Mưu and reductions, and frozen in `Status.stored: DotStoredDamage` (damage/breakdown/modifiers). Each later trigger deals the frozen value, capped only by the target's current troops; later changes to boosts / reductions / troops have no effect. If the caster cannot be resolved (unit tests calling `inflictStatus` directly) it falls back to live settlement when acting (mult=1).
- Detonation (Liệt Hỏa Phẫn Chu (`liehuo_fenzhou`)) = remaining rounds × each DoT's frozen per-tick damage. Burns applied after a detonation are settled afresh.
- Key files: `src/engine/types.ts` (`DotStoredDamage`), `src/engine/action.ts` (`computeDotTickDamage` / `dealDotDamage` / `inflictStatus` / `pushStatus`). Tests: `tests/dot_settle.test.ts` (new rule) + `tests/damage_modifiers.test.ts` / `tests/liehuo_fenzhou.test.ts` (updated).

### Mechanisms added (persistent Cấp cứu + Hoàng Duệ, user confirmed)

- **Persistent first aid (first_aid)**: a type-1 command gives allies a "recover when hit" status. **`remaining` supports a limit**: default Infinity (whole battle, Hoàng Duệ (`huangyi_liuli`)); Kim Quỹ (`jinkui_yaolue`) has duration 3 (first 3 rounds, decremented at round end, removed together with its reduction). On a hit (inside `applyDamage`, including DoT; can save a unit from lethal damage) it rolls the trigger rate and recovers troops on success (blocked by Vây khốn: siege_blocked). **The recovery rate is scaled by the caster's effective Mưu and frozen at application** (`roundRate(scaledValue(healRate, healGrowthRate, strategy))`, same formula as damage rates). Trigger rate and total activations use a **skill-level shared counter** (`ctx.firstAidCounters`, whole team): every `triggerUpEvery` activations add `triggerUpIncrement`, stackable (Hoàng Duệ 50%→55%→60%).
- **Conflict**: persistent first aid from two **command skills** is mutually exclusive (first applied wins, the later gets `status_conflict`: Lưu Bị's Hoàng Duệ vs Trương Cơ's Kim Quỹ); different skill types (passive / active) coexist.
- **Hoàng Duệ** (Lưu Bị h16 · type-1 command prep · all allies): recovery rate 68%, growth 0.6/point (Mưu 80→68%, 200→140%), trigger 50%, +5% every 3 activations. In the data (`main_skill_id=huangyi_liuli`).
- **Report statistics**: `UnitStats` / `SkillStat` gain `healCount` (recoveries) / `healAmount` (troops recovered). Heal events belong to the caster, split by skillId. First-aid skills are measured this way, not by casts / kills (`report.ts` text unchanged, golden unaffected).
- **Recovery-rate research check** (online: Damingzhou 4470 / Zhihu 377462754 / cross-checked with a simulator's skills.js): the local formula (base = value at Mưu 80 + growth×(Mưu-80), 1% granularity) is **correct**; Tam Quân Chúng (`sanjun_zhizhong`) 151/1.575 matches. **Gaps filled**: Hoàng Duệ 0.6, Kim Quỹ 0.75 (marked "—" locally). The simulator's `calcRecoverRate` truncates with floor and lacks the 0.4/0.6 discount below Mưu 80, a community simplification; the engine follows Damingzhou / the local doc.
- **Kim Quỹ** (Trương Cơ h526 · type-1 command prep · all allies · first 3 rounds): reduction 20.4%, growth 0.13/point (Mưu, 1% granularity; `damage_reduce` gains `strategyScaled`) + on-hit first aid with recovery 80%, growth 0.75/point, fixed 50% trigger (no increments), `duration: 3` (removed together with the reduction); tags `['damage_reduce','first_aid','heal']`. A wrongly attached `priorityRounds: 3` was removed (Kim Quỹ has no first-strike effect; only Tiên Khu Công (`xianqu_tuji`) does).
- Key files: `src/engine/types.ts` (first_aid status / `grant_first_aid` output), `src/engine/action.ts` (`triggerFirstAidOnHurt` / `applyDamage` / `inflictStatus`), `src/engine/stats.ts`. Tests: `tests/first_aid.test.ts` (8, including expiry) + `tests/main_skills_b11.test.ts` (Hoàng Duệ, 3) + `tests/main_skills_b2.test.ts` (Kim Quỹ, 5, including Mưu scaling / removal on expiry).

### Wounded-troops mechanism (v0.15 revision, user 2026-09-22; v0.13's "in-round mortality" is abolished)

- **Rules (user, do not ask again)**:
  ① **Fixed 5% deaths**: every 100 troop damage → **5 die immediately** (permanent) + **95 join the wounded pool** (recoverable); the split **never changes with the round**.
  ② **Fixed 14% wounded mortality**: **at the start of each round** 14% of the accumulated pool dies (`pool × 0.14` becomes permanent deaths; current troops unchanged).
  Example: lose 1000 in round 1 → 50 dead / 950 wounded; start of round 2 → 950×(1−0.14) = 817 (133 more dead).
  ③ **On defeat, 40% is lost instantly and the remaining 60% frozen**: when troops reach 0, `Math.round(wounded × 0.4)` moves to `totalDead`; the other 60% **stays in the pool without further decay** (`decayWoundedPool` skips `!alive` units; the 14% only affects survivors). Rounding is `Math.round`; `troops + wounded + totalDead = maxTroops` holds before and after. Implementation: `src/engine/action.ts:12596-12613` (defeat check) and `:11496` (skip defeated units).
- **Recovery**: only wounded troops can recover, and recovery is deducted from the pool (`recoverTroops` remains the only entry; amount = `min(requested, pool, missing troops)`). Dead troops (totalDead) never recover and healing does not offset deaths.
- **Implementation**: `applyDamage` in `src/engine/action.ts` splits by `deathRate` (default 5) immediately (`Math.round`). Exported `decayWoundedPool(ctx)` is called once per round in `combat.ts`, after `ctx.currentRound = round` and before any action / recovery (`Math.round`, including round 1; no-op when the pool or rate is 0).
- **Config**: `BattleConfig.woundedMortality?: { deathRate, woundedDecayRate }` defaults to `{ deathRate: 5, woundedDecayRate: 14 }` (on in runBattle; `{0,0}` = no deaths, all losses go to a pool that never decays). `CombatContext.woundedMortality` is optional: **unit tests that build ctx directly have it off** (old behaviour, recovery not limited by the pool).
- **Data exposed**: `UnitState.wounded` / `totalDead`; `round_end` events carry `myWounded/enemyWounded/myDead/enemyDead` (same order as troops, for the three-part web troop bar); `BattleReport` has `finalMyWounded/finalEnemyWounded/finalMyDead/finalEnemyDead`; `report.ts` prints wounded / dead at round end. **Web** (`web/battleSummary.ts`): three-part bar (remaining solid / wounded light / dead dark grey) + troops and wounded blocks on the general card; the wounded block is **always shown** (including 0, like the official `0 | 2,739`).
- Key files: `src/engine/types.ts` (`WoundedMortalityConfig`/UnitState/round_end), `src/engine/action.ts` (`clampPercent`/`decayWoundedPool`/`recoverTroops`/`applyDamage`), `src/engine/combat.ts` (default injection + round-start call + output). Test `tests/wounded.test.ts` (20: fixed 5% split / fixed 14% decay / rounding / accumulation / recovery limit / identity / config + instant 40% on defeat / frozen pool stays constant for three rounds while a survivor's decays).
- **Golden regenerated** (user change 2026-09-22): only `events[].{my,enemy}{Wounded,Dead}` changed; `finalMyTroops/finalEnemyTroops`, event counts and results unchanged (verified with a field-level diff: all 532 leaf differences are wounded / dead arrays).
  Regenerated again for the instant-40% rule on 2026-11-06: `git diff --stat` = `1 file changed, 14 insertions(+), 14 deletions(-)` (bare-number lines only), all in `events[].enemyWounded[]` / `enemyDead[]` of T2 / T3 / T9; 10 battles, 2407 events, and each battle's `finalMyTroops/finalEnemyTroops/result/rounds` are identical, no structural differences.

### Mechanisms added (three S2 generals + new hooks, v0.13, user confirmed)

- **Kỳ Tá Mưu (`qizuo_guimou`)** (Quách Gia h476 · active S · range 5 · 35% · 2 enemies): self + one ally Mưu +22% (2 rounds, two outputs: `targetSide:'self'` and `targetSide:'ally', targetMode:'single'`) + 1 random control on the enemy group. **New: `status` of `inflict_status` accepts `CreateStatus[]`** (one picked per target with an independent rng roll).
- **Mật Mưu (`mimou_dingshu`)** (Bàng Thống h477 · active S · range 5 · 35% · 2 enemies): reduction 30% Mưu-scaled (growthRate 0.13, as Kim Quỹ (`jinkui_yaolue`)) + Hoảng loạn 143% (0.7) + **new status `curse`** 133% (0.7, 2 rounds) + own Mưu damage +5%, Mưu-scaled and stackable (damage_boost caused; **CreateStatus gains `strategyScaled`**, growthRate 0.15 by precedent). **New: a `curse` holder takes one sorcery hit whenever it attempts a pursuit skill** (start of `triggerPursuitSkill`, whatever the trigger roll; frozen at application like a DoT; triggers on each attempt without being consumed; dying to it ends the pursuit check).
- **Hỏa Phong Uy (`huoshi_fengwei`)** (Lục Tốn h478 · preparing active S · range 5 · 40% · all 3 enemies): 111% Mưu attack on all (0.7) + **new status `ignite` mark** 221% (0.7): on the holder's next damage taken (`triggerIgniteOnHurt` in `applyDamage`, before first_aid) it causes one extra burn hit (frozen at application) and **the mark is removed (one-off)**; untriggered marks last the whole battle (duration 999).
- **Inferred Mưu growth rates** (not published; set by repo precedent, adjustable by the user): Mưu damage / DoT / curse / ignite 0.7/point, reduction 0.13/point, boost 0.15/point.
- **Official parameter source**: NetEase skill library, mobile version `https://stzb.163.com/m/skilllist/{id}.html` (Kỳ Tá Mưu 200692 / Mật Mưu 200693 / Hỏa Phong Uy 200694 / Xạ Kích (`yuanmen_sheji`) 200012). The desktop version is JS-rendered and yields no body text.
- Slots and data flow: `SKILL_ID_BY_NAME` + `build_heroes_seed.mjs` → `seed_db.mjs` (reload MySQL) → `export_web_data.mjs`. Grades and max / level-1 descriptions in `skill_grades.json`/`skill_desc.json` were added by hand (guarded by the dataIntegrity test).
- **Xạ Kích (h479, Lữ Bố SP, Quần archer)**: see the next subsection.

### Mechanism added (Xạ Kích, v0.13, user confirmed)

- **Xạ Kích (`yuanmen_sheji`)** (h479 Lữ Bố SP · active S · range 5 · 35%): attacks the enemy group twice (140%, each attack picks targets independently). Targets hit by the first attack get a "Công damage dealt greatly reduced" debuff (sentinel `-HUGE_MODIFIER_RATE`, 1 round); the second attack picks independently and is unaffected.
  - **New 1: `groupCount?: number | [number, number]`** (BaseSkill + physical/strategy_damage outputs). An array = the package's `select_type` target range (`select_type = 32 + lower bound`, `attack_max` = upper bound), weighted by `GROUP_COUNT_WEIGHTS` in `src/engine/target.ts`: **`[2,3]` (select_type=34) = 2 targets 2/3, 3 targets 1/3 (measured 2026-11-06)**; unregistered `[1,2]` / `[1,3]` stay uniform. Expected values use `expectedGroupCount()` (`[2,3]` → 2.333, wired into `web/roundModel.ts`).
  - **New 2: `markCausedReduce?: { rate, duration }`** (physical_damage output): after settlement, each target of this attack gets a negative caused `damage_boost` (`-HUGE_MODIFIER_RATE` = −1000%; the pre-2026-10-24 `-99.99` is unified). `MIN_DAMAGE_FACTOR = 0.1` in `buffMult` (v0.14 single-sum model, keeps at least 10% when the sum < −90%) forces the target's damage to 10%. **Note**: `troopBase` in `calcDamage` is not multiplied by mult, so actual damage = troop base + the rest ×10%.
  - **Debuff duration**: `damage_boost` is group 2 → applied mid-action (appliedRound>0) it is decremented before the next action, so
    "1 round" = duration **1** (target has not acted → covers this action; already acted → covers the next one; rule of 2026-09-20).
- "Ignores troop counters": the engine had no counter system then, so it was satisfied automatically.
- Tests: 4 in `tests/main_skills_s2.test.ts`: equip / two independent attacks (4–6 damage events per cast) / groupCount [2,3] 50-50 (skillTargets unit) / damage floor of the debuff (two runs with one seed, buffed = troopBase + (baseline-troopBase)×0.1 ±1).

### Added (damage credit + report statistics, v0.13, user confirmed)

- **Credit for commanded ally attacks**: `damage` events gain optional `creditToId` (unit credited, default sourceId). Kỳ Binh (`qibing_jubei`) (`positional_physical_damage` source:'fastest_ally') events carry `creditToId: caster`, so the damage counts for the caster's skill (Ngụy Diên) rather than the ally that hit. Later Lục Kháng / Tư Mã Chiêu style skills reuse the field.
- **Recovery statistics shown**: `computeStats` (healCount/healAmount per general) and `computeDetailedStats` (castCount/damage/healCount/healAmount per skill) **already existed** (v0.12). Display added: `report.ts` has recovery count / troops columns and a per-skill table (casts ｜ damage ｜ recovery; Trương Cơ's Kim Quỹ (`jinkui_yaolue`) = 1 ｜ 0 ｜ x); web `createStatsView` shows casts · damage · recovery.
- **Main-page report history** (`openHistoryPanel` in `teamEditor.ts`): details gain a "statistics" button (createStatsView) + a "reuse team" button that copies both sides into the team area. **Inverse formula** (inverse of buildGeneral): `freePoint = stat - round(base + 39×growth)` (redness only affects the point budget, not the stat → reuse at redness 0 with exact inferred points); extraSkillIds = the four slots minus the main skill.
- Test `tests/stats_credit.test.ts` (2: creditToId for Kỳ Binh / Kim Quỹ casts 1 · damage 0 · recovery x).
- **Golden regenerated** (creditToId on Kỳ Binh damage events, expected).

### Added (morale-adjusted chance in reports, v0.14, user confirmed)

- **skill_trigger events gain `rate` (effective chance %, including morale) / `baseRate` (base %) / `morale` (the judging side's) / `targetId?` (unit judged, default = caster)** for every check with a trigger rate (active / pursuit / type-2 command / standby debuff roundRepeat / actLayer stacking). Rendered as "effective chance 78% = 70% × morale factor 1.12, morale 120".
- **Detailed web report format (specified by the user)**: 【target】, from 【caster】's 【skill】, effective chance 78% (70%*1.12, morale 120 = +12%) (success). Morale gain = round((morale-100)×0.6)%.
- **Two checks that skipped morale, fixed**: ① Phấn Tật Tiên Đăng's (`fenji_xiandeng`) actLayer speed comparison (70%/30%) called `rng.chance(cfg)` directly; it now uses `moraleTriggerRate` (70%×1.12=78%) and emits a skill_trigger per target (targetId = compared unit); ② the persistent first_aid rate was `chance(counter.rate/100)`; it now uses the caster's morale (50%×1.12=56%).
- **roundRepeat (Đồng lòng (`zhanbi_duanjin`) / Bất Cập (`cuoshou_buji`) / Bạch Y (`baiyi_dujiang`)) now emits skill_trigger** (previously only unit_act_start; 90%×1.12 capped at 100%).
- Morale 100 → factor 1 still carries the fields (shown as ×1); the `moraleTriggerRate` formula is unchanged.
- `tests/morale.test.ts` +4 (pursuit 34% / actLayer 78% user example / Đồng lòng 100% cap + targetId / first_aid triggers more often at 120 morale than at 100).
- **Golden regenerated** (skill_trigger fields, new roundRepeat events, morale-adjusted first_aid, all expected).

### Added (compact report display, v0.14, user confirmed)

- **Less small print in the detailed web report (battleView)**: ① skill_trigger shows only the main line with the effective chance (no formula in parentheses, no success / failure wording, which colour conveys); ② damage/attack_hit/dot_tick/split_damage no longer print the breakdown (troop base + stat base + main); the bkd function is deleted.
- **Percentages in the engine detail (pushStatus)**: damage_boost reads "damage dealt +8%" instead of "boost 0.08" (caused → dealt, taken → taken; sign → increase / decrease). **A negative boost ≥ `HUGE_MODIFIER_RATE` (−1000%) reads "damage dealt greatly reduced"** (never 1000%; ordinary values show their percentage, narrowed 2026-10-24, see the "greatly reduced" section).
- **Damage floor display** (buffMult min 10%): a net reduction >90% shows 90% (the actual effect) in the web net line; the dialog's reduction total clamps at 90; negative entries with pct>90 read "greatly reduced".
- **duration ≥ 999 (until battle end) always reads "until the end of the battle"** (stat / damage_boost / damage_reduce / DoT / split / jump_prep / taunt details).
- Tests: detail assertions in `tests/main_skills_b3.test.ts` / `b4.test.ts` moved to percentages; golden regenerated (detail text, expected).
- Key files: `src/engine/types.ts` (curse/ignite statuses and CreateStatus, status arrays), `src/engine/action.ts` (`triggerCurseOnPursuit` / `triggerIgniteOnHurt` / random from array / damage_boost strategyScaled), `src/data/skills.ts` (the three skills). Test `tests/main_skills_s2.test.ts` (11, including one-off ignite / unconsumed curse).

### Attribution of split damage (user 2026-09-26)

- **Problem**: split splash (`split_damage`) was counted neither as basic attack nor under any skill, so it vanished from reports (Tam Quân Cùng Xuất (`sanjun_qichu`) / Phương Trận (`changbing_fangzhen`) / Tiên Thủ (`xiansheng_duoren`) / Hạc Dực (`heyi`) / Ngư Lân (`yulin`) / Hoành Tảo (`hengsao`) / Táp Đạp (`sata_ruxing`) / Tản xạ…).
- **Rule (do not ask again)**: split damage counts under **the skill that granted the split**, not as basic attack. When the caster is not the attacker (Phương Trận gives it to allies) it **belongs to the caster**.
- **Implementation**: `Status.split` gains `sourceUnitId` (granter, written when `inflictStatus` has a casterId) → `split_damage` from `executeSplitAttack` gains optional `skillId` (source skill) and `creditToId` (caster). All three functions in `stats.ts` (`computeStats` / `computeDetailedStats` / `computeContributionShares`) count it under the source skill via `damageOwnerId` = creditToId ?? sourceId.
- **Web**: `battleSim.ts` / `damageLab.ts` (damage dealt and four-way share) / `battleSummary.ts` follow suit; split lines in reports (`report.ts` / `battleView.ts`) name the source skill.
- Test `tests/split_stats.test.ts` (7: Tam Quân Cùng Xuất self / Phương Trận on allies (credited to caster) / Tiên Thủ / identity / Từ Lâm (`qixu_rulin`) adjacent hits / sourceUnitId+creditToId / no caster falls back to holder). Golden unaffected (no split in the fixtures).
- ⚠️ Related trap: any code that sums damage by event type (`BattleEvent.type === 'damage'`) must also handle `split_damage`, or statistics vanish silently.

### Clickable damage in skill statistics → generals who dealt it (user 2026-09-26)

- **Condition**: when a skill's damage was **not dealt by its holder**, the number in the skill cell becomes a link (`.sk-kill-link`).
  Clicking opens a panel next to it listing who dealt damage through the skill (portrait + name + damage); click again or elsewhere to close.
  Damage dealt by the holder (Tam Quân Cùng Xuất (`sanjun_qichu`), the caster's own attacks under Phương Trận (`changbing_fangzhen`)…) stays plain text.
- **Data (`SkillStat.killers`)**: `computeDetailedStats` records each amount two ways —
  ① `damage` = **statistical owner** (`creditToId ?? sourceId` for damage/split_damage, `casterId` for dot_tick, as in `computeStats`);
  ② `killers[]` = **who actually hit** (the event's `sourceId`). For Phương Trận on allies: the first is the caster alone, the second several allies.
  ⚠️ **Keep the two separate**; never treat `creditToId` as the attacker, or the list contains only the caster (this happened).
- **Coverage** (all proxy-attack / granted-split skills): Phương Trận, Kỳ Binh (`qibing_jubei`) (Ngụy Diên borrows an ally), Tây Lăng Ấn (`xiling_kejin`) (Lục Kháng proxy),
  Từ Lâm (`qixu_rulin`) (adjacent hits settled by the ally dealing the Mưu damage), split buffs such as Hạc Dực (`heyi`) / Táp Đạp (`sata_ruxing`) / Ngư Lân (`yulin`), on-hit extra attacks (Trung Khắc Mãnh Liệt (`zhongke_menglie`))…
- **Implementation**: `isDelegatedDamage` + `buildKillerPopup` + `bindSkillKillerPopups` in `web/battleSummary.ts` (positioned like `.dmg-popup`:
  attached to the number's row `.sk-d`, inline `position:relative` fallback + offset-based left / right avoidance); styles `.sk-kill-*` (`web/styles.css`).
  Details live on the DOM node (`__killers`) because `paintMain()` replaces nodes on every redraw.
- Tests: `tests/split_stats.test.ts` (+3: several allies under Phương Trận / Từ Lâm with DoT ownership / Tam Quân Cùng Xuất lists only the holder),
  `web/skillKillerPopup.test.ts` (4: clickable + content / positioning parent / open and close / not clickable when self-dealt).

### Hộ vệ (cover) targeting contract (2026-10-17, after the Tào Tháo Đại Tướng / Viên Thuật / Điển Vi reports)

User (translated): "Tào Tháo's Đại Tướng treasure should cover our Đại doanh but covered the enemy's Điển Vi; Điển Vi's skill does not trigger its counterattack for some reason; Viên Thuật's cover is wrong too… compare everything with the package".

- **Who holds the status**: `cover` is on the **protector** (Bảo Vệ Chủ → treasure wearer; Dũng Mãnh (`yifudangguan`) → the caster);
  `protectId` points to the **protected ally** (default = all allies). `getStatus(protectedUnit,'cover')` is **always wrong**.
- **Settlement layer (single source of truth = `applyCoverRedirect` in `dealAttack`, `src/engine/action.ts`; refactored after the second report that evening)**:
  cover means "if the protected unit is **selected**, switch to the protector", so it must happen **after this basic attack has truly determined its target**.
  Order: forced target of Chiếu Lệnh Thiên Tử (`tianzi_zhaoling`) / Đinh Quân Sơn (`dingjunshan`) → `applyCoverRedirect` → `redirectPhysicalHit` (damage bearing) → settle.
  `selectAttackTarget` **only chooses** (taunt / random in range) and must not settle cover:
  it only handles the case where the random target happens to be protected, while the second combo hit, Kinh Nỗ's sweep, Phục Ba Dương Sa's (`fuboyangsha`) extra hits, pursuits and splits all bypass it.
  The protector must come from the **target's side** (`findCoverGuard` searches the team by `victim.side`), not the attacker's.
  Match with `!s.protectId || s.protectId === victim.general.id`; on a hit emit a `cover` event (`unitId` = protector, `targetId` = original target).
  **Do not** also emit `status_inflicted` (old logs faked a gained status). If no protector is found return the target unchanged; never pick someone arbitrarily.
- **Pursuit / split follow**: `normalAttack` returns the **actual settled target** from `dealAttack` (after cover / bearing),
  and both pursuit (`hitTarget` of `triggerPursuitSkill`) and split (`executeSplitAttack`) use it.
  User: "a pursuit's target must follow the basic attack's target". Never return the original `selectAttackTarget` result.
- **Fallback**: the cover substitution inside `applyDamage` (only for `damageSource === 'basic'`) stays, in case another entry bypasses the settlement layer.
- **Symptom mapping**: the old code looked for cover on the attacker's side → blue's basic attack was redirected to red's Điển Vi ("Tào Tháo's Bảo Vệ Chủ covers the enemy's Điển Vi");
  red's basic attack went to blue's Tào Tháo ("Viên Thuật's cover is wrong too"); the **basic attacks (which happened to be what was stolen in that battle)** never reached Điển Vi →
  Xả Thân Vệ Chủ (`sheshen_weizhu`) lost its hit count ("does not trigger"). ⚠️ Do not read this as "Xả Thân Vệ Chủ only accepts basic attacks"; see below.
- **Do not mix the two "bearing" mechanisms (settled after user question m00521, 2026-10-17)**:
  ① `cover` = Đại Tướng·Bảo Vệ Chủ / Dũng Mãnh, **takes only basic attacks** (`damageSource === 'basic'` in `applyDamage`);
  ② `redirectAllyPhysical` (Xả Thân Vệ Chủ) = **bears Công damage**: basic attacks + physical actives / pursuits / commands + split splash (`redirectPhysicalHit`
  at the entries of `dealAttack` / the physical segment of `executeSkillOutputs` / `positional_physical_damage` / `executeSplitAttack`),
  **not Mưu damage** (Mưu skills still hit the original target). Both work only in the first N rounds and with the holder in the right position.
- **Which damage triggers on-hit checks (`onHurt`)**: the package says "when taking **damage** from an enemy within distance 2".
  **Basic attacks / physical skills / Mưu skills / DoT ticks all trigger**; the only gate is `sourceMaxDistance: 2`
  (the source must be ≤ 2 from the Xả Thân Vệ Chủ holder; Đại doanh hitting Tiên phong = 3 does not). Contract in `tests/on_hurt_p1.test.ts`
  (one check each for physical / Mưu / basic / DoT + none at distance 3).
  **The gate widens with skill range (fixed that evening; report: "Điển Vi's skill range became 3 but he cannot counter the enemy's Đại doanh")**:
  the N in "enemies within distance N" is the **skill's effective range**, so the limit = `sourceMaxDistance +`
  (`skillRangeOf(caster, skill.range) − skill.range`). `skill_range_buff` (Hợp tung liên hoành (`hezong_lianheng`) "all our army skill range +1")
  and the secondary troop trait "Kỵ xạ" (Cung kỵ binh +1) widen it equally; see `onHurtSourceMaxDistance` in `action.ts`.
  Example: Xả Thân Vệ Chủ range 2 / `sourceMaxDistance` 2, with +1 it counters an enemy Đại doanh at distance 3. Contract in the same file
  (4 cases: data / no trigger at distance 3 without the bonus / triggers and hits back with +1 / Kỵ xạ the same).
- **"Only reduces Công damage" (`attackOnly`, 2026-10-17)**: Xạ Kích's (`yuanmen_sheji`) first-hit debuff (package code 532, "Công damage reduced")
  is `markCausedReduce.attackOnly: true` → `damage_boost { direction:'caused', attackOnly:true }` on the target.
  It affects **attacks** only (basic / physical active / pursuit, `isAttackHitForProc`), not Mưu damage, DoT, splits or counters.
  `troopBase` is not multiplied (the 10% floor applies to the stat and main parts only); reports say "Công damage greatly reduced".
  Contract in `tests/attack_only_modifier.test.ts` (3 cases: physical reduced / Mưu with the same seed unaffected / control without attackOnly reduces Mưu too).
- **Tests**: `tests/cover_targeting.test.ts` (4 cases: Bảo Vệ Chủ covers only its own Đại doanh / never beyond `protectId` / Dũng Mãnh covers only its own side /
  Xả Thân Vệ Chủ bears physical but not Mưu skills).
  Old code **failed 3/3**, new code passes 3/3. Over 200 battles same-side basic attacks only come from Nóng giận, and Xả Thân Vệ Chủ triggers 68.7% (= 60% × morale 1.12).
- **Reproduction / acceptance**: `scripts/_diag_1017.mts` (event-level report for seed 594723), `scripts/_verify_cover_1017.mts` (200-battle statistics);
  report `docs/诊断-2026-10-17/README.md`.

### Turn order / preparing-skill timing / damage details in reports (2026-10-17, after 7 user reports)

- **Equal Tốc and position no longer favours red**: `buildTurnOrderTieBreaks(units, seed)` in `combat.ts` uses an **independent Rng stream**
  (`new Rng((seed ^ 0x9e3779b9) >>> 0)`, does not consume the main rng → battle randomness unchanged) to give each unit a fixed key.
  `buildTurnOrder(units, tieBreaks?)` / `buildPriorityOrder(..., tieBreaks?)` use it after "Tốc→position".
  `runBattle` computes it once per battle and passes it to both the preparation order and each round's reorder.
- **Sorting reads only unexpired speed statuses**: `effectiveStat(unit, kind, { ignoreExpired: true })` skips buffs with `remaining <= 0`.
  Group-2 statuses that reach 0 at the start of an action are only removed at the next one, after sorting, so the old speed must not affect the order.
  ⚠️ Only **sorting** uses this switch; stats / damage still read the current state (`effectiveStat` without opts).
- **Trường cung binh · Tiên phát: acts first in the first 2 rounds unconditionally** (user correction 2026-10-19): `SecondaryTroopDef.priorityRounds: 2`,
  same for attacker and defender (no more `priorityOnlyDefender` / `defenderSide`); Bạch y tử sĩ (Kỳ tập) likewise.
- **Basic-attack pool under Nóng giận (report 2026-10-19)**: `selectAttackTarget` uses `rampageAwarePool` (everyone except self).
  `target.attackDistanceBetween` uses `sameSideDistance` for **same-side** targets (Đại doanh→Trung quân 1 / Đại doanh→Tiên phong 2)
  and `distanceBetween` only across sides; target selection (`attackTargetsInRange`) and `attack_hit.distance` share this.
  The old code passed only enemies and always used the opposing matrix, so with only allies in range the whole basic attack was wasted
  (e.g. Tào Chương in Đại doanh, range 2, enemy has only Đại doanh left → distance 3 is out of range, but allied Tiên phong / Trung quân could be hit).
  Regression `tests/rampage_targeting.test.ts` (2).
- **Order of Tửu Trì (`jiuchi_roulin`) segment 2 (report 2026-10-19)**: segment 2 ("in round 3 our damage dealt is greatly reduced") carries
  `RoundStartRepeat.afterDelayedOutputs: true`; `combat.ts` calls `triggerPostDelayedRoundStartCommands` after `triggerDelayedOutputs`.
  If applied in the pre-round phase, Hồi Quang's (`diling_huiguang`) Hoảng loạn (settled on application)
  freezes the −99.99% into `stored` and every tick of the battle is only 10%, which looks like a global reduction. Applied later it still covers all round-3 actions.
  Regression `tests/jiuchi_roulin.test.ts` (panic snapshot without Tửu Trì / close to the control without it / segment 2 still works).
- **`battle_start.turnOrder` = the actual round-1 order**: at `round === 1` `runBattle` overwrites `battleStartEv.turnOrder`
  with `roundStartEv.turnOrder` (includes the priority group / preparation speed changes); other rounds use their own `round_start.turnOrder`.
- **Releasing a preparing skill (`executePreparedSkill`)**: runs `triggerBeforeActiveCommands` once first (Quyết Thắng (`yunchou_juesheng`) / Bày Mưu Nghĩ Kế (`moumou_weiwo`) count it as a cast),
  but **not** `triggerActiveAttemptHooks` / `attemptEvery`: a release is not a new trigger roll, so Khiến không còn trống không (`lingwu_kongxuan`) / Binh Giả Ngụy Đạo (`bingzhe_guidao`) must not gain a layer.
  Contract in `tests/active_prepare_not_skip_instant.test.ts`.
- **Two separate bugs in the damage details (`web/battleSummary.ts` + `web/styles.css`)**: ① details now match the skill cell's `data-skill-id` **exactly**
  (the old code aligned by "last N skill cells", so Tư Mã Ý, where only cell 1 is a proxy attack, got an empty list → popup with only a title);
  ② `.st-team` **must not** set `z-index`: its own stacking context traps the inline popup (z-index:20 on `.sk-d`) inside the team,
  and the other team covers anything that overflows. Regression `tests/turn_order.test.ts` (speed tie-break / ignoreExpired / Trường cung binh's Tiên phát, 2).

### Four mechanism fixes: damage output / immunity / stacking / reduction (2026-10-20, after four reports at once)

The user reported four items in one message (m00001, translated): ① Mã Đại's 【Thừa Lệnh Bảo Vệ Thục】 (`fengling_hushu`): "layers increase but there is no actual boost / reduction, and the next basic attack does not consume all layers
but only consumes at five. The next basic attack should get the boost of all layers, the next damage taken should get the reduction of all layers, and the two should be counted separately";
② "Immunity to Khiếp chiến is broken: Tật Chiến (`jizhan`) grants it on cast but Đồng lòng's (`zhanbi_duanjin`) Khiếp chiến still applies; immunity removes control effects on oneself and
must outrank control from commands", likewise Động Sát from Lăng Thống's 【Quốc Sĩ Vô Song】 (`guoshi_wushuang`); ③ 【Không Gian Trống】 (`chengjian_jixi`): "conflicts with boosts such as Thủy Kế (`shiji`), and once it conflicts it cannot stack or deal damage for the rest of the battle.
Fix: it does conflict with command boosts but that must not affect stacking; it still stacks when conditions are met, and at three layers deals damage and clears. As a command skill
it should not conflict with passive or active boosts, so Quan Ngân Bình can carry Thế Đánh (`jishi`) + Không Gian Trống together, no conflict, and Không Gian Trống deals its damage";
④ 【Dũng Mãnh】 (`yifudangguan`): "scales with Thủ; take the growth rate from the package and implement it; currently fixed at 50%".

- **Thừa Lệnh Bảo Vệ Thục = two counters in `pending_stacks` (`src/engine/types.ts` + `src/engine/action.ts`)**: the single `stacks` becomes
  `{ boostStacks, reduceStacks, maxStacks, perLayerBoost, perLayerReduce }`. `addPendingStack` adds 1 to each,
  capped separately. `consumePendingBoostStacks` (before the next **basic attack** settles, clears boost layers only) / `consumePendingReduceStacks`
  (after `applyDamage` really deducts troops, clears reduction layers only) go through `consumePendingStacksBy(unit, kind)`; `prunePendingStacks` removes the status only when **both are 0**.
  Reading: `pendingStacksBoostOf` applies only to `damageSource:'basic'` and not to splits; `pendingStacksReduceOf` applies to all damage.
  ⚠️ The old version had one `stacks` counter that both triggers cleared → one hit taken also swallowed the boost layers.
  Package values: boost detail **21086501** (effect 321, attri_type 1) 19 + 0.4×40 = **35%**, growth **0.2/point**;
  reduction **21086502/03** (522/524, attri_type 2) 10 + 0.4×25 = **20%**, growth **0.125/point**; `add_count_max 4` = 5 stacks (as before).
  **"Removed only when both are 0" is just garbage collection, not coupling** (confirmed by the user 2026-10-20).
  Typical: 3 layers → the next basic attack uses 3 boost layers, reduction stays at 3 → a teammate casts once more = **1 boost / 4 reduction**.
  Reverse: 3 layers → a hit clears the reduction → a teammate casts once more = **4 boost / 1 reduction**. Each side reads and clears only its own.
  After full removal, new layers are frozen again from the effective Công / Thủ **at that time**.
  Attribution: `collectDamageModifiers` adds "Thừa Lệnh Bảo Vệ Thục boost = per layer × boost layers" (caused) to basic attacks and
  "Thừa Lệnh Bảo Vệ Thục reduction = per layer × reduction layers" (reduce) to all damage, so players see how many layers applied.
  Regression `tests/fengling_hushu.test.ts` (10 cases, including both sequences and attribution).
- **Control immunity must also clear control already in effect (`purgeControlsCoveredByImmunity`, `src/engine/action.ts`)**: `inflictStatusCore` calls it right after
  `const type = create.type;`. Applying an **immunity** status (`insight` / `cowardice_immune` / `control_immune`)
  immediately removes covered controls from the holder (insight → `CONTROL_STATUS_TYPES` + `taunt`; cowardice_immune → `cowardice`;
  `control_immune` → `create.types`), emitting `status_expired` for each. Reason: standby debuffs of type-1 commands (Đồng lòng / Bất Cập (`cuoshou_buji`) / Bạch Y (`baiyi_dujiang`)) are applied by
  `triggerPreparedEffectOnAct` (start of the target's action) in `ctx.lockedCommands` order; with Đồng lòng first, Khiếp chiến lands
  before the insight → the old code only blocked control applied later and never lifted what had landed.
  ⚠️ Only control is cleared, not DoT / boosts / reductions. Regression `tests/immunity_priority.test.ts` (8 cases, including "does not clear Hỗn loạn", the Đồng lòng-locked-first sequence
  and "still basic-attacks after clearing").
- **The Khiếp chiến gate must be evaluated at the moment of the basic attack** (added 2026-10-20: the report showed Trương Tú's Khiếp chiến lifted, yet two later basic attacks still said
  "cannot basic attack: Khiếp chiến"): `actUnit` took a boolean snapshot at the **start of the action**
  (`const canNormalAttack = ...`) that the later basic-attack step reused → control lifted mid-action by Tật Chiến still blocked it.
  Now the closure `canNormalAttackNow()` is evaluated **live** at both `normalAttack(...)` and `consumeStacksForExtraAttack(...)`;
  `pendingNextAct` (Trương Chiêu "enters Khiếp chiến on the next action") and `no_attack` from treasure affix Cấn Chi are unchanged.
  Regression `tests/immunity_priority.test.ts` (both combo hits land after clearing / still 0 hits + 1 block when not cleared);
  counter-proof: restoring the snapshot turns it red at once (0 ≠ 2 hits).
- **Không Gian Trống = layer count decoupled from the boost status (`ctx.mainActiveCastCounters`)**: `triggerCastKindHooks` used the boost status's `stacks`
  as the counter, but Không Gian Trống is a **command** whose 15% Công boost lost "higher value" conflicts to same-scope command boosts (Thủy Kế 20%) and was rejected →
  the counter always read 0 → no stacking and no damage all battle. Now `ctx.mainActiveCastCounters` (key `${unitId}:${skillId}`, like Phấn Tật Tiên Đăng (`fenji_xiandeng`))
  adds 1 per cast of an active main skill; the boost is applied on a best-effort basis (may lose a conflict); at `casts >= maxStacks` it runs `triggerOutput`, clears this skill's boost
  and resets. The new `CombatContext` field is initialised in `src/engine/combat.ts`.
  **`asAttack` (`PhysicalDamageOutput.asAttack` + `DamageHitContext.attack`)**: the official text says "launches 1 **attack** on the enemy group
  (damage rate 240%)", but the whitelist `isAttackHitForProc` accepts only basic / physical active / pursuit, not command physical damage →
  the full-stack hit missed its own 45% `attackOnly` boost. The segment is now marked `asAttack: true` and `isAttackHitForProc` returns true early.
  Regression `tests/chengjian_jixi.test.ts` (4 cases, including "rejected boost still stacks and fires at 3" and "coexists with Thế Đánh").
- **Dũng Mãnh scales with Thủ (`src/data/skills.ts`)**: its `damage_reduce` always had `defenseScaled` but no `growthRate` → always the base 0.5.
  Package detail **21067401** (skill 200674 → main_detail 20067401 → sub-skill 21067401): effect 522, `constant_param 20`,
  `intel_param 75`, `attri_type 2`, `init_effect_ratio 50`, `available_round 2` ⇒ base **50% (at Thủ 80)**,
  growth **0.375/point** (Thủ 200 → 95%, 25% at level 1, first 2 rounds, Tiên phong only). Adding `growthRate: 0.375` hooks into the existing
  `defenseScaled` scaling (`roundRate(scaledValue(50, 0.375, effective defense))`). Regression `tests/yifudangguan.test.ts` (4 cases).
- **Package conversion rules (reusable, verified)**: max-level value = `constant_param + 0.4 × intel_param`; growth rate = `intel_param ÷ 200`;
  `attri_type` 0=Mưu / 1=Công / 2=Thủ. Checks: Kim Quỹ (`jinkui_yaolue`) intel 26 + const 10 → 20.4% / 0.13 (matches the engine),
  Vạn Tiễn Phát (`wanjian_qifa`) intel 35 + const 36 → 50% / 0.175, Khi Địch Quyết Định (`dangdi_zhijue`) intel 5 + const 6 → 8% / 0.025.
  ⚠️ Expected values must use **effective stats** (panel + formation / troop bonuses): `computeTroopBonuses` (`src/engine/troopBonus.ts`) writes
  `UnitState.formationBonus` in preparation; same faction + same troop type gives Thủ +20% (80 → 96 here).
- **End-to-end acceptance (real battles, 40 seeds per scenario)**: `npx tsx scripts/_verify_1029_fixes.mts` (FAIL/PASS assertions at the end, non-zero exit).
  Measured: ① 450 stacks / 320 consumed by basic attacks (all while reduction layers were still > 0, proving separate clearing), 158 consumed by hits,
  same teams total output **662488 vs 536798 (+23.4%)**; ② Lăng Thống's basic attacks blocked by Khiếp chiến **66 vs 134 for a blank general**, applied 42 times,
  cleared on the spot 24 times; ③ Không Gian Trống's boost peaks at **45%**, 240 three-layer hits totalling **685564**, total output
  **2022733 vs 1257006 with Thế Đánh only (+60.9%)**; ④ effective Thủ 96/180/240 → **56% / 87% / 110%**, matching the formula line by line.
  Report and scripts: `docs/诊断-2026-10-20/README.md`.

### Second wave of reports (same day): Thủy Kế's window / recast counts as a cast / full-stack damage must be visible (2026-10-20)

User (m01038, translated): "1. Thủy Kế (`shiji`) is for the first four rounds but is still applied in round 7; 2. when Quan Ngân Bình recasts through Lưu Thiện, the 【Kim Cưu】 treasure's
cast-stacking boost does not trigger: the report describes two casts but only one boost; 3. Không Gian Trống (`chengjian_jixi`) has damage in the statistics, but nowhere in the detailed report
is there an attack after 3 casts; note that recasting also counts as 【casting a skill】".

- **A type-2 command's window must be in `actRounds`, not only `onActSegments`**: `shiji` (`src/data/skills.ts`) had
  `startRound:1 / endRound:4` only in `onActSegments`. The effect was limited to 4 rounds, but the **main segment** is judged every round →
  `unit_act_start` + `skill_trigger` + `skill_cast` kept firing, so reports showed a cast in round 7. Added
  `actRounds: [1,2,3,4]` (in `triggerRoundCommandOnAct`, `currentRound ∉ actRounds` skips it entirely; the field already existed) +
  `onHurt.endRound: 4` (also limits the insight). **Every type-2 command with "first N rounds" needs both windows**.
  Regression `tests/shiji_window.test.ts` (3: boosts / reductions within the window, no events in rounds 5–8, no insight when hit in round 5).
- **A recast is a real cast and must run the full hook chain**: `triggerAllyRecastCommands` (Tứ Kiếm Trường Khu (`cijian_changqu`) / Chính Thủy Chi Biến (`zhengshi_zhibian`)) called
  `executeSkillWithTargets(...)` and stopped → 【Kim Cưu·Cửu Hữu】, Không Gian Trống's count, Thừa Lệnh Bảo Vệ Thục's (`fengling_hushu`) layers, Quy Tâm and Tam Quân (`sanjun_duoshuai`) all counted only 1.
  The single source of truth is now `runPostActiveCastHooks(ctx, unit, skill, { allowRecast })` (shared by `triggerActiveSkill` /
  `executePreparedSkill` / recast). Recasts pass `allowRecast: false` so a recast cannot trigger another
  (Chính Thủy Chi Biến `everyCast`); pursuits likewise have `triggerPursuitCastHooks(..., allowRecast)`.
  ⚠️ Hook any new "after casting an active" effect into `runPostActiveCastHooks` once; do not copy it into the cast entries.
  Regression `tests/recast_cast_hooks.test.ts` (5: two casts in one action → Cửu Hữu 2 layers / Không Gian Trống 2 layers / `skill_cast` = 2, no recursion).
- **Full-stack damage must emit `skill_cast`**: the full-stack branch of `triggerCastKindHooks` only ran `executeSkillOutputs(...)`, so the detailed report showed
  damage lines with no origin (while statistics had numbers). It now pushes `{ type:'skill_cast', unitId, skillId, skillName }` first:
  `skill_cast` is the only source of the "cast" line and the cast count (`web/battleView.ts` / `src/engine/report.ts` / `src/engine/stats.ts`).
- **Acceptance** `npx tsx scripts/_verify_1020b_fixes.mts` (40 seeds × 8 rounds): ① Thủy Kế cast 554 times inside the window / **0** outside;
  ② two 【Chiến Trận】 (`jinguo_zhanzhen`) casts in one round 126 times, Kim Cưu's Cửu Hữu up to **10 layers** (count the **entries** in `damage.modifiers.caused` with
  `skillId === 'treasure:1123:3'`, 0.06 each; the other slot `treasure:1123:2` is 5% defense ignore and must be excluded);
  ③ Không Gian Trống 157 `skill_cast` lines, 117 paired with damage, 1,043,335 damage in total.

### Control spread (`control_spread`, Loan Phụng Hòa Minh) (2026-10-18, after the Tiểu Kiều report)

User (m00246, translated): "the status Tiểu Kiều gives teammates does not work properly; control should hit one more target". In the screenshot, round 7: 【Tiểu Kiều & Đại Kiều】 (h424)
casts 【Song Diễm】 (`shuangyan`) → targets Giả Hủ, Tuân Úc → next line says Tiểu Kiều & Đại Kiều's **control_spread** status was removed: no "+1 target" visible,
and a raw status key leaked.

- **Mechanism**: `鸾凤和鸣` (h687 Tiểu Kiều · type-2 command `phase:'round'` + `roundTrigger:'on_act'` + `targetMode:'all'` / `targetSide:'ally'`)
  gives all allies `control_spread { duration: 999 }` whenever she acts (**consumable**: not in `NEXT_ACT_TICK_TYPES`, no round decrement).
  **The next time the holder actually inflicts a control** (`CONTROL_STATUS_TYPES`), it also applies to 1 more enemy.
- **Three settled rules**: ① the extra target prefers enemies **that do not already have that control** (`fresh` filter in
  `pickExtraControlTarget(..., preferType)`), falling back to any candidate only if all have it; ② the extra application **must emit a `status_changed`** line
  (who was additionally hit by which skill's spread, and whether the control is new or refreshed); ③ **the mark is consumed only if the extra target really gains the control**
  (no extra target / refresh only → kept for the next control).
- **A same-source control refresh must emit an event** (same-source branch of `inflictStatus`): it only refreshes `remaining`, and the
  old code was silent, which is why it felt as if the status was used up with nothing happening. It now emits
  `status_inflicted` with a "(refreshed)" suffix, like stats (`tests/__snapshots__/golden.json`
  gained 5 such lines, T6 +1 / T7 +4; **results / rounds / troops unchanged**).
- **Report text**: `status_expired` for `control_spread` says the spread was used up (this control hit 1 extra target)
  instead of the raw key; both `statusName` tables (`src/engine/report.ts` / `web/battleView.ts`) have `control_spread: '控制扩散'`.
- **Code**: `pickExtraControlTarget` in `src/engine/action.ts` (exported for tests) / `consumeControlSpread` /
  the `inflict_status` branch (extra hit and consumption) / the same-source refresh branch of `inflictStatus`.
- **Regression**: `tests/control_spread.test.ts` (7 contracts: +1 works and is consumed / prefers uncontrolled / not consumed without an extra target /
  refresh only and not consumed when all are controlled / non-control segments do not trigger / data) + `tests/control_spread_ui.test.ts` (2 jsdom cases:
  rounds 2 and 3 show the extra-hit, used-up and refreshed lines, and no raw `control_spread`).
  End-to-end `scripts/_diag_control_spread.mts` (run plain for statistics, `dump 1` for report lines): 19 marked Song Diễm casts over 6 real seeds, 0 misses.

### Skill-slot scope (2026-10-06, after the Pháp Chính / Điền Phong reports)

User (translated): "Pháp Chính's skill should only affect the target's active main skill but now affects all its skills. Same for Điền Phong, which only picks two / three random skill slots… check the package data".

**Defect and root cause**: `trigger_boost` lacked a skill-slot filter → Nam Tri Âm (`nanzhi_ruyin`) boosted **every active + pursuit skill** of the target; `allySlotBoost` (Thẳng Lời Can Gián (`jinyan_zhijian`)) drew 2/3 **units** → all their actives benefited; `jump_prep` ignored main skill vs equipped → the "skip preparation" of Nam Tri Âm / Cầu Chiến (`shengbing_qiuzhan`) also applied to equipped preparing actives.

**Package / official evidence**: `scripts/skill_extra.json` (200828 Nam Tri Âm) `effect = "发动率提高;减少主战法准备回合"`, `targetType="友军单体"`, description: trigger rate of the active **main skill** +120%, if **that main skill** needs preparation…, in rounds 3, 5, 7 the target becomes all allies; (200966 Thẳng Lời Can Gián) `targetType="友军群体"`, description: randomly makes **2 active skills** of the ally group…; `docs/逆向对拍/tb_cfg_skill_effect_map.json` 200828=`131;153;581` (581 = fewer preparation rounds for the innate skill), 200966=`77;131;152;322` (322 = active skill damage up); `docs/逆向对拍/目标与触发层对拍清单.json`: Nam Tri Âm in the package = single ally, Thẳng Lời Can Gián = ally group.

**New reusable engine features**:
- `trigger_boost.skillIds?: string[]`: boosts only the **named skill slots** (`boostedBaseRate` filters by `skill.id`; same rule as the existing `damage_boost.skillIds`).
- `jump_prep.mainSkillOnly?: boolean`: only the holder's **main skill** skips preparation (`triggerActiveSkill` compares `general.mainSkillId`); default is still every preparing active.
- Type-2 command `retargetOnAct?: true`: **reselect targets on each trigger** (default: lock the first selection, which Đồng lòng (`zhanbi_duanjin`) / Bất Cập (`cuoshou_buji`) style standby checks need).
- Type-2 command `targetModeByRound?: { rounds: number[]; mode: TargetMode }`: switch target mode by round (with `retargetOnAct`).
- Type-2 command `excludeSelfTarget?: true`: **exclude self from the ally pool** (in the game's wording 我军 "our army" includes self, 友军 "allies" does not); only for `targetSide:'ally'`.
- `allySlotBoost`: draws **skill slots** (each ally's `activeSkillIds` expanded into a pool, 2/3 drawn); slots on one unit merge into one `skillIds` status (so same-source refresh does not overwrite). `ctx.allySlotBoostWatch` is now `{ skillId, casterId, slots: [{unitId, skillId}] }`, judged per (unit, skill).
- Report text: `status_inflicted` details of `trigger_boost` / `damage_boost` with `expireAfterOwnAct` say "until the end of its current action" instead of "until the end of the battle" (duration 999 is a placeholder; shared by Thẳng Lời Can Gián / Thậm Hãm Bất Cụ (`shenxian_bujv`) / Trị Loạn Phù Nguy (治乱扶危)).

**Data changes**: Nam Tri Âm = `targetMode:'random_single'` + `targetModeByRound:{rounds:[3,5,7],mode:'all'}` + `retargetOnAct` + `excludeSelfTarget` + `mainSkillOnly:true` on both segments (trigger-rate segment also `skillTypes:['active']`); Thẳng Lời Can Gián's comment changed to slot wording (fields unchanged); Cầu Chiến's `jump_prep` gains `mainSkillOnly:true` (official text also says "**main skill** that needs preparation").

**Verification**: `tests/skill_slot_scope.test.ts` (5 contracts: skillIds filter / mainSkillOnly rate / jump_prep main skill / Thẳng Lời Can Gián draws exactly 2 slots / Nam Tri Âm single→all by round without self); `npx vitest run` 96 files 891 cases green, **golden unchanged** (T1–T9 have neither general); `npx tsc --noEmit` only showed 3 pre-existing errors (`tests/hot_preset_panel.test.ts:95-96`, `tests/rogue/save.test.ts:26`), unrelated.

**Leftover**: the `engine_target` entries for these two in `docs/逆向对拍/目标与触发层对拍清单.json` are outdated (still engine all / random_single); that file is a comparison snapshot and is not regenerated here.

### Entry rules (emphasised by the user)

1. **Only implement what existing engine mechanisms can do**; skip anything needing a new mechanism (it counts as pending, not missed).
2. **No more per-skill tests** (user 2026-10-09: the `main_skills_*` / `universal_*` batch tests were redundant and were deleted). Changing a mechanism needs a **mechanism contract test** (deterministic assertions on `inflictStatus` / `actUnit` etc. in `tests/<mechanism>.test.ts`); changing values / slots only needs the golden run. See "Testing policy".
3. **Never enter a skill whose mechanisms are not fully implemented**; no partial implementations (Vương Dị's Vây khốn, Hoàng Trung's Khiêu khích and Văn Ương's morale branch were withdrawn for this reason).
4. The first version covers five-star only; keep the query script `scripts/_list_types.mjs`.
5. A unified type correction follows once half are in (not yet triggered).

### Missing engine mechanisms (skip / do not enter skills that need them)

**Inventory**: `docs/待补充机制清点.md` (88 skipped of 199 universal skills, grouped by missing mechanism with keys and a suggested order). Linked to the DB column `skills.mechanism_key` (filled by `scripts/seed_universal_skills.mjs`): once a mechanism exists, `SELECT * FROM skills WHERE status='skipped' AND FIND_IN_SET('<key>', mechanism_key)` lists its skills.

The morale factor on trigger rates is implemented (v0.7, `moraleRate`/`moraleTriggerRate`, morale 120→1.12); **morale comparison** (target vs self) and **morale reduction** (Cập Phong (`jifeng_ershi`), target −10) are still missing. Động Sát / Vây khốn / Yêu thuật / Thiêu đốt / Hoảng loạn DoTs / Chia quân / Khiêu khích / first strike (priorityRounds, commands only) have statuses and tests. Still missing: basic-attack ban / Phản kích / Hộ vệ / on-hit triggers / stat absorption / active trigger-rate boost / range +1 / troop ratio / special target selection / mixed target pool / sustained recovery / from-round-N hooks / increasing recovery count / next-attack modifiers / multi-segment pursuit / siege stat / removing enemy buffs / troop-type limits / female-general combinations / skipping preparation… (full list in `docs/待补充机制清点.md`).

### Mechanisms verified as usable in this session

- Pursuits can carry `strategy_damage` (Mưu-scaled; Vương Dị's Tử Thù (`shichou`) could have used it but was withdrawn for lack of Vây khốn).
- Type-2 command `actLayer` (Phấn Tật Tiên Đăng (`fenji_xiandeng`)): **check the threshold right after each layer**. When layers × perLayer reaches the cap (40% = 5 layers), attack immediately (with the current layers' boost) → clear layers (counter to 0 + remove the boost) → target loses Tốc (accumulates within the skill) → **continue** the remaining speed comparisons (leftover layers carry to the next round). Corrected after user confirmation: checking only at the end let it exceed 5 layers (e.g. 6 = 48%) and fire less often.
- **damage_boost conflict semantics (confirmed twice in v0.14; ⚠️ since 2027-01-01 replaced by "first applied wins", so "take the higher" below is obsolete)**: same type and direction from different skills **conflict and the higher value replaces** (Ban Thưởng (`dashang_sanjun`) 30% vs Phấn Tật Tiên Đăng 8% → Ban Thưởng applies and Phấn Tật Tiên Đăng's boost is suppressed; Phấn Tật Tiên Đăng 40% > 30% → replaces it). **Phấn Tật Tiên Đăng's layer count and its 5-layer hit are independent of that conflict** (skill-level counter actLayerCounters; a rejected inflictStatus does not affect it), so with Ban Thưởng present it still stacks and still fires at 5. Repeats of one skill still accumulate as sameSource; those with a stacks cap (Xung Trận's (`yinlong_chongzhen`) markTakenBoost) count separately and cap themselves. **damage_reduce followed the same rule** (Tị Phong (`biqi_fengmang`) vs Cộng Ẩm (`gongyin_bishi`), locked by conflict.test.ts). Note: it was once wrongly changed to "stack and coexist" and rolled back after the user clarified.
- **Modifier summary lines on the web (completed in v0.14)**: `appendDamageModifierLine` in `battleView.ts` shows a total increase for net >0 and a total decrease for net <0 (negative nets were not shown before). **The dot_tick branch was added** (DoT / curse / ignite ticks had no line; owner = casterId, modifiers frozen at application). In the engine every damage event carries modifiers except Bạch Y's (`baiyi_dujiang`) delayedOutput (precomputed, no modifiers, which is correct).
- **Tránh công kích (`avoid_charge`, Quân mệt (`pibing_juyi`)) is part of the reduction pool, not a separate multiplier (settled after the 2026-10-17 report)**: the per-layer reduction from `avoidChargeRateOf(target, hit)` (Công `perStackRate` / Mưu `perStackRateStrategy`) **enters `sumReduce`** (`buffMult` single sum `max(10%, 1+Σboost−Σreduction)`; `troopBase` is not multiplied), and `collectDamageModifiers` attributes it as `{ skillName:'避锐', direction:'reduce' }` + `DamageModifiers.avoidUnitId` (= holder id). When `applyDamage` sees `avoidUnitId === target` it **only consumes 1 layer and does not multiply again**. Paths without the marker (frozen DoT ticks / damage sharing / delayed settlement / direct `applyDamage`) keep the old separate multiplication; those call sites pass `{ excludeAvoidCharge: true }` / `{ includeAvoid: false }` to `sumReduce` / `collectDamageModifiers` (layers are consumed per hit and must not be baked into frozen values, or N layers would work for free N times). Likewise **Phản kích (`settleCounterOnHurt`, within `ctx.resolvingHurtHooks`) does not consume it** and uses the excluded path. Evidence: `scripts/_evidence_avoid_pool.mts` (events with only this reduction must satisfy `damage = troopBase + (base+main)`; the old multiplier also removed `troopBase × rate`); contract in `tests/pibing_juyi.test.ts`.
- Passive `round_start`: triggers in each round's action phase; each Liên kích applied covers the whole round (settled per round, gone at round end).
- Type-1 command `roundRepeat` can do "apply a buff by chance each round" (Tật Phong (`qiji_rufeng`): rounds 1–3, 70% each for Liên kích, `startRound:1, endRound:3`, `duration:1`; Tốc +41 via `initialOutput` duration 3).
- `targetSide:'ally'` actives / commands: the target pool is allies.

### Data to do

- **Tào Tháo (Hán) growth_speed=1.0** (the build script's only warning; needs the real value).
- Work through the remaining 70 skills: implement what is possible, skip what lacks mechanisms.

### Next candidates (pre-screened; possible with current mechanisms)

- **Minh Tuệ (`minghui_tongtou`)** (Vương Nguyên Cơ h706 · active · single ally): remove_debuffs + heal 168% Mưu-scaled. Insight is missing → only debuff removal + recovery.
- **Danh Sĩ Tại Dã (`mingshi_zaiye`)** (exclusive to the four-star Hán Tư Mã Huy, type-1 command · all allies): strategy_buff 35 per round + roundRepeat 22% reduction, Mưu-scaled. The five-star Quần Tư Mã Huy is `h811`; its main skill Huy Ngôn Long Phụng (`huiyan_longfeng`) is not implemented yet.
- **Phù Mộng (`muyi_fumeng`)** (Hà Thái Hậu h37 · type-1 command): evade the first hit (existing `grant_evasion`) + first 4 rounds 60% chance of 40% reduction (roundRepeat, like Hán Vận (`hanyun_kuangye`)).
- **Loan Phụng Hòa Minh (`luanfeng_heming`)** (Tiểu Kiều h687 · active): heal 85% Mưu-scaled + extra control (the latter is missing); ask the user before a partial implementation.

### Key files

| File | Purpose |
|------|------|
| `src/data/skills.ts` | SKILL_REGISTRY (skill definitions) |
| `scripts/build_heroes_seed.mjs` | SKILL_ID_BY_NAME (Chinese name → ID) + seed generation |
| `scripts/seed_db.mjs` | DELETE+INSERT reload of the DB |
| `scripts/_list_types.mjs` | Kept query script (parses SKILL_REGISTRY types → queries the DB) |
| `tests/golden.test.ts` + `tests/__snapshots__/golden.json` | Whole-engine behaviour snapshot (fixed teams T1–T9, byte level), the **only regression gate** for value / slot changes |
| `tests/conflict.test.ts` · `duration.test.ts` · `dot_settle.test.ts` … | Mechanism contract tests (cross-skill semantics: conflict / timing / attribution), see "Testing policy" |
| `dateyuan/hero_growth_verified.json` | Sole authority for general growth values |
| `scripts/gen_offline_report.mts` | Generates `docs/下架武将清单.md` (blockers of delisted generals / skills, missing mechanisms) |

### Usual workflow

1. Add the definition to SKILL_REGISTRY in `src/data/skills.ts`
2. Add the mapping to SKILL_ID_BY_NAME in `scripts/build_heroes_seed.mjs`
3. `node scripts/build_heroes_seed.mjs` → `node scripts/seed_db.mjs`
4. Write a contract test (`tests/<mechanism>.test.ts`) **only for mechanism changes**; for **value / slot changes** just run golden
5. `npx tsc --noEmit` + `npx vitest run` (golden must be byte-identical)

### Testing policy (since 2026-10-09, user)

- **Deleted, first cut**: `tests/main_skills_b*.test.ts`(102) / `tests/universal_*.test.ts`(33) / `tests/heroes_panel_*.test.ts`(3) = **138 files / 39,220 lines / 1,348 cases**. Reasons: 39 lines of boilerplate per assertion, the same `hero()/dummy()/enemyTeam()/run()/casts()` copied into every file, assertions through the Chinese `skillName`, and `expect(SKILL_REGISTRY['x'].type).toBe('pursuit')` merely asserting a data file against itself. **`tests/main_skills_b101.test.ts` was uncommitted and cannot be recovered**; the other 137 can: `git checkout -- tests/main_skills_*.test.ts tests/universal_*.test.ts tests/heroes_panel_*.test.ts`.
- **Deleted, second cut**: analytic / search stack 15 + advisor 17 + UI details 10 = **42 files / 13,432 lines** (`sim_expectation` / `sim_mate` / `round_model` / `optimizer` / `damage_model` / `battle_sim` / `template_search` / `winrate_search` / `pool_matchup` / `team_config_search` / `damage_lab_smoke` / `training_dummy` / `team_roles` / `defense_systems` / `opponent_pool` + `advisor_*` + `web/{smoke,disclaimer,announcement,backButton,settings,skillKillerPopup,damageModifier,presetStore,presetPanel,winRate}.test.ts`). Recoverable with `git checkout -- <paths>`.
- **State at that time**: **83 test files / 16,283 lines / 771 cases, all green, `npm test` about 13s** (before: 263 files / 68,935 lines / 2,793 cases / 56s). Two kinds are kept: ① **contracts** (golden + `conflict`/`status`/`duration`/`formulas`/`dot_settle`/`first_aid`/`turn_order`/`distance`/`troop_counter`/`troop_line_conversion`/`split_stats`/`stats`/`contribution_share`/`diagnosis`/`mirror_units`/`mutual_exclusion`/`listing`/`report_coverage`/`pipelines`/`prepared_timing`/`percent_buff`/`morale`…); ② **repo guards** (`web/changelog.test.ts` announcement format, `web/dataIntegrity.test.ts` data integrity) + `tests/rogue/*` (16).
- **The only reason to write a new test**: pin down a **cross-skill** mechanism contract (status semantics / timing / conflict / attribution). **Do not** create files for single generals or skills, and **do not** assert the display text in `detail` (that turns wording into an interface where any edit breaks the test).

---

## Session handover (web simulation parameters)

### Simulation parameters on the web (bottom bar in `web/main.ts`)

- **Random seed**: not user-adjustable. Each "start simulation" click generates a new one (`Math.random()`); the bar shows the current / last seed read-only (`#seed-info`).
- **Max rounds**: fixed at 8 (`MAX_ROUNDS = 8`, no dropdown).
- **Troops**: no longer globally adjustable, computed and shown by formula: `troops = level×100 + 5000 + redness×200` (`troopCapacity` in `web/heroes.ts`; level 40 blank = 9000, level 50 full redness = 11000).
- **Morale**: default 120, adjustable per side (`#morale-red` / `#morale-blue`, 80–140). It affects trigger rates (`moraleRate`, 120 → 1.12) and is written to `General.morale` through `buildGeneral(..., morale)`.

### General level on the web (detail page in `web/teamEditor.ts`)

- Each general's level is adjustable **40–50** (`SlotState.level`, input in `.hd-level-row`). A change updates the four stats by growth (`statsAt`: initial + (L-1)×growth, rounded), recomputes troops, and changes the free-point budget (male 10 points per 10 levels, female 15, + redness×10; `freePointBudget(heroId, redness, level)`).
- If lowering the level exceeds the budget, points are removed in the order Công→Thủ→Mưu→Tốc (`onSetLevel` in `main.ts`).

### Engine changes (minimal)

- `src/engine/types.ts`: `General` gains **optional** `level?` / `redness?` (web passthrough only, not used in computation; absent for Node/CLI generals → golden unaffected).
- `src/data/hero-utils.ts`: new `leveledFromRecord(g, rec, level, free, troops)`; `level40FromRecord` delegates to it (behaviour unchanged).
- `web/heroes.ts` `buildGeneral(heroId, extraSkillIds, freePoints, position, redness, level, morale)`: troops computed internally (external troops parameter removed).
- "Reuse team" from a report restores `level/redness` exactly (`generalToSlot` in `main.ts`).
- Cleanup: leftover debug files `tests/_tmp_repro.test.ts` / `tests/_tmp_repro2.test.ts` deleted (console noise, MySQL dependency, the former also blocked tsc).

### Later fix in this session (Nhạc Tiến's Phấn Tật Tiên Đăng modifiers in reports, user confirmed)

- **Engine (`inflictStatus` in `action.ts`)**: damage_boost of the same type from different skills with **opposite signs does not conflict and coexists** (Vô Tâm (`wuxin_lianzhan`) −30% and Phấn Tật Tiên Đăng's (`fenji_xiandeng`) layers +32% cancel in buffMult's single sum; previously a false "boost conflict, higher value 0.08" swallowed the reduction). **Same sign still conflicted, taking the higher** (Ban Thưởng (`dashang_sanjun`) 30% vs Phấn Tật Tiên Đăng 8%, locked by conflict.test.ts at the time).
- **Web (`battleView.ts`)**: only one net line is inserted before the damage number, "this damage increased / decreased by z% in total" (z clickable; nothing when there are no modifiers or net 0). **Clicking z opens** the modifier panel: an increase column (positive boosts: taken first, then dealt) and a decrease column (target's reductions + **absolute value of negative boosts**, e.g. Vô Tâm 30%), each with general and skill. Example: Phấn Tật Tiên Đăng 32% + Chiến Dũng (`yuzhan_yuyong`) 10% = +42%; Vô Tâm 30% + Tị Phong (`biqi_fengmang`) 30% = −60%; net −18%.
- Tests: `tests/conflict.test.ts` (1 for opposite signs) + `web/damageModifier.test.ts` (9, including the 42%/60%/net 18% scenario).

---

## Session handover (damage test lab + troop counters)

### New engine mechanism: troop counters (user rule, not from research)

- **Rule**: cavalry beats infantry, infantry beats archers, archers beat cavalry. **Damage from the countered side against the countering side is reduced by 30%** (one-way penalty: attacking a countered troop type gives no bonus, same type no effect). E.g. infantry attacking cavalry −30%, cavalry attacking infantry unaffected.
- **Implementation**: `troopCounterFactor(attackerTroopType, targetTroopType)` in `src/engine/formulas.ts` (COUNTERS lookup, returns 0.7 or 1). `CalcInput.counterFactor?`; in `calcDamage`, `effMult = mult × counterFactor` is **multiplied separately** (outside the single-sum clamp, cannot be cancelled by boosts; like mult it affects base/main only, not troopBase).
- **Covers all damage paths** (8 calcDamage call sites in `action.ts`): basic dealAttack / physical_damage / strategy_damage / positional_physical_damage (Kỳ Binh (`qibing_jubei`)) / split / frozen DoT (computeDotTickDamage, `DotStoredDamage.counterFactor`, reused by dot_tick) / stored delayedOutput (computeStoredDamage). The fallback path (direct inflictStatus without caster) does not pass it.
- **Event field**: `damage` / `attack_hit` / `dot_tick` / `split_damage` gain optional `counterFactor?`, **present (0.7) only when a countered unit attacks its counter** (keeps golden differences minimal).
- Test `tests/troop_counter.test.ts` (7: 9 combinations / deterministic calcDamage / event fields for basic and skill / total damage <85%). **Golden regenerated** (damage values + new field, expected).
- Fixed an existing type gap: `createStatsView` in `web/battleSummary.ts` built a UnitState without `wounded/totalDead` (web/ is outside tsc's include; exposed by the damageLab test chain).

### Effective troop line `effectiveTroopLine` (user 2026-09-22)

- **Rule**: after a secondary troop conversion, "cavalry / infantry / archers" in skill text refers to the **secondary troop's line** (which may differ from the original):
  Man binh / Đằng giáp binh = **infantry**, Tử sĩ = archer, Tượng binh = cavalry (see `docs/兵种转换调研.md`;
  e.g. Chúc Dung, Quần cavalry → Man binh = infantry). Without conversion the original type applies.
- **Implementation**: `effectiveTroopLine(general)` in `src/engine/secondaryTroop.ts`; **all five call sites use the line** (user 2026-09-22):
  ① target filter `out.troopTypes` of skill segments (Hoành Ách (`henge`) "infantry basic-attack damage +50%" → Man binh benefits);
  ② `teamPassesTroopFilter` team gate ("only when our army is cavalry and infantry");
  ③ counters `troopCounterReduceOf` (Man binh Chúc Dung counts as infantry: beats archers, loses to cavalry; Trường thương binh's anti-cavalry / anti-archer branch also uses the target's line);
  ④ troop bonus `troopBonus.ts` + the team bonus dialog (majority troop name in `teamEditor.ts`);
  ⑤ treasure condition "3 generals share a troop type" `teamTroopsSame` (Man binh / infantry / Đằng giáp binh all count as infantry).
- Fixed case: Hoa Hùng's 【Hoành Ách】 gave only Mưu +50 to cavalry, so a Man binh Chúc Dung missed the infantry segment; she now gets the **infantry basic-attack boost**
  and no longer the cavalry Mưu segment (one line only, never both). Test `tests/troop_line_conversion.test.ts` (9).

### New web feature: damage test lab (`web/damageLab.ts`, v2 after user feedback)

- **Entry**: "damage test" in the top bar (`enterLab/exitLab` in `web/main.ts`; mountDamageLab runs on every entry; "back to teams" calls onExit). `web/lab.css` is imported by main.ts.
- **Layout (v2: three columns, one screen, no page scroll)**: left = our test team (**no red / blue**; slot cards reuse `renderSlot`, click opens details); middle = general pool (reuses `renderHeroPool`; only `.hero-grid` scrolls); right = guard panel. Spacing fixed by `grid-template-columns: 300px 1fr 330px`.
- **Guards**: four stats / troops / troop type freely adjustable (archer range 3, cavalry / infantry 2). Default values scaled from the bodyguard NPC template (Công 82 / Thủ 92 / Mưu 78 / Tốc 58 / 9000 troops / infantry; sources: 3DM bodyguard guide + ali213 mirror, marked adjustable). Each guard gets **3 random D-grade skills** (all 29 are implemented, filter `SKILL_GRADES[id]==='D'`, locked across simulations; a re-roll button refreshes).
- **Interaction (v2)**: **two buttons, 10 or 50 simulations** (user 2026-09-20: 10 still varies a lot, so the single run was removed and 50 is the primary `.btn.primary`) → a **separate analysis page** (`.lab-analysis`; back button + tabs: analysis | summary | statistics | details; battle count note, and a battle selector for report tabs). `simulate(count: SimRunCount /* 10 | 50 */)`; 50 battles take about 150–200ms including rendering, so no loading state.
  - **Analysis tab**: team statistics (battles / wins / losses / draws / win rate / average rounds) + per-general card (portrait + mean damage + SVG pie of four categories + **statistics table**: total / max / min / population standard deviation / coefficient of variation / median / mean taken / mean healed, `mathStats`) + guards' mean dealt / taken (collapsed). `computeShare` classifies by event stream (damage by creditToId??sourceId, DoT by caster).
  - **Reports**: summary `createBattleSummary(report, { myLeft: true, myLabel: '我方', enemyLabel: '侍卫', resultLabels })`, **our side left, guards right, with portraits**; details `createBattleView(report, { myLabel, enemyLabel, resultWin/resultLoss })`.
- **Shared components parameterised (defaults unchanged)**: `SummaryOpts` in `battleSummary.ts` (myLeft/myLabel/enemyLabel/resultLabels), `BattleViewOpts` in `battleView.ts` (myLabel/enemyLabel/resultWin/resultLoss). `teamEditor.ts` exports `renderHeroPool`/`openHeroPicker`; the lab wraps the handlers (wrappedHandlers) to refresh the left column and pool.
- **Drag and drop (main site + lab)**: pool cards are `draggable`; `dragstart` carries `dataTransfer text/plain = heroId` (cards have `data-hero-id`). **Drop-zone logic is built into the shared `renderSlot`** (exported): `dragover` (preventDefault + `.drag-over` highlight) + `drop` → `handlers.onPickHero(team, idx, heroId)`. Empty slot = place, filled = replace; the **pool keeps its card**. The lab's left cards = the main site's `renderSlot` (`.lab-slots`, three rows); old `.lab-slot` styles deleted.
- **Tests**: `tests/damage_lab_smoke.test.ts` (11: layout / pie + statistics / our side left / back / **drop on empty and filled slots, pool kept**) + 1 navigation case in `web/smoke.test.ts` (nav-link count 3).
- **Team bonus dialog (mobile-game look, `openTroopBonusPanel` in `teamEditor.ts`, exported)**: dark antique style (red-brown textured background, dark gold border with corner ornaments, gold title bar with a **round red ×**, blurred overlay). **Three cards side by side** (no tabs or bottom buttons): ① faction bonus (round faction badge + "active in battle" tag + portraits and stat cells: Công / Mưu / Thủ / Tốc with **inline SVG icons + green +N**); ② title bonus ("always active" tag; active → title chip + general row, inactive → hint to view combinations); ③ troop bonus (**horse-head SVG badge** + troop line + "active in battle" + general row). Faction / troop type = majority on the field; empty state "not active". Shared by red / blue and the lab's left column (`renderLabTeam`). Old `.tb-*` styles deleted; smoke assertions updated (`.bonus-modal`/`.bm-card`/`.bm-stat.on`).
- Prototype history: `prototypes/damage-lab/` (standalone HTML + esbuild IIFE) was **deleted after validation** and merged into `web/damageLab.ts`; `scripts/build_damage_lab.mjs` deleted.

---

## Session handover (general mechanisms batch · 2026-09-18, branch `feat/hero-mechanics`)

> Rules: **one general = one commit + push**; ≥3 tests each; commit only with `tsc` clean + full `npm test` green;
> generated files (`web/data/*.json`, `scripts/seed_heroes.sql`) go in with the commit; growth rate left empty for stat-scaled segments
> (keep `strategyScaled`/`attackScaled`, omit optional fields, 0 for required ones) and registered in `OFFLINE_MAIN_SKILLS`.

### 28 done (§1.2: 10 + §1.3: 1 + 7 after ambiguities were settled + final 5 of §1.2 [Phong nhã của bạn to Phục Ba Dương Sa] + final 4 of §1.3 [Viễn Mưu to Từ hậu định triều])

| General | Skill | New mechanism (engine field) | Listed |
|---|---|---|---|
| Gia Cát Khác h522 | Kế Định (`jiding_shanyue`) | — (reuses `morale_branch`, per-target morale) | no |
| Viên Thiệu h670 | Uy Chứng Hãn Sóc (`weizhen_heshuo`) | `triggerRateDecayPerCast` | no |
| Hoàng Nguyệt Anh h20 | Bất Kiệt (`jiangxin_bujie`) | `delayedOutputs` (segmented delay for type-1 commands) | no |
| Tôn Lỗ Ban h654 | Toàn Chủ Ủy Dị (`quanzhu_weiyi`) | `damage_boost.dotTypes` | no |
| Tuân Úc h794 | Tiến Cử Quyết Cơ (`juxian_jueji`) | `onAttrChange` (judged before a stat change) | no |
| Trần Đáo h793 | Trung Khắc Mãnh Liệt (`zhongke_menglie`) | `retaliate` status + `physical_damage.ignoresDefense` | **yes** |
| Tôn Sách h450 | Bá Vương (`bawang_dujiang`) | `chanceBoostPerDamage` | **yes** |
| Trương Lương h557 (§1.3) | Nhân Công Tướng (`rengong_jiangjun`) | `damage_reduce.requireSelfStatus` | **yes** |
| Viên Thiệu (Hán) h6 | Tam Công (`sishisan_gong`) | `attackerPick` / `targetPick` | **yes** |
| Tư Mã Ý (Tấn) h807 | Từ Lâm (`qixu_rulin`) | `strategyAdjacentBonus` | no |
| Tư Mã Huy h811 | Huy Ngôn Long Phụng (`huiyan_longfeng`) | `teamDamageThreshold` + `recipientDamageByHigherStat` | no |
| Tư Mã Ý (Ngụy) h472 | Phá Hoàng (`po_huang`) | `sorcery.onHurt`/`charges` (on-hit sorcery + count limit) + output `detonate_sorcery_marks` (self-referencing detonation) | no |
| Cam Ninh h34 | Đánh Chiếm (`qinlue_ruhuo`) | `PassiveSkill.priorityRounds` (passive first strike) / `trigger_boost.attackSkillsOnly` / `attackProcBoost` (chance of a boost when attacking) | **yes** |
| Đỗ Dự h705 | Tam Quân (`sanjun_duoshuai`) | `PassiveSkill.afterAct` (hook after basic / active / pursuit) + `inflict_status.sameTargetsAsLastDamage` | no |
| Mã Đại h615 | Thừa Lệnh Bảo Vệ Thục (`fengling_hushu`) | `PassiveSkill.allyActStacks` + status `pending_stacks` (next basic attack boost / next hit reduction, triggering clears all layers) | no |
| Trương Bảo h562 | Địa Công Tướng (`digong_jiangjun`) | `inflict_status.requireAnyPrevDamageTargetStatus` (condition for the whole segment) + reuses `sameTargetsAsLastDamage` | no |
| Lục Kháng h574 | Tây Lăng Ấn (`xiling_kejin`) | `physical_damage.attacker:'highest_attack_ally'` / `strategy_damage.attacker:'highest_strategy_ally'` + `healSource` (the proxy recovers at once by its own troops) | no |
| Lữ Cơ h634 | Nguy Cấp (`fufu_linwei`) | `inflict_status.targetPick` (`highest_attack_ally` / `ally_named`) + `damage_boost.attackOnly` + status `ignore_evasion` | **yes** |
| Vương Doãn h693 | Liên Hoàn Kế (`lianhuanji`) | `BaseSkill.chainSkills` (runs the output of other registered skills in order; conditions evaluated at each step) | **yes** |
| Hồ Phương h797 | Phong nhã của bạn (`lv_er_fang_ya`) | `BaseSkill.targetPool:'mixed'` (random N from both sides, excluding self) + `SkillOutput.lockedSide` (filters the **locked targets** by side, no reselection) | no |
| Tiểu Kiều h687 | Loan Phụng Hòa Minh (`luanfeng_heming`) | status `control_spread` (control +1 target, consumable) + `CommandSkill.afterFirstActiveOutput` (extra segment after the first successful active, independent of roundTrigger) | no |
| Lưu Thiện h689 | Tứ Kiếm Trường Khu (`cijian_changqu`) | `CommandSkill.allyRecast` (after an ally's first successful active each round, chance to **recast**: skips preparation, damage / recovery ×factor) + own Do dự / Khiếp chiến in preparation | no |
| Viên Thuật h790 | Tiếm Hiệu Thiên Tử (`jianhao_tianzi`) | `CommandSkill.sealTransfer` + `ctx.sealLedgers` (the seal bears a share of our damage) + round carry-over (`tickRoundStartStatuses`) + event `seal_settle` | no |
| Mã Đằng h785 | Phục Ba Dương Sa (`fuboyangsha`) | `CommandSkill.stacksConsume` + `ctx.stacksConsumeCounters` (accumulated **net modifier** of basic attacks → 1 layer per 40% → 1 extra basic attack per 4 layers) | no |
| Dương Hỗ h709 | Viễn Mưu (`qianmou_yuanji`) | `BaseSkill.casterPositions` (**position condition** for the whole skill) + `strategy_damage.requireTargetStrategyBelowSelf` | no |
| Mã Tắc h799 | Tâm Chiến Vi Thượng (`xinzhan_weishang`) | `CommandSkill.healOnDamage` + `ctx.healOnDamageTriggers` (recover by damage dealt after Công damage + target morale −5, team cap 9) | no |
| Hứa Thiệu h770 | Kìm Hãm (`juyizangfou`) | `inflict_status.targetPick` extended (`highest_*_ally` / `lowest_*_enemy`) + reuses `random_pick` (random stat) | no |
| Âm Lệ Hoa h742 | Từ hậu định triều (`cihou_dingchao`) | `CommandSkill.onActSegments` (**segments when acting**: window + chance + once) / `remove_by_source_skill_type` / `inflict_status.requireGender` + `General.gender` | no |

Counts: **116** main skills implemented (baseline 88); listed pool 67 → **75** (regenerated `docs/下架武将清单.md`:
unimplemented **45** / delisted for growth rate **41** / listed **75**; to-do tiers "needs 1" **0** / "needs several" **0** / "needs research" 45; 2 missing-mechanism classes).
Tests 91 files/1121 → **123 files/1319** (after merging main; 120/1297 on the branch). Commits: `e919d1b`(Phá Hoàng) `a5c1dfe`(Đánh Chiếm) `b0a9896`(Tam Quân)
`b6f555f`(Thừa Lệnh Bảo Vệ Thục) `2e3f495`(Địa Công Tướng) `f791b8c`(Tây Lăng Ấn) `bbba8df`(Nguy Cấp) `2ca1a61`(4 reviews settled) `5d57689`(Liên Hoàn Kế)
`83874d7`(Phong nhã của bạn) `321fdd7`(Loan Phụng Hòa Minh) `edcfa71`(Tứ Kiếm Trường Khu) `a1611a4`(Tiếm Hiệu Thiên Tử) `5c6a1c5`(batch docs) `be00c55`(Phục Ba Dương Sa);
later `537aa2b`(Viễn Mưu) `1cbf7d9`(Tâm Chiến Vi Thượng) `7a26f76`(Kìm Hãm) `0a6b18a`(Từ hậu định triều) `ac8c702`(§1.3 docs)
+ web `501d4e3`("show delisted generals" switch in the pool) `aa88231`(AGENTS.md fix); merges in the main repo `587d738` / `2fd6e39`(versionCode 19).

### All 7 ambiguities settled (user confirmed each on 2026-09-18, do not ask again)

- **Phá Hoàng (`po_huang`)**: "remaining sorcery from Phá Hoàng" = remaining charges of the conditional sorcery applied earlier by **this skill itself** (detonate those first, then apply 3 new charges); the main target follows the **first** of the two spliced descriptions, "single enemy".
- **Đánh Chiếm (`qinlue_ruhuo`)**: "making an attack" = basic attack / physical active / pursuit.
- **Tam Quân (`sanjun_duoshuai`)**: the "or" between the two sentences = **50/50 random** per trigger (reuses `random_pick`).
- **Thừa Lệnh Bảo Vệ Thục (`fengling_hushu`)**: cap 5; boost and reduction **each clear all layers** at their own moment (after the basic attack / after the first real troop loss), and the reduction also multiplies by layers.
- **Địa Công Tướng (`digong_jiangjun`)**: "ally group" = **2 targets** within range; "sorcery effect" = `sorcery` | `curse`.
- **Tây Lăng Ấn (`xiling_kejin`)**: see the research conclusion below.
- **Nguy Cấp (`fufu_linwei`)**: "Lữ Bố among the allies" matches by **general name** (both h3 and h479 SP count; does nothing if absent); "ignores evasion" covers **all damage types**.

### Review of 4 interpretations in this batch (2026-09-18, code **needs no change**)

1. **Thừa Lệnh Bảo Vệ Thục (`fengling_hushu`): "any ally" excludes the caster** — **argued (by design)**: if included, Mã Đại would clear his layers with his own basic attack and then re-add 1 each round,
   staying at 1 forever and making "**stackable 5 times**" meaningless for the boost; with two other allies contributing 2–4 layers per round, 5 is reachable.
   → To change: remove `if (holder === actor) continue;` in `triggerAllyActStacks`
2. **Địa Công Tướng (`digong_jiangjun`): ally segment uses `excludeSelf`** — **argued (by text)**: "if a target has a sorcery effect, **additionally** apply the stats to self".
   If self were already in the "ally group", segment ④ could not be "additional"; with `excludeSelf`, 2 targets is exact in a 3-general team.
   → To change: remove `excludeSelf: true` from that segment
3. **Tây Lăng Ấn (`xiling_kejin`): recovery rate = base 100%** (9000 troops = **216**) — **verified (base value, not invented)**: the official library **gives no recovery rate**
   (of 46 skills that "recover some troops", 42 state the rate; the other 4 recover by damage or give it in parentheses).
   An official guide says "**at most** about 300 per tick at 9000 troops". The **asymptote of `300×troops/(3500+troops)` is exactly 300** (9000 → 216),
   so this refers to the curve's limit; the curve is confirmed by a real Hoàng Duệ (`huangyi_liuli`) report (9500 troops at 181% → exactly 396).
   → **If your real report shows about 300 at 9000 troops**: change both `healSource.rate` from `100` to `139` (216×1.39≈300)
4. **Tây Lăng Ấn: 50% = one roll, both segments together** — **verified**: [17173 Lục Kháng guide](https://news.17173.com/z/stzb/content/08292021/111510246.shtml)
   says the trigger rate is 50%, makes the highest-Mưu and highest-Công units attack once, **and each recovers troops**:
   one rate, both fire ("1./2." in the guide is just a list).
   → If each really rolls 50%: wrap both in `chance_group(chance: 0.5)`

### Inferred interpretations for 5 generals (20–24) · to be reviewed (2026-09-19)

> All are noted in `skills.ts` comments and cheap to change under "To change" once the user confirms.

1. **Loan Phụng Hòa Minh (`luanfeng_heming`): scope of "control +1 target"**: applies to **any control segment** the holder lands (including group control);
   the extra target = a random enemy **in the caster's range and not already in this segment's pool** (`pickExtraControlTarget`); the mark is not consumed if no control lands.
   → If only for random single-target control: add an `out.targetMode === 'random_single'` gate to the inflict_status branch of `executeSkillOutputs`.
2. **Tứ Kiếm Trường Khu (`cijian_changqu`): scope of the recast's 50%**: scales only the **damage / recovery segments of the skill's own output** (`scaleDamageHealOutputs`:
   physical / strategy / positional rate, both proxy rates, DoT rate, heal, grant_first_aid; recursive through `chance_group`/`random_pick`/`morale_branch`);
   stat / control / modifier segments are not scaled, **nor are meta segments such as skill chains (Liên Hoàn Kế (`lianhuanji`))**.
   → To scale chains too: pass `ref.output` through `scaleDamageHealOutputs` in `runChainSkills`.
3. **Tứ Kiếm Trường Khu: "all allies" = the listening scope** (the skill's own output only affects self → `targetMode:'self'`);
   the recast happens after an ally's **first successful active of each round** (including released preparing skills; `triggerAllyRecastCommands`).
4. **Tiếm Hiệu Thiên Tử (Viên Thuật): 3 inferences about the seal** (see the `jianhao_tianzi` comment in `skills.ts`):
   ① "the ratio rises 10% each round" = the share Viên Thuật **bears**: 50% → 60% → …, **capped at 100%**;
   ② "all damage taken by our whole army" includes Viên Thuật, but **not the seal's own carry-over to him** (`ctx.sealResolving` prevents a loop);
   ③ "scales with Thủ" uses Viên Thuật's current **effective Thủ** (growth rate unconfirmed → base 32%).
   → If ① should instead **fall** 10% per round or to a floor: change only
   `ratio = Math.min(1, 0.5 + 0.1 * (ctx.currentRound - 2))` in `tickRoundStartStatuses`.
5. **Growth rates of 4 generals** (Phong nhã của bạn (`lv_er_fang_ya`) boost 22% / Mưu 180%, Loan Phụng Hòa Minh recovery 85%, Tứ Kiếm Trường Khu chance 40%, the seal 32%):
   no official coefficients → **base values, unscaled** + registered in `OFFLINE_MAIN_SKILLS` (all four **delisted** until `derive_growth_rate.mjs` derives them).

### Phục Ba Dương Sa (stated by the user 2026-09-19, do not ask again)

- **"Total damage increase" = the net sum of all boosts and reductions on that basic attack** (percentage points): implemented as
  `buffMult(causedMult, takenMult, reduce) − 1` ×100 (including the troop counter reduction), added to
  `ctx.stacksConsumeCounters` by `dealAttack` **after the hit**.
- **Layers**: the variable accumulates; **each time it reaches ≥ 40%, subtract 40% and give Mã Đằng 1 layer** (the remainder carries over);
  cap 20 layers (no accumulation at the cap).
- **Consumption**: after Mã Đằng's basic attack, every 4 layers buy 1 extra basic attack, repeated until fewer than 4 remain (extra attacks keep accumulating;
  cap 20 per action as a safeguard).
- The 25% basic-attack boost "scales with Công" but has no official coefficient → base 25% + registered in `OFFLINE_MAIN_SKILLS` (Mã Đằng delisted).

### A new general is missing from the UI? Check these first (2026-09-19)

1. **Delisted generals are hidden from the pool by default**: in `web/heroes.ts`,
   `export const HEROES: HeroJson[] = heroesJson.filter(isHeroListed)`;
   condition = main skill implemented **and** not in `OFFLINE_MAIN_SKILLS` (everything is in `ALL_HEROES`).
   If one is "implemented but not in the pool", check `listing.ts` first;
   generals with unconfirmed growth rates are **hidden by default**, which is not a bug.
   - **To see / use them**: the pool (and the "choose general" dialog) has a "**show delisted generals (N)**" switch
     (shared by `renderHeroPool` / `openHeroPicker`, kept across re-renders; uses `SLOTTED_HEROES` when on,
     cards get `.offline` + a badge + a tooltip with the reason).
     `HERO_RECORDS` covers every general with a main skill and `getHeroById` searches `ALL_HEROES`, so they work normally in teams and reports.
2. **The search box only matches general name / pinyin / faction / SP**, not **skill names** (those are only in the card's `title`).
3. **Check which tree is being served / packaged**: `web/data/heroes.json` is **inlined at build time** by Vite,
   so running `npm run web` (or packaging the APK) in an old tree shows no new generals.
   - Local port: run `npm run web` in the **tree that contains the commits**. Vite was once started from
     `.dsh/worktrees/075773c90805` (stuck at main `a924e55`, 0/7 hits in `heroes.json`).
   - APK: `android/` (**Capacitor**) packages the Vite output → `android/app/src/main/assets/public/`,
     result in `android/app/build/outputs/apk/release/app-release.apk`. To check whether a build contains a general:
     ```powershell
     # 1. Is the skill definition in the build (inlined SKILL_REGISTRY)?
     Select-String -Path "<build>/assets/index-*.js" -Pattern "xiling_kejin" -SimpleMatch
     # 2. Is the general slotted (inlined heroes.json, like {id:"h574",…,mainSkillId:"xiling_kejin"})?
     Select-String -Path "<build>/assets/index-*.js" -Pattern 'mainSkillId:"xiling_kejin"' -SimpleMatch
     ```
     Both hit = the data is fine; just confirm the phone has this new package installed.
4. **Missing in the main repo**: after merging into main you must reload the main DB **in the main repo** (see the ⚠️ under "Next handover").

### Next handover (batch of 2026-09-20 · strategy A through §1.4)

- **Worktree / branch**: `.dsh/worktrees/79a0e3b64a07/战斗系统` (previous session `.dsh/worktrees/c00d4f51acc5/战斗系统`; new workspace, same
  starting point `main` `19fb1a7`). Generals 33–69 are individual commits on an **unnamed detached HEAD** (**not pushed, not merged**; the user decides how to land them;
  read `docs/工作树落地流程.md` before merging, and reload the main DB after merging, see below).
  Always **list paths explicitly** when committing (`git add src/... tests/... web/data/...`), never `git add -A` / `git add web`.
- **Verified baseline (refreshed 2026-09-27)**: `npx tsc --noEmit` clean; `npx vitest run` **212 files / 2233 passed**; golden byte-identical;
  **158** main skills implemented, **90** listed; regenerated list: **3 unimplemented / 68 delisted for growth rate / 90 listed**.
  (On 2026-09-20: 181 files / 1732 passed, 157 implemented, 4 unimplemented / 67 for growth rate.)
- **Correction 2026-09-20 (Điền Phong wrongly delisted)**: `jinyan_zhijian` was registered OFFLINE as "both segments Mưu-scaled" → the official text (current page of 200966 +
  `skill_extra.json`) **has no "scales with…" wording** (+10% / +30% are fixed) → registration removed, Điền Phong **listed**. **Lesson: before registering OFFLINE,
  check that skill's own official text** instead of borrowing wording from similar skills. Audit idea = compare OFFLINE keys with whether the official description contains `受…(谋略|防御|攻击|速度|兵力|最高属性)`;
  the only other hit is `xuefen_duanbing`, registered **on purpose** (unconfirmed Dao động growth rate).
- **Second round of user rulings 2026-09-20 (do not ask again)**:
  ① **"Greatly" = an extreme value**: official "greatly reduced" without a number always uses rate = **`HUGE_MODIFIER_RATE` (= 10 = 1000%)**,
     `+HUGE_MODIFIER_RATE` on the reduction side and `-HUGE_MODIFIER_RATE` on the dealt side (reaching the 10%
     floor in buffMult; reports say "greatly reduced"). ⚠️ **The historical `-99.99` was unified into this sentinel on 2026-10-24**.
     Used by Phương Trận Sát (`fangzhen_yansha`) / Trì Trí Nan Thù (`chizhi_nanchou`) / Ngao Binh Vệ Chủ (`aobing_weizhu`) / Cỗ xe gấm cầm Tiết (`jinche_chijie`) (dealt side) / Tửu Trì (`jiuchi_roulin`) /
     Bàn Trận Thủ (`panzhen_shanshou`) / Tây Võ Công (`xixiang_wugong`) / Tức giao 2 (息交2); see the "greatly reduced" section;
  ② **Tự Tiện Giang Biểu's (`zishan_jiangbiao`) "launches an attack on the ally group" is the official text, not a typo** (it does hit allies, followed by further effects);
  ③ **Thẳng Lời Can Gián (`jinyan_zhijian`)**: the buff **disappears when the target's current action ends** (not the usual "before the next action") → `expireAfterOwnAct`;
  ④ **Tửu Trì** has three segments: reduction in the first two rounds (until before acting in round 3) + round 3 our damage dealt greatly reduced (extreme value; `afterDelayedOutputs`, later than that round's delayedOutput so that Hồi Quang's (`diling_huiguang`) panic snapshot is not frozen for the whole battle, user report 2026-10-19) + lifesteal from round 4;
  ⑤ **Tào Chương's Ngũ Binh Liệt (`wubing_zhilie`) on hold** (until the treasure system was live).
- **Strategy A (user confirmed, do not ask item by item)**: ① current official page > old local data; ② for spliced descriptions take the **first half** (repo dedupe rule);
  ③ if `targetShow` contradicts the description, the **description** wins; ④ segments without official values are **not implemented** (skip the general if a key value is missing, and explain);
  ⑤ SP cards keep `iconId` from `portrait_map.json`. Also: "both / each effect judged independently" = **each segment rolls on its own**
  (precedents: Điểu Vân Binh (`niaoyun_shanbing`) `independentRolls` / Tướng Môn Hữu Tướng (`jiangmen_youjiang`)); vague wording → the most defensible reading, recorded as inferred in `docs/`.
- **For new sessions (user authorisation 2026-09-20)**: the remaining 29 **may be completed with official data from web search**.
  Main channel = `web_search` + `curl.exe "https://stzb.163.com/m/skilllist/{officialId}.html"` (mobile version, server-rendered;
  the desktop `/jinenglist/{id}.html` is JS-rendered); general stats from `/m/herolist/{heroId}.html`.
  **Community sources (9game / 17173 / Qingfeng / Guanghuan…) only for disambiguation, never for values**; still no official value → skip and register per strategy A ④.
  One commit per general (from `main_skills_b74`); at the end regenerate `docs/下架武将清单.md` and update this block.
- **Progress on the 45 "needs research" of §1.4** (overview `docs/research/README.md` + `heroes-research-merged.json`):
  - **34 done**: h653 Tướng Môn Hữu Tướng / h495 Nhị Phu Dũng (`erfu_zhiyong`) / h788 Lôi Phấn Binh (`xuefen_duanbing`) / h815 Dị Vương Ngự chúng (`manwang_yuzhong`) (generals 29–32, already in main)
    + h803 Biết người đãi sĩ (`zhiren_daishi`) (33) / h102011 Ly Sầu (`hujia_lichou`) (34) / h631 Giận Dữ (`duanshou_henu`) (35) / h805 Dũng cảm kiên cường (`yongzhi_gangyi`) (36) /
    h802 Kỳ Môn Độn Giáp (`qimen_dunjia`) (37, listed) / h102002 Định Quân Chiến (`dingjun_juezhan`) (38, listed) / h534 Phá Trận (`pozhen_qiangxi`) (39) / h810 Vạn Quân Thủ Thủ (`wanjun_qushou`) (40, listed) /
    h593 Binh Hành Xảo Biến (`bingxing_qiaobian`) (41) / h648 Tận Trí (`jiezhong_jinzhi`) (42) / sp_zhaoyun Ngân Long Đảm (`yinlong_gudan`) (43, listed) / h496 Minh Kỳ Hư Thực (`mingqi_xushi`) (44, listed)
    + 17 from the previous session (45–61): h800 Giữ tĩnh đẩy địch (`shoujing_quedi`) / h691 Đao Vệ Thị Tòng (`chidao_congwu`) (listed) / h604 Kế Dụ Phế Lập (`jiyu_fuili`) / h497 Trung Cung Truy Tỷ (`zhonggong_zhuixi`) (listed) /
    h675 Phủ Dân Lệ Đức (`fumin_lide`) / h791 Quân mệt (`pibing_juyi`) / h647 Tướng Xuất Quan Tây (`jiangchu_guanxi`) (listed) / h630 Sức Mạnh Trùng Điệp (`jingguan_leizhong`) (listed) / h645 Dẫn Dắt Quân (`tongjun_weishen`) /
    h656 Đăng Phong (`dengfeng_xianzhen`) (listed) / h519 Đằng Giáp (`tengjia_tuji`) (listed) / h801 Phò tá Tấn Vũ (`zuoming_jinwu`) / h787 Thẩm Thời Định Kế (`shenshi_dingji`) / h814 Thu Vi Tận Cực (`lianwei_qiongji`) /
    h784 Hàm Mệnh Kiến Công (`xianming_jiangong`) / h652 Ngôn Xuất Tất Khắc (`yanchu_bike`) / h792 Suy Nghĩ Đúng Lúc (`yalv_shishi`)
    + 7 from this session (63–69): h102003 Phương Trận Sát (**listed**) / h443 Trì Trí Nan Thù / h684 Ngao Binh Vệ Chủ / h812 Cỗ xe gấm cầm Tiết /
    h808 Tự Tiện Giang Biểu / h692 Thẳng Lời Can Gián (**listed**, corrected 2026-09-20) / h480 Tửu Trì;
  - **4 remaining** (per the regenerated list; **no blockers of the kinds "mechanism can be added" / "no official value" are left besides these**):
    ① **On hold by user instruction**: h683 Tào Chương Ngũ Binh Liệt (after the treasure system);
    ② **Waiting for values / rulings from the user**: h2 Loạn Chính (`luanzheng`) (no official damage rates for the 4 DoTs in its debuff pool),
       h33 Di chí (遗志; "recovers an enormous amount of troops" has no value), Lư Thực SP h102004 Trung lang tận tụy (中郎尽瘁; "damage dealt by own attacks greatly reduced"
       + "covers all allies", no value / ratio for either).
- **New engine pieces in this batch (33–37…)**:
  - `heal.targetPick:'lowest_troops_ally'` + `heal.attachStatus` (recovery and "also gives it…" on the **same target**) — `15a54f1`;
  - `DamageTargetPick 'lowest_troops_in_range'` (enemy with the **fewest current troops** in range) — `15a54f1`;
  - **refresh resets decaying statuses** (`refreshDecayCounters`: same-source reapply of `decayFifths` / `decayEighths` resets parts and full rate) — `7669bff`;
  - **`heal_boost` status**: the single outlet `recoverTroops` uses `demand = floor(amount × (1 + Σrate))`,
    so active heal / rest / first_aid / recoverEachRound / healSource all benefit — `55c225b`;
  - **`copyRandomActive`** (cast a random copied active: one from the deduped `activeSkillIds` of all living units except self,
    skips preparation, runs output directly, events belong to the copied skill) — general 37;
  - **`positions?: Position[]` on damage segments**: `physical_damage` / `strategy_damage` target the living enemies in that position
    (Vạn Quân Thủ Thủ, enemy Đại doanh), no targetMode reselection — general 40;
  - **`damage_reduce.maxStacks`** (cap per skill and filter dimension; Trương Chiêu's Tận Trí "stackable once" = 2 layers) — general 42;
  - **`cowardice.pendingNextAct`** (takes effect on the next action; the basic-attack ban ignores pending) — general 42;
  - **`physical_damage.ratePerRepeat`** (damage rate rises per repeat, in points; Ngân Long Đảm 7 hits 80→87→…→122) — general 43.
- **Data correction (general 43)**: `sp_zhaoyun` troop type changed **cavalry → infantry** per strategy A ①:
  source `scripts/build_heroes_seed.mjs` + generated `scripts/seed_heroes.sql` / `web/data/heroes.json` (the official snapshot was already infantry);
  the small portrait `sp_zhaoyun_s.jpg` is still missing (official card_small 404, registered).
- **New engine pieces in this session (45–61)** (minimal, no regression on default paths; with example skills):
  - `strategy_damage.attacker:'recipient'` (each locked ally attacks once, Giữ tĩnh đẩy địch) — `a0974e1`;
  - `damage_boost.skillIds` (only damage from the named skills; `DamageHitContext.skillId`, also on DoT paths)
    + `OnHealConfig.applyTo:'victim'` (on-heal effect lands on the unit healed) — `a0974e1`;
  - memory of "targets damaged in the last action" (`ctx.lastActDamageTargets`: recorded in actUnit / committed in endUnitAct)
    + `PassiveSkill.lastActStrike` (repeat attack on that pool, Đao Vệ Thị Tòng) — `4d8c15c`;
  - `decayOnDeal` (stats + reduction decay by parts when dealing damage, Phủ Dân Lệ Đức) + `CommandSkill.actRounds` (action window by round) — `0a74f3f`;
  - new status `avoid_charge` (layers consumed before a hit) + `CommandSkill.avoidOnConsume` (50% to ignite after consumption + increments) — `3fe5a67`;
  - `physical_damage.ignoresEvasionFirstRepeat` (first repeat ignores evasion, Tướng Xuất Quan Tây) — `662ee36`;
  - `PassiveSkill.dealExtraStrike` (extra strike on the same target after dealing damage + `ctx.resolvingDealStrike` against recursion, Sức Mạnh Trùng Điệp) — `fd8d18f`;
  - `inflict_status.roundRampingChance` (segment chance rising / falling per round, clamped 0–1) + `byHigherStatStatus` (one of two by the higher of Công / Mưu)
    + `ignore_def.damageType:'strategy'` (discounts the target's Mưu for Mưu damage, `strategyTargetStrategy`, Dẫn Dắt Quân) — `05a9c03`;
  - `PassiveSkill.commandImmune` (unaffected by enemy commands: statuses + the three command damage segments) + `afterActive.oncePerRound` — `3eefba9`;
  - `CommandSkill.onMoraleRaise` (listens when our morale rises) + `roundEndOutput` (round-end settlement for type-1 commands, wired in combat.ts)
    + the `inflictStatusCore` wrapper (morale listening without touching call sites) — `e485892`;
  - `CommandSkill.specialDebuffBefore` (judged before an enemy receives a special debuff) + `debuffResist` (resists the whole segment when our side receives taunt / siege / control,
    new event `status_resisted`) — `ef5c77f`;
  - `damage_boost.decayRoundParts` (decay by parts each round) + new status `strategy_flux` (Mưu damage rate × random within the round's band, Thu Vi Tận Cực) — `3bdafab`;
    **rewritten 2026-10-23 with true package values**: `strategy_flux` changed from `{low, high, mid, convergeRounds}` to **6 per-round bands `steps[{low, high, lowGrowthRate?, highGrowthRate?}]`**
    (package `tb_cfg_skill_detail` 200296: mechanism 82 "upper bound" 138+0.4×30 = 150.0% / growth 0.15, mechanism 83 "lower bound" 80.0% / growth 0;
    chain 20029621-25 and 20029631-35 → rounds 2–6: 87/142.6 · 94/135.2 · 101/128.8 · 108/121.4 · 115/115). Each band is scaled with the **caster's** effective Mưu
    via `scaledValue` and frozen at application; `steps[round-1]` beyond the end uses the last band. **The old "linear convergence, unscaled" inference is void**, so Lưu Huy is **not delisted**
    (the package fills the missing growth rate). Regression `tests/strategy_flux.test.ts`.
    ⚠️ **Report rule (settled after the user's 2026-10-23 report "the damage rate does not change in the detailed report")**: **Mưu** `damage` events gain `damageRate` (effective rate % this time,
    including increments / Mưu scaling / flux) and `rateFlux{low, high, factor}` (this round's band + factor). **Mưu damage only**: its rate maps one-to-one to damage,
    while physical damage has a built-in 0.30–0.39 random coefficient that would mislead. `web/battleView.ts` renders `.dmg-rate`, e.g. "(damage rate 512.4%, flux 101.0%–128.8% → 118.3%)";
    the text report `report.ts` has `rateSuffix`. The status line shows the **Mưu-scaled first band + final value of the last band** instead of a hard-coded `80%~150%`,
    and from round 2 `tickRoundStartStatuses` emits one `status_changed` per round with the new band.
    ⚠️ **DoTs are also affected (urgent user fix 2026-10-24, not in the announcement)**: the old "flux only affects `strategy_damage`" is void.
    Mưu DoTs (panic / burning / sorcery / curse / ignite) are multiplied by the round's factor in `inflictStatusCore` and frozen, and the status line matches the frozen damage;
    `unrest` is a physical DoT and is not affected. Regression `tests/strategy_flux.test.ts` (burning 360% → 459%, unrest unchanged).
  - `CommandSkill.onDotReceived` (first DoT on an enemy each round → check + Mưu attack) + `extraTickOnDotApply` (one immediate extra tick when a DoT lands) — `3283c9b`;
  - new status `damage_share` (the holder bears a share by rate when allies are hit; `share_damage` event + `resolvingDamageShare` against recursion;
    `damageKind`/`charges` filters, shared by Ngôn Xuất Tất Khắc / Suy Nghĩ Đúng Lúc) + `triggerOnActSegmentsForPrepCommands`
    (type-1 commands also support segments when acting) — `d0937b0`;
  - `roundStartRepeat.rounds?: number[]` (specific rounds, Suy Nghĩ Đúng Lúc) — `6fc79a4`;
  - `CommandSkill.imperialDecree` (**Chiếu Lệnh Thiên Tử (`tianzi_zhaoling`)**): ① at each round start names one random enemy → its "all damage taken up" stacks by parts
    (`triggerImperialDecrees`, wired at round start); ② **the first active-skill damage / first basic attack each round** of units on this side
    rolls `forceTargetRate` (morale-adjusted + `skill_trigger`), and success **forces the named target regardless of range**
    (`decreeForceTarget` overrides the pool in dealAttack / physical / strategy damage segments; once per unit per round, used up even on failure;
    pursuits / passives / commands and proxy attacks do not use it up); ③ when the named target has taken `threshold` hits within the round (real troop loss counts 1) →
    one more layer of damage taken + all stats down (`decreePunish`, in applyDamage) — `bb5a787`.
- **New engine pieces in this session (63–69)**:
  - **count-based charges accept `[min,max]`** (`ctx.rng.intInclusive` once at application; Trì Trí Nan Thù "next 1–2 Mưu hits greatly reduced") — `b94a0b3`;
  - `CommandSkill.allyTroopThreshold` (**first time an ally in a given position falls below a troop threshold**: `watchPosition` + `thresholds` +
    `casterPositions`, once per threshold per holder, several crossed at once settle once; Ngao Binh Vệ Chủ "Đại doanh below 90%/70%/50%")
    + **`defenseScaled` on stats** (Thủ scaling for the 4 stat buffs) — `7b02ae8`;
  - `CommandSkill.roundStartChance` (**chance check before each round**: morale-adjusted + `skill_trigger` per round;
    success runs `output` and registers it → `triggerRoundEndChanceOutputs` runs `roundEndOutput` at round end; Cỗ xe gấm cầm Tiết) — `a1fb4ad`;
  - **segment-level `targetSide`** on physical/strategy_damage (reselects the pool; Tự Tiện Giang Biểu "attacks the ally group")
    + segment-level `ratePerCast` (only that segment increases per cast; includes the `hasRatePerCastSegment` counting fix) — `3202264`;
  - `CommandSkill.allySlotBoost` (**trigger rate / damage boost for ally actives**, random N other allies, window watcher
    `ctx.allySlotBoostWatch`/`allySlotBoostFired` raises the number; Thẳng Lời Can Gián) + **`expireAfterOwnAct` extended to damage_boost**
    (**cleared when the target's current action ends**, not "before the next action"; user 2026-09-20) — `963d235`;
  - `healOnDamage` gains `selfOnly` (own damage only) + `startRound` (from round N; Tửu Trì's lifesteal) — `e902ed5`.
- **Pitfall**: `damage_boost.maxStacks` needs **`stacks: 1` as well** (initial count); with only `stack: true`
  the counter never rises and the cap fails (Phá Trận was still +5% on the 7th). Same pattern as Văn Đức Tiêu Phòng (`wende_jiaofang`).
- **Pitfalls (general 62)**: ① `stack` / `strategyScaled` / `percent`… on `CreateStatus` are **application-time** fields;
  `pushStatus` only writes the final values to the `Status` instance → tests can only check `status.rate/amount`,
  not `status.stack`; ② `targetMode` of preparing actives / commands **must not be `'single'`** (forbidden by `listing.test.ts`;
  `'single'` = the old nearest-first mode), "single enemy / ally" is always `'random_single'`; ③ `general` is **read-only** on a hand-built
  `UnitState`: set skills at construction via `dummy(..., { activeSkillIds: [...] })`.
- **Per-general workflow** (unchanged): definition in `skills.ts` → slot in `build_heroes_seed.mjs` → three data-chain commands (`build_heroes_seed` / `gen_skill_data` / `sync_hero_mainskill`, plus `sync_hero_meta` if the gender table changes)
  → `tsc` + full `npm test` (golden byte-identical) → 1 commit.
  **Listed generals** (no scaled segments, no missing values) also need `HEROES.length` +1 in `tests/offline_pool.test.ts` (then 88)
  (the XP empty-slot table in `tests/heroes_panel_batch_20260916.test.ts` was deleted with the batch tests on 2026-10-09).
- **⚠️ Reload the main DB after merging into the main repo**: there the path resolves to the **main DB `stzb战斗系统`**, which **does not fall back to JSON** when MySQL is reachable,
  so it is "all green in the worktree, red in the main repo" (`main_skill_id` empty). Fix = run the four data-chain commands **in the main repo**
  (`build_heroes_seed` → `seed_db` → `gen_skill_data` → `export_web_data`, plus `sync_hero_meta` if the gender table changed);
  see `docs/工作树落地流程.md` §2.2 (hit on both merges of 2026-09-19).
- **Trigger-rate ranges** (verified, leave alone): when the official `probability` is a range, **take the upper bound = max-level value**
  (Thừa Cơ (`hunshui_moyu`) 25-35→0.35 / the Yêu Thuật (`yaoshu`) skill 30-50→0.5 / Hoàng Long (`jiuxi_huanglong`) 25-35→0.35 / Trảm Tướng (`wenjiu_zhanjiang`) 20-35→0.35);
  exception: Lửa Chiến Chinh (`fenghuo_fuzhou`) uses `[0.5, 1]`.
- **Environment**: MySQL is unreachable on this machine (the `[heroes]` DB warning on test stderr is normal; JSON fallback).
  The first case in `web/smoke.test.ts` occasionally times out (more often in full parallel runs; rerun).
  Generate the delisted list with `.\node_modules\.bin\tsx scripts/gen_offline_report.mts`
  (`npx tsx` resolves to the tsx of the Desktop repo on this machine; do not use it).


### 2026-09-27, first general after the treasure system went live: Tào Chương · Ngũ Binh Liệt (h683)

> User rulings (do not ask again): **① the blade branch has no layer cap** (the official text states none → no artificial cap, `stack:true` + duration 999;
> add `maxStacks` if testing finds one); **② the default segment's Thủ −36 "scales with Công" has no official coefficient → growth rate empty, base value +
> Tào Chương delisted** (repo rule "never invent missing official values"; remove from OFFLINE once derived from tests).

- **Skill** (`wubing_zhilie` in `src/data/skills.ts`, active S · range 5 · 35% · 2 enemies, official id 200957):
  **one of five by treasure type worn** — Kiếm (sword) `remove_buffs` → 300% attack; Đao (blade) own Công damage +15%, stackable and permanent;
  Trường Binh (polearm) target attack range −1 for 2 rounds; Cung (bow) 60% chance of +1 target; Phiến / Khác / none (fan / other / none) target Thủ −36 for 2 rounds.
- **New engine pieces (minimal, no regression on default paths)**:
  - **`OutputCondition.casterTreasureKinds`** (`types.ts` + `outputConditionMatches` in `action.ts`): segment-level **treasure branch**,
    matches the `TreasureType` worn by the caster; none / invalid id → `'其他'` (new export `casterTreasureKind(caster)`),
    so "other treasure or none" is `['扇', '其他']`. Reusable for any "when wearing a … treasure" skill.
  - **`BaseSkill.bonusGroupTargets: { rate, condition? }`** (in `executeSkillWithTargets`, after `skillTargets`):
    **+1 target during target selection**. If `condition` holds, roll `rate` once with **morale correction** (emits `skill_trigger`,
    `baseRate` = base value); success adds 1 random living unit in range not already selected, and **all output segments of this cast
    share the larger pool**. ⚠️ Because it settles **during target selection**, **conditions of extra segments must not depend on this segment's damage targets** (true for Ngũ Binh Liệt (`wubing_zhilie`)).
  - ⚠️ Pitfall: `isHeroListed()` takes `{ mainSkillId: string }` (`HeroRecord`); passing a `General` (`mainSkillId?: string`)
    fails tsc → use `HERO_RECORDS[HERO_ID]` in tests.
- **Data chain**: `build_heroes_seed.mjs` (`五兵之烈: 'wubing_zhilie'`) → `gen_skill_data.mjs` → `sync_hero_mainskill.mjs h683 wubing_zhilie`
  → `.\node_modules\.bin\tsx scripts/gen_offline_report.mts` (**3 unimplemented / 68 for growth rate / 90 listed**, Tào Chương under §3).
- **Test** `tests/main_skills_b100.test.ts` (**9**): slot + delisting / sword (removes 2 buffs, keeps debuffs, no default segment) / blade (caused · physical · 999) /
  polearm (−1 · 2 rounds · enemies only) / bow (3 targets on success vs 2 on failure + event fields) / default branch (fan / other / none) / branches exclusive / blade stacking (two casts → modifier 15% → 30%) /
  **measured scaling point** (Công 200.6 → Thủ −49.6%).
- **Verification**: `npx tsc --noEmit` clean; `npx vitest run` **212 files / 2234 passed**; golden **byte-identical** (not in the fixtures).
- **Listed**: after the growth rate was measured, `wubing_zhilie` left `OFFLINE_MAIN_SKILLS` → **91 listed**
  (161 total = 91 listed + 67 growth rate + 3 unimplemented); `HEROES.length` in `tests/offline_pool.test.ts` is 91
  and the regenerated delisted list matches.
- **3 left unimplemented**: h2 Loạn Chính (`luanzheng`) (no official rates for 4 DoTs), h33 Di chí (遗志; "enormous recovery" without a value),
  Lư Thực SP h102004 Trung lang tận tụy (中郎尽瘁; no numbers for damage reduction + cover): **all blocked on official values, need the user's ruling**.

#### Added 2026-09-27: growth rate of Ngũ Binh Liệt's default segment derived (user measurement)

- **Measured**: Công **200.6** → target Thủ **−49.6%** (official base 36%, Công-scaled).
- **Derived**: `36 + g×(200.6−80) = 49.6` ⇒ **g = 0.1125/point** (0.115 would show 49.9 and 0.12 would show 50.5, both ruled out;
  0.1125 was also the repo's candidate step). Written as `growthRate: 0.1125`.
- **⚠️ Stat percentages round at 0.1%** (corrected in this batch, stat-scaling branch of `action.ts`): the game shows one decimal,
  so `percent: true` stat buffs now use **`Math.round(scaled×10)/10`** (before, the 1% rate rounding
  turned 49.5575 into 49). Affected existing skill = Ngụy Thế's (`weiwu_zhishi`) four stats −15% (Tào Tháo at level 40, Mưu 170 →
  22.3%; the regex in `tests/main_skills_b7.test.ts` allows one decimal). **Damage / recovery / modifier rates still use 1% rounding.**
- **Pitfall**: `percent: true` is **the switch for percentage scaling**. Without it the value is treated as flat points and rounded (36 + 0.1125×102
  → 47.5 became 48). To diagnose, temporarily log `create.percent` in the scaling branch. Official "36.0% / 49.6%" = percentage,
  so such segments must have `percent: true`.
- **One data point → user confirmed "list it now" on 2026-09-27**: see above, **90 → 91 listed**.
  If a second measurement deviates, change only that segment's `growthRate` in `skills.ts`.


### Tây Lăng Ấn (Lục Kháng h574): research conclusion, 2026-09-18

Sources: [official library 200824](https://stzb.163.com/m/skilllist/200824.html) (**no recovery rate given**) ·
[official guide on Tây Lăng Ấn (`xiling_kejin`) with Mã Siêu](https://stzb.163.com/strategy/zfxq/2019/10/09/21006_836478.html) ([17173 repost](https://news.17173.com/z/stzb/content/12302019/113840864.shtml)) ·
[Zhihu article on recovery effects](https://zhuanlan.zhihu.com/p/454193204) · repo authority `dateyuan/战斗伤害公式调研.md` §4.

- It is a **type-2 command** (judged each round when acting; still runs under Hỗn loạn / Do dự) → `phase:'round'` + `roundTrigger:'on_act'`;
- Damage depends on the **proxy attacker's own stats** (the affected ally, possibly Lục Kháng himself) and uses that ally's own boosts (e.g. Mã Siêu's 【Huyết Tiễn】 (`xuejian_huangsha`) +120%);
- Recovery is **immediate first aid**: conflicts with no recovery skill, and "the amount depends on no stat, only on the general's own troops at that moment" →
  uses the existing `calcHealAmount(proxy's current troops, rate)`; no official rate → base 100% (review item 3 above);
- The target is a **single** enemy within distance 4 (clear in the guide; the official skill text does not say "single").

### What is left (§1.2 / §1.3 closed)

All of §1.2 "needs 1 mechanism" + §1.3 "needs several" are done (19 → 28 generals, the last being Từ hậu định triều (`cihou_dingchao`)).
The other **45** unimplemented skills are all in §1.4 "needs research" (2 missing classes: most need official data first, a few need official values).

### Pitfalls already hit

- **Statuses applied during an action (`appliedRound>0`) fall into two decrement groups + exceptions** (user 2026-09-20, following 8032010;
  `duration` always = the official number of rounds N = effective for the target's next N actions, regardless of who acted first):
  - **Group 2 = control (Do dự / Khiếp chiến / Hỗn loạn / Nóng giận) + stats + modifiers (damage_boost/damage_reduce)
    + Liên kích / Chia quân (combo / split, added 2026-09-30)
    → "decrement before the next action"**: **at the start of the holder's action** (before effect checks) clear what expired last time, then `remaining -= 1`;
    at ≤0 it is **only marked "remove at the start of the next action", not removed now** (step 0 of `markStatusesOnActStart` clears marked ones).
    Timing: **A = lasts until before the next action** (covers this action), **B = until before action N+2** (covers the next action,
    removed before the one after). **`appliedRound === currentRound`** (just applied, holder has not acted) **decrements the same way**
    (the old skip is gone). For statuses applied **within the holder's own action** (after its start),
    `tickStatusesOnActEnd` adds one decrement, so "1 round" applied mid-action also covers only this action.
  - **Group 1 = DoT (sorcery / burning / panic / curse / ignite) + healing (first_aid / rest)
    → decrement after the action** (`tickStatusesOnActEnd` at all three exits of `actUnit`; rest still decrements only when it heals).
  - **Exceptions**: `priority` (affects round-start sorting, would be lost if moved) / `counter` (window "until before the holder acts next round")
    keep "decrement at action start + immediate removal", measured A=1/B=1.
  - Statuses from preparation (`appliedRound === 0`) are still decremented by `tickStatuses` at round end.
  - Group-2 statuses awaiting removal (`remaining ≤ 0`) are cleared first when a new one of the same type is applied (start of `inflictStatus`),
    otherwise a same-source reapply accumulates on the zombie (Hoài Quất Di Thân's (`huai_ju_yiqin`) −10 per round → −20 → −30).
  - Data that follows this (keeps 8032010): Xạ Kích (`yuanmen_sheji`) `markCausedReduce.duration`, Kìm Hãm (`juyizangfou`) stats / control / insight,
    Dụ địch chờ đến (`yiyou_dailai`) taunt, Vạn Tiễn Phát (`wanjian_qifa`) `damage_boost` are all the official literal "1 round".
- Generators are idempotent but **line endings** drift (CRLF/LF): `git diff --numstat` of 0 is noise; discard with `git checkout`.
  `export_web_data` / `sync_hero_mainskill` both write a trailing `\n` to `heroes.json`.
- A type-1 command with `output: []` on the "execute directly" branch must have its new field added to the condition
  (already: `delayedOutputs` / `onAttrChange` / `strategyAdjacentBonus`), or listening commands take the generic branch.
- In unit tests, replace a skill definition in `ctx.skills` **before** `triggerCommandSkills` (it locks the instance registered at that time).
- New effect / status labels: `EffectTag` gained `'retaliate'`, `'counter'`; `DotType` is its own type;
  this batch adds `StatusType` `'pending_stacks'`, `'ignore_evasion'` (both **do not decrement per round**; both tick functions must skip them explicitly).
  The 2026-09-19 batch adds `'control_spread'` (consumable, also skipped by both).
- **`runBattle` takes `General[]`, not `UnitState[]`**; passing the wrong one reports `troopBonus.ts: keys is not iterable` (very misleading).
- **Damage assertions must subtract `troopBase`**: it is **not multiplied by mult**, and `base` includes `atkBaseRandomCoeff(rng)`,
  so comparing two runs with one seed works only when **both consume RNG identically** (chance effects break that; use a same-consumption control with rate 0).
- **Troop counters (−30%) contaminate damage-ratio assertions** (infantry attacking cavalry); use one troop type in controlled experiments.
- A new field added to `types.ts` but not copied in `pushStatus` is **silently ignored** (happened with `attackOnly`:
  Mưu damage wrongly got +30%). When adding a field to `CreateStatus`, update `pushStatus` + `sameDamageBoostFilter` too.
- In a worktree **`.git` is a pointer file**, not a directory; write temporary commit-message files to the repo root and delete them.
- **Do not commit the message file**: `git add -A` includes it (happened, amended);
  use `git add src scripts tests web`, then `git commit -F <file>`.
- PowerShell `Get-Content`/`Set-Content` round trips swallow newlines between lines (twice in this batch:
  `if (type === 'evade_chance') {` / `if (!skill.roundStartRepeat) continue;` were joined to the next line).
  Prefer the edit tool with minimal context, then run `npx tsc --noEmit` at once.
- `heroUnit()` in general tests goes through `level40()` → **9000 troops** (not dummy's 30000); assert differences from the starting value
  rather than absolute troops (hit in b53).
- `node -e` scripts with Chinese + nested quotes are broken by PowerShell escaping (twice); use the edit tool.

---

## Session handover (treasure system P1–P5, 2026-09-21)

> Rules and research: `dateyuan/宝物系统方案.md` §0 (5 items confirmed by the user), `dateyuan/宝物系统调研.md` §8 (official announcement + tier table + enhancement evidence).

### Done (12 commits, all tsc clean + full vitest green)

| Phase | Result |
|------|------|
| P1 data | `src/data/treasures.ts` (36 combat rare treasures + 36 forging affixes, generated by `scripts/gen_treasure_data.mjs`), `dateyuan/宝物数据.json` (full snapshot, 114 items), `public/gears/` (art + icons for 38 rare items), `tests/treasure_data.test.ts` |
| P2/P3 engine | `src/engine/treasure.ts` (`MECHANICS`/`OVERRIDES`/`ROUND_START_HOOKS`/`PENDING`), `src/engine/treasure-source.ts` (source tag + report name), treasure sources in `inflictStatus` **skip all conflict checks** (pure increases stack) |
| P4 UI | `SlotState.treasure`, `EditorHandlers.onSetTreasure`, `openTreasurePicker` (three steps: pick from a grid of 36 → pick from 6–7 affixes → value slider with blue / pink / red tiers), `buildGeneral(..., treasure)` passthrough, `.hd-treasure`/`.tp-*` styles |
| P5 display | Report stage `prep_phase:'treasure'` (**emitted only when worn → golden bytes unchanged**), status details prefixed with the treasure name |

### Key rules (do not repeat these mistakes)

1. **Treasure effects conflict with nothing** (user): on a `treasure:` prefix `inflictStatusCore` calls `pushStatus` and returns,
   with no same-source refresh or higher-value rule. To change that, go back to `dateyuan/宝物系统方案.md` §0-3.
2. **Official values = increment per enhancement**: at the default level 10, tier 1/2 = official value ×5, tier 3 fixed; conversion in `scripts/gen_treasure_data.mjs`
   (`treasureEffectValue` / `treasureEffectScale`).
3. **After changing treasure mechanics run** the regression guard in `tests/treasure_effects.test.ts` (every implemented effect of every treasure must produce a status).
   A `PENDING` rewrite once deleted Khích Lệ / Uy Thế / Bất Giải / Cấn Chi by accident and 7 treasures silently lost effects.
4. `PENDING` is now empty; register new unimplemented affixes there (the guard skips them).
5. `node -e` with Chinese / quotes breaks under PowerShell escaping: use the `edit` tool or write a `.cjs` and run it (hit twice).

### Next (not started)

- Treasures can be worn and take part in simulations on the web. The **forging / advancement / quenching** progression (material economy) is new gameplay and needs its own project.
- Enhancement level is fixed at 10 (no UI control). To make it adjustable, extend `SlotState.treasure.level` + a slider (the engine already supports any level).

---

## Session handover (team presets · 2026-09-21)

### New feature: team presets (single-team save · number + search)

- **User requirement**: once one side (red or blue, 3 generals) is configured → "save preset" with a name → remembers skills / troop conversion + traits / treasures / points / the whole team;
  still there after leaving, one click to field it. Presets are listed by **number** and searchable by **name** (a fragment matches every preset containing it).
- **Storage** (`web/presetStore.ts`, pure logic, no DOM): a preset = deep copy of one side's 3 `SlotState` + name + `side` (default side) + number;
  localStorage key `stzb_team_presets`, shape `{ maxNo, list }`.
  - **Numbers only increase globally** (`maxNo`) → never reused after deletion; **same side + same name = overwrite** (number / creation time kept); **different side, same name = two entries**;
  - Limit `PRESET_MAX = 50`; entries are validated on read (bad ones dropped, redness / level / skill count corrected, padded to 3 slots); a failed write degrades to "this session only";
  - Search = name substring (ignoring case / spaces) + `#number` + general names (the panel resolves heroId first).
- **UI** (`web/presetPanel.ts`):
  - "Save preset" in each team header (optional `EditorHandlers.onSavePreset?`, not rendered if absent → lab unaffected) → `openPresetNameDialog`;
  - 5th top-bar item "**presets**" → `openPresetPanel`: list on the left (`#number` badge / name / side / generals / time / search) + details on the right;
- Actions: field on red / field on blue (primary = the saved side; **closes the panel**), **set as dummy team**, rename, delete (**asks for confirmation**).
- **Fielding** (`applyPresetToSide` in `web/main.ts`): replaces the whole side (empty slots included); validates the team first (duplicate general / same-name SP → refuse);
  slots on the **other side** with the same general are cleared first (the fielded side has priority, like picking a general).
- **Tests**: `web/presetStore.test.ts`(20) / `web/presetPanel.test.ts`(21, jsdom, including button standard + dummy team) / `web/smoke.test.ts` +9 (including "still there after re-entering" = re-run `initApp`) + nav-link count 4→5.
  Full `npm test` **190 files / 1880 passed**; `npx tsc --noEmit` + `npx tsc -p web --noEmit` clean; engine and golden untouched.
- Not done (YAGNI): saving red + blue together, morale, import / export, cross-device sync.
- **Button style (user 2026-09-22)**: "save preset" is a button → **same style** as the other two in the header: all three share
  the `.btn.ghost.team-bonus / .btn.ghost.team-save-preset / .btn.ghost.team-clear` solid beige style (including hover).
  **Do not** give it a special gold outline (`web/presetPanel.test.ts` asserts this on the CSS source).
- **Panel buttons follow the project standard + "dummy team" entry (user 2026-09-22)**:
  ① **every** action button in the panel is `class="btn beige"` (the standard in styles.css: solid beige, visibly a button),
     no longer bare-text `.btn.ghost` / `.btn.done`. Covers the 5 detail actions (the saved side's is still the gold primary `.btn`)
     + bottom bar save red / save blue / done + the name dialog's cancel. The "done" hook class `.done` became `.preset-done`
     (`.done` is in the bare-text group and would clash); guarded by DOM assertions in `web/presetPanel.test.ts`.
  ② The "overwrite with current" button is **removed** (user: "fielding on red is already overwriting red"), replaced by "**set as dummy team**",
     implemented later that day (next section): click → `deps.useAsDummy` → `usePresetAsDummy` in `main.ts`
     = `setDummyPreset(preset)` + `enterLab()` (**closes the panel**, like fielding).
     When opened from the lab (`dummyMode:true`) it is the gold primary and the field buttons become `beige`.
     `PresetPanelDeps.overwrite` and `overwritePresetFromCurrent` are deleted;
     `presetStore.overwritePreset` **stays** (same-name saves still overwrite via `addPreset`).
- Pitfall: editing one line of `web/styles.css` with `Get-Content -Raw | Set-Content` **garbles all Chinese in the file** (PowerShell reads UTF-8 as ANSI).
  Use only the `edit`/`write` tools for such files.

---

## Session handover (keeping pool filters · 2026-09-22)

### User requirement

- "After filtering and dragging a general the filter state should be kept": filter Ngụy + cavalry → drag Trương Liêu into the team → still Ngụy + cavalry.

### Root cause and implementation (`web/teamEditor.ts`)

- **Root cause**: drag-in / swap / remove all `refresh()` and rebuild the team area (`renderTeamEditor` in `main.ts`; `refreshPool` in `damageLab.ts` for the lab),
  replacing the pool and its filter bar. Filters and search text were **local variables** in `renderHeroPool` and were lost with the nodes.
- **Implementation**: `poolFilter` (faction / troop type Sets) + `poolQuery` (search text) are now **module-level state** (like `poolShowOffline`);
  `renderHeroPool` restores `.filter-tag.on` and `input.value` on rebuild; `bindHeroFilter` gains optional `onReset`.
- **"Reset"** (`.hf-reset`) now **clears the whole pool view**: faction + troop type + search text (previously only the first two).
- The `openHeroPicker` dialog is **unaffected**: it opens with empty filters each time (local `sel`, no `onReset`).
- Exported `resetHeroPoolView()` clears that state (used by the reset button and for test isolation);
  `boot()` in `web/smoke.test.ts` calls it before each case.

### Tests

- New `tests/hero_pool_view.test.ts` (3, jsdom): filters survive re-render (same cards by id) / search text survives and intersects with filters / reset leaves nothing behind.
- `web/smoke.test.ts` +1 end-to-end: real `dragstart → dragover → drop` of Trương Liêu into red Đại doanh → chips still on, same grid;
  `beforeEach` of `tests/offline_pool.test.ts` / `tests/damage_lab_smoke.test.ts` calls `resetHeroPoolView()`.
- Full `npm test` **191 files / 1886 passed**; `npx tsc --noEmit` + `npx tsc -p web --noEmit` clean; engine and golden untouched.

---

## Session handover (slot info line + dummy team · 2026-09-22)

### User requirements

1. **Team slots**: between the "position + treasure" line and the skills, add "level + current troop type (chosen line traits in parentheses, e.g. Tật hành + Khó đoán)" (the user supplied an annotated screenshot).
2. **Damage test gains a dummy team**: set a preset as dummies → jump to the lab, the right-hand guard panel shows that team's details, and the 10 / 50 simulations work as usual.

### 1) Slot line "level · troop (traits)" (`web/teamEditor.ts` + `web/styles.css`)

- DOM: `.slot-meta` inside `.slot-main`, between `.hero-line` (treasure) and `.hero-skills`, e.g.
  `Lv.45 · Nỗ binh (Tề xạ + Địa lợi)` (`.sm-lv` / `.sm-sep` / `.sm-troop`; no parentheses without a secondary troop).
- Sources: `slot.level` / `slot.secondaryTroop ?? TYPE_NAME[hero.troopType]` / `slot.secondaryTraits`; the tooltip adds the line (`SECONDARY_TROOPS[troop].family`).
- **On landscape phones slots are art only** (landscape block in `web/mobile.css`): `.slot .slot-meta` must also be `display:none` or the text covers the art (guarded by a CSS assertion in smoke).
  ⚠️ `web/mobile.css` contains an old GBK comment (invalid UTF-8; the `read`/`edit` tools cannot open it) → insert at **byte level with Buffer**
  (temporary .mjs: `readFileSync` → `Buffer.indexOf(anchor)` → `Buffer.concat` → `writeFileSync`, then delete it; `git diff --numstat` should show 1 added line).
  Never use PowerShell to read / write it (garbles all Chinese).

### 2) Dummy team (`web/damageLab.ts` / `web/presetPanel.ts` / `web/main.ts`)

- **Entry**: "set as dummy team" in preset details (only if `deps.useAsDummy` exists) → `usePresetAsDummy` in `main.ts` = `setDummyPreset(preset)` + `enterLab()`.
- **Lab right column** (`#guard-panel`): the guard stat form by default; with a dummy team it shows `#number + preset name + three generals + back to guards`.
  The details **reuse `slotDetailHtml` from the preset panel (now exported)** with the same `.pd-slot` styles.
- Buttons there: "choose dummy team" / "change" → `mountDamageLab({ onPickDummy })` (injected by `main.ts`, reuses the preset panel with `dummyMode:true`).
- **Battle**: module state `dummyTeam` (a `cloneSlots` deep copy: later preset edits do not affect it; kept across lab re-entry until "back to guards") →
  the enemy in `runOne` = `buildDummyTeam()` (Đại doanh / Trung quân / Tiên phong, morale 120) or `buildGuardTeam()`; `collectMyTeam` and dummies share `buildTeamFromSlots()`.
  Enemy labels all come from `enemyLabel()` (summary labels, statistics row, the collapsible block on the analysis page).
- **Also fixed**: `initApp` now resets `labRoot = null` / `labVisible = false`. After a repeated init the old lab root is detached from the document
  and the next `enterLab()` would mount onto a ghost node (blank page); exposed by running the full suite.

### Tests

- `tests/damage_lab_smoke.test.ts` +5 (`setDummyPreset(null)` in beforeEach): right column details + enemy = the preset's generals / 10 and 50 runs with the right label / back to guards / onPickDummy and "change" / snapshot isolation.
- `web/presetPanel.test.ts` +3: not rendered without useAsDummy, callback then close / dummyMode primary button / `slotDetailHtml` export contract.
- `web/smoke.test.ts` +2: the slot line (DOM position + sync with level / troop conversion + mobile.css rule) /
  preset → dummy team → lab details → 10 simulations → back to guards (end to end).
- Full `npm test` **191 files / 1896 passed**; `npx tsc --noEmit` + `npx tsc -p web --noEmit` clean; engine and golden untouched.

## Session handover ("win rate" button under reports · 2026-09-26)

### User requirement

- Report bar after "start simulation" on the main site: **remove "reuse team", add "win rate statistics"**. One click runs **200** fast battles and shows the probability of **win / draw / loss**.
- "Reuse team" **stays only in the report history** (`.hist-actions` in `openHistoryPanel` of `teamEditor.ts`, still calling `reuseTeamFromReport` in `main.ts`).

### Implementation (new `web/winRate.ts` + bottom bar in `web/main.ts` + `.wr-*` in `web/styles.css`)

- **Reuses L4's `judgeOutcome` (`web/battleSim.ts`, settled by the user 2026-09-22)**:
  ① a side's Đại doanh dies → win/loss from the engine (decapitation); ② 8 full rounds with both alive → compare remaining troops, higher wins, **draw only if exactly equal**.
  ⇒ "draw" in the panel = exact tie (usually 0%); the makeup of full-length battles is listed separately.
- **No side swap** at first (unlike L4): it measured this red / blue arrangement (superseded, see the next section). Seeds = `baseSeed + i`, with `baseSeed` from **this report**
  ⇒ repeating the statistics on one report gives identical results (base seed and sequence shown at the bottom).
- Each battle uses a shallow copy of the generals. `simulateWinRateAsync` `await`s every 25 battles to yield the main thread
  → progress bar first, then three rows (percentage + bar + count).
- The dialog uses the `.modal-mask` / `.modal` skeleton ⇒ × / close / overlay click / Android back (`closeTopOverlay`) all work; a double click opens only one.

### Tests

- `web/winRate.test.ts` (5): 200 by default / reproducible by seed + totals add up / full-length battles judged by troops (40 seeds aligned with hand-run `runBattle`) /
  async progress / dialog rendering (row probability = count÷N) + one layer only.
- `web/smoke.test.ts`: the bar has "win rate statistics" and no "reuse team"; click opens the 200-battle dialog, which closes.
- Full `npm test` **202 files / 2100 passed**; `npx tsc --noEmit` + `npx tsc -p web/tsconfig.json --noEmit` clean; engine and golden untouched.

## Session handover (split side bug + win-rate convention · 2026-09-26)

### User report

"Win rate statistics: I only swapped red and blue (dragged sides, no config change) and the two rates differ wildly (34.5% / 83.0%). Did it really run 200 battles?"

Conclusion: **it did run 200** (numbers are consistent: 69+131=200, 66+130+3+1=200; 0.2–0.4s matches; repeating on one report is identical),
but **the engine had a real bug**: results did not complement each other after swapping (the user's teams measured 92.5% + 31.5% = 124%).

### Root cause: `executeSplitAttack` compared against a fixed side for "same team as the target"

```ts
// Before (executeSplitAttack in src/engine/action.ts):
const targetTeam = primaryTarget.side === 'my' ? allies : enemies;   // ✗
// After:
const targetTeam = primaryTarget.side === unit.side ? allies : enemies; // ✓
```
`allies` / `enemies` are from the **caster's perspective** but the test hard-coded `'my'`: equivalent by luck when the caster is on my side;
when the caster is on the enemy side (blue), `targetTeam = allies` ⇒ **blue's split splashed its own teammates**.
Measured (Tư Mã Soái/Tư Mã Chiêu/Văn Ương vs Chúc Dung/Hoa Hùng/Tào Tháo, 200 battles, same seeds):

| | A as red | B as red | Sum | Mirrored per seed |
|---|---|---|---|---|
| Before | 92.5% | 31.5% | **124.0%** | 135/200 |
| After | 68.5% | 31.5% | **100.0%** | 200/200 |

- Regression: a case in `tests/split_basic_only.test.ts` (a blue unit's split must hit the target's team, never its own; verified in both directions: reverting the line fails it).
- **Golden unchanged** (no blue split in T1–T10); full run 202 files / **2102 passed**.

### Leftover: red bias in the speed tie-break (engine, not changed then)

`buildTurnOrder` / `buildPriorityOrder` used `[...myTeam, ...enemyTeam]` + a stable sort, so **red acted first at equal Tốc and position**.
Mirror teams measured 53.0% + 53.0% = **106.0%**; same generals with different points (equal Tốc) **103.0%**;
different teams (no ties) exactly 100.0%. → Removing it fully needs a random / neutral tie-break in the engine (moves golden). *(Done later, see `buildTurnOrderTieBreaks` above.)*

### Statistics fix: each seed is played once per side (L4 convention)

`web/winRate.ts`: `simulateWinRate(Async)` gains `swapSides` (default true).
Seed k plays 2 battles (ours on the left once, on the right once, results mapped back to our perspective), so:

- Swapping red and blue and recounting gives **complementary results (sum = 100%)**, as in L4;
- The tie-break bias above is removed from the statistics;
- Panel text shows the seed range and the complement note; `web/winRate.test.ts` +1 mirror-team case (6 total);
  the `web/smoke.test.ts` assertion changed accordingly.

### Report orientation: ours (red) left, enemy (blue) right (user 2026-09-26)

- The main report page (summary) and **history details** both pass `createBattleSummary(report, { myLeft: true })`
  (`renderBattleView` in `web/main.ts` / `renderDetail` in `web/teamEditor.ts`); the old default was blue left, red right, which the user called **reversed**.
- `web/battleSummary.ts`: `SummaryOpts` was **declared twice** (interface merging hid it) → one copy removed, comments updated;
  the default without the parameter is still blue left, and both the main site and the lab pass `myLeft: true`.
- Orientation assertions in `web/smoke.test.ts` (report and history cases): `.ss-title` order = ours, then enemy; left roster = our generals Đại doanh→Trung quân→Tiên phong.
- The statistics page and the detail banner already put our side first; unchanged.

### The same general on both teams (user 2026-09-26)

- **Team rule**: the old "globally unique" rule is removed. One pool card can be dragged to both red and blue without stealing from each other
  (`onPickHero` in `web/main.ts` only enforces **uniqueness within a team**). Within a team a general still cannot repeat: dragging a pool card into a team that already has it → the old slot moves;
  dragging **across teams** into an empty slot when the target team has the same general → blocked with a message (new check in `onMoveSlot`).
- **Swapping the same general**: if both teams field one, dragging the two slots onto each other swaps the whole configuration (level / points / skills / treasure).
- **Fielding presets**: `applyPresetToSide` no longer clears the same general on the other side.
- **Engine dedupe**: `general.id` is the unit identity everywhere, so equal ids on both sides would mix (A hits A / merged statistics / distance 0).
  `runBattle` starts with `ensureUniqueUnitIds`: first occurrence (red → blue) keeps its id, copies become `id#2`, `#3`…,
  and the original id goes to `General.heroId`; **returned unchanged without duplicates** (golden byte-identical). The display layer always uses `heroIdOf(g)` from `web/heroes.ts`.
- **Reports / batch simulation**: `battleSummary` / `battleView` / `damageLab` / `main.generalToSlot` use `heroIdOf`;
  `runOne/runBatch(Async)` in `web/battleSim.ts` fix unique ids before swapping sides (or myIds ownership flips).
- **Tests**: `tests/mirror_units.test.ts` (5: dedupe unit + mirror events / statistics + pre-deduped control + idempotence);
  4 added / rewritten in `web/smoke.test.ts`; 1 mirror-id swap case in `tests/battle_sim.test.ts`. Full 203 files / 2113 passed, golden unchanged.

## Session handover (win rate: four outcomes + loss ratio · 2026-11-06; preceded by the three outcomes of 2026-09-27)

### User rules (changed 2026-11-06, do not implement the old ones)

- **Four exclusive outcomes**: **victory** = win by decapitation; **advantage draw** = full length with more troops left **+ exact tie** (explicitly chosen by the user);
  **disadvantage draw** = full length with fewer troops; **defeat** = loss by decapitation.
  Counts add up to the total (default 200) and percentages to 100%; decapitation wins / losses and full-length counts stay as a footnote.
- **Loss ratio** (new): per battle = our dead ÷ enemy dead, **`totalDead` only** (`finalMyDead` / `finalEnemyDead`),
  excluding wounded and remaining troops. Over N battles it is the **arithmetic mean of per-battle ratios** (explicitly not the ratio of totals).
  Battles with a zero denominator are skipped and counted in `deathRatioSkipped`; if all are skipped `deathRatio = null` (shown as —, never NaN / Infinity).
- **Swapped battles**: `final*Dead` is from the left / right perspective and must be mapped back to ours (`mapDeaths`), as with `leftTroops/rightTroops`, or half the battles are inverted.
- **Hard constraint**: `PlayedBattle.bucket` stays `win | draw | loss` (shared by `poolMatchup` / `templateSearch` / `advisor/*`);
  the four outcomes exist only in `winRate.ts` statistics and display.

### Implementation (`web/winRate.ts` + `web/main.ts` + `web/styles.css` + `web/mobile-ui.css`)

- `WinRateStats` gains `victory / edgeDraw / deficitDraw / defeat` (+ `*Rate`) and
  `deathRatio / deathRatioSkipped / deathRatioSamples / meanMyDead / meanEnemyDead`;
  `simulateWinRate` / `simulateWinRateSample` / `simulateWinRateAsync` share `absorbPlay` + `finalize`, so numbers always agree.
- Mapping: `victory = decapWin`, `edgeDraw = advDraw + evenDraw`, `deficitDraw = disadvDraw`, `defeat = decapLoss`;
  old buckets unchanged: `win = decapWin + advDraw`, `draw = disadvDraw + evenDraw`, `loss = decapLoss`, `capped = advDraw + disadvDraw + evenDraw`.
- Card: four rows (name + percentage + bar + count) + loss ratio (two decimals + mean dead);
  colours: victory / advantage draw = gold (bright / dark), disadvantage draw / defeat = dark red (striped / solid);
  long rules go into `<details>` (open on desktop, collapsed on mobile); the button title lists the four outcomes.
- History (abolished): from 2026-09-27 to 2026-11-06 it showed three outcomes, "win = decapitation + advantage draw; draw = disadvantage + exact tie; loss = decapitation loss",
  without a loss ratio.

### Tests (`web/winRate.test.ts`)

- Hand-made sample: one decapitation win + one advantage + one exact tie + one disadvantage + one loss → **1 / 2 / 1 / 1**, sum 5.
- Identities: `decapWin + advDraw = win`, `decapLoss = loss`, `disadvDraw + evenDraw = draw`, `advDraw + disadvDraw + evenDraw = capped`.
- Loss ratio: (20, 80) → 0.25; zero denominators skipped; `(1,2) + (1,10)` → 0.3 ≠ 2/12 (proves a per-battle mean); all skipped → null and "—".
- Swap: `mapDeaths` symmetry + `playOne` aligned with `runBattle`'s `final*Dead` on each side (swapped / not).
- 200 battles: `simulateWinRate` equals `simulateWinRateSample`; reproducible by seed.

### ⚠️ The L4 batch simulation page is unchanged

`judgeOutcome` in `web/battleSim.ts` still compares troops after full length, higher wins (locked by `tests/battle_sim.test.ts`). Only the main site's win-rate panel changed.
Unifying them is a separate rule change (L4's wins stay, the draw / loss split changes).

### Verification

- `npx vitest run web/winRate.test.ts` (6) / `web/smoke.test.ts` (43) / `tests/battle_sim.test.ts` (13) green;
  `npx tsc --noEmit` + `npx tsc -p web/tsconfig.json --noEmit` clean;
- Full `npm test` **211 files / 2225 passed** (engine and golden untouched).

## Session handover (L2 damage expectation model = real-engine simulation · 2026-09-28)

### User rules (do not ask again)

- **L2 is a damage expectation model**: "which skills give this team the highest expected damage". **Winning / win rate / troop advantage belong to L4, not L2.**
- **Requirement 1: the targets are only 3 non-retaliating dummies**: **no skills, no basic attacks**, they only take hits; our DoTs / delayed damage on them settle as usual.
- **Requirement 2: skills the user specified stay as they are**. Matching = whole-team skill combinations on a **damage leaderboard** → the **top 32 of the coarse screen (distinct skill sets) go to the final** → **≥20 battles** each, then ranked.
- **Coarse-screen two empty slots as pairs** (added 2026-09-28): evaluate **pairs**, not each slot alone.
  Boost skills such as Thế Đánh (`jishi`) only pay off with **full slots** and would be cut by single-slot scores. Method: one round of single slots gives partner baselines (top `pairCarriers`=10),
  then baselines × all candidates as pairs; each general keeps its top `unitKeep` (default 32) options (two-slot generals keep up to 3 singles as an outlet).
  Measured: with Thái Sử Từ (slots 2 and 3 cleared from [main, Liên Chiến (`lianzhan`), Kích Kỳ Hậu (`jiji_qihou`)]), **Thế Đánh is in 5 of the top ten pairs** (with Xông Pha (`yiji_dangqian`) / Tiên Thủ (`xiansheng_duoren`) / Phượng Nghi Đình (`fengyiting`) / Thiết Kim Qua (`tieji_jinge`) / Kích Cường Công (`zheji_qianggong`)).
- **Ranking = expected damage of the core generals** (final 2026-09-28, **not total team damage**): several cores allowed (summed); the default is automatic
  (main skill has enemy damage segments / DoT and the highest Công + Mưu), overridable per slot on the page. Team total is a reference column only.
- **Generals taking part** (like L3's `unitIdxs`): tick which generals are searched; default = the automatic core. The others' skills are never touched.
- All thresholds configurable: coarse **3** battles, final **20** (below 20 raised to 20), **32** finalists, 10 pair baselines, 32 kept per general, 1000 combinations at most.

### Why core-general damage (diagnostic data; do not go back to team total)

Differences in **team total** when the same skill is placed on different generals (12 battles per cell, dummies): Kế Hiểm Gần Xa (`jixian_yuanjin`) **0.0%**, Ban Thưởng (`dashang_sanjun`) 1.8%, Phương Trận (`changbing_fangzhen`) 4.8%,
Xông Pha (`yiji_dangqian`) 4.5%, Tam Thuật Kì Mưu (`sanshu_qimou`) 11.7%. Support skills do not depend on the caster's stats → team total cannot tell who should carry them → many exact ties
→ DFS picks one by order → "the carry gets support skills, the support gets damage skills". Team total even rewards giving damage skills to whoever best boosts the team:
Tam Thuật Kì Mưu on Tào Thực 41,083 > Lục Kháng 38,683 > the actual carry Thái Sử Từ 36,259.
Same search (`--match 0,1,2`): by team total the best is Thái Sử Từ·Trừ ác phải tận gốc (`chue_wujin`) + Tào Thực·Kế Hiểm Gần Xa + Lục Kháng·Hiểu Rõ (`zhiji_zhibi`) (the core carries support);
by core damage it is Thái Sử Từ·Kế Hiểm Gần Xa + Tào Thực·Hiểu Rõ + Lục Kháng·Tam Thuật Kì Mưu (the core carries damage), with almost equal totals (82,430 vs 82,358).

### Engine side (new, off by default → golden untouched)

| Location | Content |
|---|---|
| `src/engine/types.ts` | `BattleConfig.inertSides?: Side[]` (dummy side) + `UnitState.inert?` |
| `src/engine/combat.ts` | `toUnitStates(..., inert)`; dummies skip battle_start passives / type-1 commands in preparation |
| `src/engine/action.ts` | the confusion exit in `actUnit` is now `unit.inert \|\| hasStatus(unit,'confusion')` → blocks only **actives + basic attacks + pursuits**; passives / commands / **DoT** / delayed damage "before the target's next action" still settle (or our own DoTs and Hiểm Trở (`daoxing_xianzu`) could not be measured) |

`tests/training_dummy.test.ts` (5): no retaliation (we lose 0 troops, no damage events from dummies) / unchanged when off / our DoTs tick / troop cap.

### Web side (L2 simulation)

| File | Role |
|---|---|
| `web/simExpectation.ts` (new) | Three-stage runner: `simSlots` (fills empty slots only + `matchUnits` filter) / `candidateSkills` / **`autoCoreUnits`** / `legalCombos` (DFS, team-wide uniqueness + full fallback) / `simExpectationSteps` (generator, **yields once per real battle**) / `runSimExpectation(Async)` / `estimateBattles` / `dummyTeamFromEnemy`; **sort key = core damage** (`coreDamageOf` / `coreFirst3Of`) |
| `web/simExpectView.ts` (new) | Pure HTML: parameter bar + **participating / core pickers** + progress + ① per-slot screen ② combination leaderboard ③ final ranking ④ notes |
| `web/roundModelView.ts` + `.css` | Wires the simulation section (parameters + pickers + progress + results + "outdated" mark after config changes); pickers rebuild when empty slots change, and the **run button uses event delegation** (it survives rebuilds); dummies are the only opponents, so **`web/identifiedTeams.ts` is deleted** |
| `web/battleSim.ts` | `SimEnv.inertSides` (our perspective, flipped by `runOne` with the sides) + `RunRaw.myDamageByRound` / `perUnitDamageByRound` / `perSkillMine` / `myFinalTroops` / `enemyFinalTroops` (existing L4 fields and rules untouched) |
| `web/teamConfig.ts` / `web/battleSimView.ts` | `generalsOf` (ViewCfg → `General[]`) moved to the shared layer, re-exported by battleSimView |
| `web/assets.ts` | `asset()` uses `import.meta.env?.BASE_URL ?? '/'`; otherwise a tsx script importing `web/heroes.ts` throws `BASE_URL of undefined` |
| `scripts/sim_expectation.mts` (new) | Same logic offline → `docs/L2模拟期望测评报告.md` |

### Two measured pitfalls

- **Equivalent permutations flood the leaderboard**: swapping generals / slots often gives **identical** results (8 of the top 10 were rearrangements of 2–3 skill sets) →
  finalists are the top `coarseTop` by **distinct skill set**, keeping the best arrangement; others get `duplicateOf` (shown as "same set as rank N").
- **Dummy troops cap the damage**: the formula ignores target troops except for `Math.min(damage, remaining troops)` → too few troops lowers the expectation
  (3×30000 was hit to exactly 90,000) → the default is **150000 each**, and results report `wipedRuns` / `wipedCombos` as a self-check.

### Real run (script defaults = only the core general's two learnable slots, as pairs)

Automatic core = **Lục Kháng** → slots 2+3 as pairs: **8062 battles / 57s**; 2218 pairs → **32** finalists (20 battles each);
winner **Lục Kháng · Khốn Quân (`weiya_kunjun`) + Kế Hiểm Gần Xa (`jixian_yuanjin`)** (core expectation 26,500 ±1,675, team total 74,636); the 3-battle screen agreed with the final order 73%; no combination emptied the dummies;
the player's original (Thanh Nang (`qingnang_miyao`) + Thừa Cơ (`hunshui_moyu`)) did not reach the top ten.
Another (Thái Sử Từ two slots + `--core 0`): **Thế Đánh (`jishi`)** is in 5 of the top ten pairs, which is why pairs are needed to see boost skills.
Comparison (all three searched): team total gives the core support (Lục Kháng·Hiểu Rõ (`zhiji_zhibi`)); core damage gives the core damage (Lục Kháng·Tam Thuật Kì Mưu (`sanshu_qimou`)), with almost equal totals (82,430 vs 82,358).

### Tests and verification

- New `tests/sim_expectation.test.ts` (**37**): fills empty slots only / excludes skills in use / 3rd cell of `[main, learnable, learnable]` is matchable /
  configurable thresholds (final raised to 20) / **two-slot generals evaluated as pairs (every candidate appears as a partner, singles limited)** / leaderboard +
  **dedupe by skill set** + `maxCombos` cut / **core invariants (`mean` = core damage, all cores = team total, `meanTotal` reference only)** /
  **`matchUnits` searches ticked generals only** / reproducible by seed / statistics invariants / **dummies never retaliate (also when swapped)** / cap warning / progress events /
  view HTML / **page end to end**.
- `npx tsc --noEmit` + `npx tsc -p web/tsconfig.json --noEmit` clean; full `npm test` **217 files / 2305 passed**, golden unchanged.
- Dev server: `/round-model.html` 200; `/web/simExpectation.ts` is transformed correctly by Vite (the page uses the same logic).
- Also fixed an unrelated false failure in full runs: the traits case in `tests/team_scan.test.ts` (`initHeroDB()` falls back slowly here and exceeds the default 5s under load).
  Stashing the changes proved it **existed before**; that case now has 20s.

### Deliberately not done

- L3 optimiser untouched (beam search still uses the analytic cost function); L2's analytic model stays as a comparison column.
- Skills wrongly cut by the 3-battle screen are not rerun after the final (raise `slotKeep` / `maxCombos` instead).
- Only one dummy template; several targets (an opponent pool) are left for later.

---

## Statistics ownership and sub-skill labels for chained skills (2026-10-23, after the Vương Doãn / Nội Hân Thế Trạch reports)

User (translated): "Some skills containing sub-skills do not count kills. For Vương Doãn's main skill, Nội Hân Thế Trạch (`heneishize`) and others,
**count their damage the way Lưu Tú's report does**, and label the sub-skill in the detailed report".

- **Single convention = the one used by Quang Vũ Trung Hưng (`guangwu_zhongxing`)**: damage / casts / recovery of sub-skills count under the **parent skill** (`skillId` / `skillName` =
  parent), and the sub-skill name is stored in `subSkill` (rendered as 【Liên Hoàn Kế·Phạt Mưu (`famou`)】 (`lianhuanji`) on cast lines and a 〈Phạt Mưu〉 prefix on damage lines).
  Reason: `columnOrder(g)` in `web/battleSummary.ts` builds columns only from **skills the general carries**, and `skillRowHtml` matches exactly with
  `stats.skills.find(x => x.skillId === c.skillId)` → events under the sub-skill id leave the main skill's cell at 0 forever.
- **No sub→parent mapping in stats**: Lạc Lôi (`luolei`) belongs to both Liên Hoàn Kế and Nội Hân Thế Trạch, so it is inherently ambiguous; ownership must be set at the engine event level.
- **Do not pass the whole parent skill to `executeSkillOutputs`**: its `range` (Liên Hoàn Kế 4 / Nội Hân Thế Trạch 4) differs from the sub-skill's and
  would change targeting. Use `asSubSkillOf(parent, ref)` from `src/engine/subSkill.ts` (overrides only `id` / `name`;
  `range` / `output` / `type` stay).
- **Two helpers (`src/engine/subSkill.ts`)**:
  - `asSubSkillOf<T extends Skill>(parent: Skill, ref: T): T`;
  - `labelSubSkillEvents(ctx, evStart, parent, label)`: sets `subSkill` on events added **within the settlement window**,
    only for `damage` / `split_damage` / `dot_tick` / `heal` / `status_inflicted` whose `ev.skillId` equals the parent;
    `status_inflicted.detail` changes 【parent】 to 【parent·sub】. An existing `ev.subSkill` is not overwritten.
- **DoTs depend on this**: Nội Hân Thế Trạch's Hỏa Tư (`huoozi`) / Độc Tuyền (`duquan`) tick **after** being applied, outside the settlement window,
  so the event window cannot label them → the status's `sourceSkillId` must be the parent at creation (the DoT branch of `executeSkillOutputs` writes `skill.id`).
- **`skill_cast` / `skill_target` also use the parent + `subSkill`** (optional field in `types.ts`), or the report would not show which sub-skill was cast.
- **Từ Lâm's (`qixu_rulin`) (Tư Mã Ý (Tấn) h807) adjacent hits = package mechanism 546 〈Tru diệt〉**: damage events from `triggerStrategyAdjacentBonus`
  carry `subSkill: '诛杀'`, so the detailed report distinguishes them at a glance;
  statistics still count under 【Từ Lâm】 (`skillId` unchanged).
- **Regression**: `tests/chain_subskill_stats.test.ts` (7: Liên Hoàn Kế ownership / skill_cast under the parent / non-zero statistics without a sub-skill row /
  labels in the text report; `sourceSkillId` of Nội Hân Thế Trạch's DoTs; Từ Lâm's label + equal statistics + text report).
- **End-to-end evidence** (repeatable): `npx tsx scripts/_gen_chain_record.mts` (real-engine record with all three) →
  `node scripts/_shot_chain_labels.mjs http://127.0.0.1:5173/` (headless Chrome + CDP: open history → statistics assertions
  Liên Hoàn Kế 3 casts · 1,357 / Nội Hân Thế Trạch 9 · 5,388 / Từ Lâm 1 · 7,530;
  details collect `.dmg-sub` per round = Phạt Mưu / Mê Trận (`mizhen`) / Hỏa Tư / Vỡ Đê (`kuidi`) / Tru diệt; screenshots in
  `docs/逆向对拍/baseline/chain-stats.png` / `chain-detail-r{3..6}.png`).
- **Golden unaffected**: only `subSkill` is added, and **none of the chained skills touched (Liên Hoàn Kế / Nội Hân Thế Trạch) nor
  Từ Lâm are in fixtures T1–T10** (event-level diff: golden differences come only from another 2026-10-23 change,
  the `damageRate` field).

### Mưu DoTs count as Mưu skills, and their ticks splash (2026-10-25, settled after three user reports)

User (translated): "1. Some Mưu DoT skills have no direct Mưu damage tag, so 'skills that deal Mưu damage…' effects do not trigger,
e.g. Bàng Thống gets nothing from the affix Tính Toán; also check Lo Trước Tính Sau (`weiyu_choumou`). 2. A Mưu DoT's damage is fixed once the target is chosen…
3. Mưu DoT damage does not trigger XP Tư Mã Ý's 〈Tru diệt〉".

- **Rule (user decision, do not ask again)**: **DoT freezing stays exactly as it is**: "a DoT uses the caster's troops and Mưu when applied,
  and later troop changes do not affect it". Report ② is **by design, not a defect** (the "damage decreased by
  81%" line was baked into `DotStoredDamage` at application). Only the **classification and splash** of ①③ were fixed.
- **Single source of truth**: `STRATEGY_DOT_TYPES = ['panic','burning','sorcery','curse','ignite']` in `src/engine/action.ts`
  + `hasStrategyDotStatus(status | status[])` (defined before `isDamageClassSkill`, used in three places):
  - `isStrategyClassSkill` adds `o.kind === 'inflict_status' && hasStrategyDotStatus(o.status)` → pure DoT skills
    (Bàng Thống's 【Mật Mưu】 (`mimou_dingshu`) has only `inflict_status`) are Mưu skills ⇒ the `trigger_boost` with `strategySkillsOnly` from 【Tính Toán】
    is no longer skipped (red Tính Toán 15: 35%→50%);
  - `hasStrategyDamageInValue` (drill-down of `skillCanDealStrategyDamage`) does the same → pure DoTs nested in
    `random_pick / chance_group / conditional` also trigger 【Lo Trước Tính Sau】's `recastBy`;
  - `isStrategySettleOutput` reuses `hasStrategyDotStatus` (`STRATEGY_SETTLE_DOT_TYPES` deleted to avoid two lists drifting).
  ⚠️ **`unrest` is not included** (physical DoT, uses Công / Thủ); do not add it for tidiness.
- **Ticks trigger 〈Tru diệt〉**: new `triggerStrategyAdjacentBonusOnDot(ctx, unit, dot, src, actual)` is called after `applyDamage(...)`
  on **both damage paths** of `dealDotDamage` (stored / live fallback) ⇒
  every Mưu DoT tick goes through `triggerStrategyAdjacentBonus(ctx, src, unit, dot.rate)` and adjacent targets take the splash
  (`subSkill: '诛杀'`, counted under 【Từ Lâm】 (`qixu_rulin`)). Guards: skip if `actual <= 0` / `dot.type === 'unrest'` / `!src?.alive`.
  After the caster dies there is no new splash, but the DoT itself continues at its frozen value.
- **Regression**: `tests/dot_strategy_trigger.test.ts` (9: data premise / Tính Toán 35%→50% + two counter-examples proving the rule was not loosened
  (still 35% without the treasure, still 35% for physical skills) / nested burning triggers Lo Trước Tính Sau / 2 panic ticks × 2 adjacent = 4 splashes /
  equal statistics / unrest does not trigger / no splash after the caster dies / no effect without the aura).
- **Golden unchanged** (full run): no "pure DoT skill + Tính Toán" combination in T1–T10; 136 files / 1229 cases green, snapshot byte-identical.

### Thẩm Thời Định Kế's "special debuffs" include six kinds of sustained damage (2026-10-26, settled after a user report)

User (translated): "With Bàng Thống and Trình Dục in one team, Trình Dục's boost is not applied before Bàng Thống applies a DoT, so the DoT does not get the boost from
Trình Dục's skill" (Thẩm Thời Định Kế, id `shenshi_dingji`, XP Trình Dục h787).

- **The cause was the list, not the order**: the top of `inflictStatusCore` (`src/engine/action.ts`) already ran
  `triggerSpecialDebuffBefore` **before** freezing DoTs, and `damageBoosts(caused × taken)` in `computeDotTickDamage`
  could already read the +30% taken. What was missing:
  `SPECIAL_DEBUFF_TYPES` (`src/engine/action.ts:4143` onward) listed only
  taunt / siege / the four controls ⇒ DoTs never rolled at all.
- **Current rule (user decision)**: the list is
  `['taunt','siege','confusion','rampage','cowardice','hesitation'] + ['panic','burning','sorcery','curse','ignite','unrest']`.
  DoTs **must** be included: their damage is frozen the moment they land, so judging one step later can never apply. This is a hard constraint.
  ⚠️ `unrest` **is in this list** (it is a debuff being applied);
  that **does not contradict** the previous section, where `STRATEGY_DOT_TYPES` excludes it (Mưu vs physical). Do not align the two.
- **Not included**: numeric buffs / reductions (`damage_reduce`, `damage_boost`); targets on our own side do not trigger it either
  (the direction is "an enemy unit receives").
- **Regression**: `tests/shenshi_dingji_dot.test.ts` (5: the roll happens + `rate` 0.3 + the frozen `modifiers.taken`
  names `shenshi_dingji` + more damage than without Trình Dục / a failed roll gives nothing / each of the six DoTs rolls once / allies and `damage_reduce`
  do not trigger + the original kinds unchanged / Mật Mưu's (`mimou_dingshu`) panic+curse roll once each).
- **Golden unchanged** (Trình Dục is delisted via `OFFLINE_MAIN_SKILLS`, not in T1–T10): 137 files / 1234 cases green.
