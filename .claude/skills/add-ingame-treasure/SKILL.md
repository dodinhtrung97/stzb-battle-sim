---
name: add-ingame-treasure
description: Add a new in-game treasure (宝物 / 稀世 gear) or a new forging affix (锻造词条) from operator-provided data and images. Covers the source JSON, generated data, engine mechanics, Vietnamese localisation, portrait/icon assets and the test counts that must move with it. Use when the operator says a new treasure or affix was introduced, or supplies a treasure's three stable affixes, its six-affix pool and images.
---

# Add In-game Treasure

Use this skill when a new treasure (宝物) is introduced, or a new forging affix (锻造词条) appears that the data does not yet have. For translating names and affix text that already exist, use `enhance-treasure-translation` instead.

## Operator input

Ask for everything in the checklist below before editing anything. Do not guess missing fields.

### Required for a new treasure

1. **Game id** (e.g. `1136`). Treat it as the key in `TREASURE_VI` and in the source JSON.
2. **Chinese name** and **quality** (`稀世` for the combat set; other qualities are not combat gear).
3. **Type**: one of 刀 / 剑 / 长兵 / 弓 / 扇 / 其他.
4. **Three stable affixes** (自带特效), in slot order 1, 2, 3, with:
   - the Chinese effect name (e.g. `坚忍`);
   - the official description with the value for the current enhancement increment (e.g. `受到的主动战法伤害降低1.0%`).
   Slots 1 and 2 scale with enhancement; slot 3 is fixed. If a name's meaning changes per treasure (e.g. 英才 attribute pair), say which stats it affects.
5. **Affix pool**: the six (or seven) choosable forging affixes, by Chinese name, in the order the client shows them.
6. **Pool group**: either an existing group number (1–12; 12 is 内政, never a combat pool) or a **new group**. Confirm which. Do not infer a group from the names alone.
7. **Images**:
   - portrait: `public/gears/gear_{id}.jpg` (150×240);
   - icon: `public/gears/gear_{id}_s.jpg` (100×100).
   If the official CDN has them, `node scripts/download_gears.mjs` fetches both. Otherwise the operator must supply the two files.
8. **Vietnamese**: treasure name, each affix's Vietnamese name and description, and whether the names are provisional.

### Required for a new affix (inside a pool)

- Chinese name (or a snake_case key when the name is not known; record it and tell the operator).
- Official description with the roll range as `#min~max#` (e.g. `攻击属性提高#5%~15%#`). If the affix stacks, use `可叠加`.
- The **mechanic**: which engine effect it means. If the existing mechanics cannot express it, stop and report that engine work is needed before the affix can take effect.
- **Engine gate (hard stop).** Every affix that can appear in a pool must have an engine landing point. Data and translation alone do not make an affix take effect. `tests/treasure_affix_coverage.test.ts` fails for any affix in `AFFIXES` without one (`hasAffixMechanic` in `src/engine/treasure.ts`). Before writing any data, decide which landing point the affix uses (see Procedure step 2). If none fits and the operator has not approved `PENDING` or new engine work, stop.
- Colour hint tiers (`blueMax`, `pinkMin`, `pinkMax`, `red`). If the operator gives none, pick tiers that fit the roll range (accepted practice in this project; say so in the summary).

### Mandatory questions (always ask; record an explicit answer, including "none")

Ask every item below, even when the operator did not mention it. Do not assume "none" from silence.

1. **Display metadata**: the `obtain` and `condition` text and the flavour `desc`, if the picker should show them. Ask for the exact Chinese or Vietnamese wording.
2. **Holder restrictions**: is the treasure **gender-restricted** (e.g. 矜节, 阵舞 need a female holder) or does it have a **cost/size or other condition** the engine must check? If yes, which engine hook checks it?
3. **Per-treasure overrides**: does any stable affix mean something different on this treasure than the same-named affix elsewhere? Each such case goes in `OVERRIDES` as `id:slot`.
4. **Data source**: official site snapshot (`fetch_gear_data.mjs`) or client hot update (`import_gear_20261104.mjs`)? Hot-update treasures have no pool in the snapshot, so the pool must be given explicitly.
5. **Hint tiers** for every new affix: operator-supplied values, or pick tiers that fit the roll range (accepted here; say so in the report).
6. **Test counts**: the treasure count, affix count and unique-name count are hard-coded in `tests/treasure_data.test.ts` and related files. Ask whether to update them by hand (as in the procedure) or to change those tests to derive the counts from the source JSON first.

## Source of truth

| Data | File | Rule |
|---|---|---|
| Source treasure + pool | `dateyuan/宝物数据.json` | Edit here. Add to `treasures` and, for a new group, to `affixGroups`. |
| Generated data | `src/data/treasures.ts` | Never hand-edit. Regenerate with `node scripts/gen_treasure_data.mjs`. |
| Engine mechanics | `src/engine/treasure.ts` | `MECHANICS[name]` for a name everywhere; `OVERRIDES['id:slot']` when the meaning changes by treasure. |
| Vietnamese | `src/localization/treasures.ts` | `TREASURE_VI`, `AFFIX_VI`, `AFFIX_DESC_VI`. |
| Status labels | `src/localization/status_effects.ts`, `src/engine/diagnosis.ts` | Only for a **new engine status type**. |
| Assets | `public/gears/` | `gear_{id}.jpg`, `gear_{id}_s.jpg`. |

## Procedure

1. **Check what exists.** Search `dateyuan/宝物数据.json` and `src/data/treasures.ts` for the treasure id, the Chinese name and each affix name. Duplicate ids or names are a hard stop.
2. **Check the engine.** For each stable affix and new affix, find its landing point in `src/engine/treasure.ts`:
   - `MECHANICS[name]`: the default for a name everywhere (stat, damage filter, status-producing effect).
   - `OVERRIDES['id:slot']` for a stable effect whose meaning changes by treasure, or `OVERRIDES['affix:name']` for an affix whose meaning changes.
   - `ROUND_START_HOOKS[name]`: anything that acts on a round window or on a per-round condition. Examples: 清毅, 善谋, 藏锋. These produce no lasting status; they run from `triggerTreasureRoundStart`.
   - `PENDING[name]`: only with the operator's explicit approval. The guard test fails for an unapproved entry.

   If the affix needs behaviour that no landing point covers (a combat-time check, a new tracked field, a new status type), the work is **engine work**, not data work. Write the mechanic first, then the data. Engine work for combat-time behaviour usually follows this pattern:
   - Track per-unit state on `CombatContext` as an optional field declared in the `CombatContext` interface (`src/engine/action.ts`) and initialise it lazily with `ctx.x ??= new Map()`. Precedent: `basicAttackRounds` / `armedBasicIgnore` (藏锋).
   - Record the state where the action happens (e.g. in `dealAttack`) and consume it where the value is used. Keep the default path unchanged when the field is empty.
   - Arm or reset per-round state in a round-start hook so it covers exactly one round.
3. **Source JSON.** Add the treasure record to `treasures` with `id`, `name`, `quality`, `type`, `skillName` (`；`-separated), `skillDesc` (matching `；`-separated descriptions), `featureGroup`, `affixPool`, `source`. For a new group, add to `affixGroups` with `groupId`, `affixCount`, `affixes` (`name` + `desc`), and bump `stats.affixGroups`. For a new affix, add it to a group's `affixes` with its `desc`.
   - Edit with the Edit tool. Do not rewrite the whole file with `JSON.stringify`, which reformats it.
   - Validate with `JSON.parse` after editing.
4. **Regenerate.** `node scripts/gen_treasure_data.mjs`. Warnings to act on:
   - `缺少档位提示的词条` → add `HINTS` in the generator.
   - Parse errors on `#min~max#` → fix the source `desc`.
5. **Engine.** Add the mechanic to `MECHANICS` / `OVERRIDES` / `ROUND_START_HOOKS`. New engine status types need the `types.ts` unions, the `action.ts` creation/handler lists, and labels in `status_effects.ts` and `diagnosis.ts`. Run `npx tsc --noEmit`.
   - **Mechanism contract test (required for any new hook or combat-time change).** Add `tests/treasure_<mechanic>.test.ts` with:
     - a state-machine test (arm, skip, reset) on the hook and `ctx` fields;
     - an end-to-end test through `actUnit` (or `runBattle`) that compares the same seed with and without the mechanic. The seed keeps RNG consumption identical, so the difference is the mechanic alone. Precedent: `tests/treasure_tang_phong.test.ts`.
     - Assert the effect direction (higher or lower) and that the state is consumed.
   - Do not check only the status table; a hook that never fires passes that check.
   - Check the hook is reachable: hooks run only from the call sites in `combat.ts` (round start) or `action.ts`. Confirm the call site exists before trusting the test.
6. **Localisation.** Add `TREASURE_VI[id]`, `AFFIX_VI[name]`, `AFFIX_DESC_VI[name]`. Use the same provisional rule as `enhance-treasure-translation`. Do not set `OFFICIAL_*` unless confirmed.
7. **Assets.** Run `node scripts/download_gears.mjs` if the official CDN has the images, or copy the operator's two files into `public/gears/`. Verify both exist.
8. **Tests.**
   - Run `npx vitest run tests/treasure_affix_coverage.test.ts`. It must pass; a failure names the affixes that have no engine landing point.
   - Update the hard-coded numbers in:
   - `tests/treasure_data.test.ts`: raw treasure count, `TREASURES` length, affix count, unique-name count, group-13-style exceptions, and any `HOT_POOLS_SUPPLIED` entry for a client-hot treasure.
   - `tests/treasure_20261104.test.ts`: `TREASURES_BY_ID` length.
   - `tests/treasure_effects.test.ts`: the `PENDING` text (`43 条 … 36 条`) if the counts moved.
   Then run `npx vitest run tests/treasure_data.test.ts tests/treasure_20261104.test.ts tests/treasure_effects.test.ts tests/treasure_mechanics.test.ts`.
9. **Type-check and full suite.** `npx tsc --noEmit`, `npx tsc -p web/tsconfig.json --noEmit`, then `npx vitest run`.
   - Compare the failing set with the baseline below. Failures outside it are yours to explain before reporting success.
   - Baseline at `f59737b` (2026-12-31, clean HEAD, not caused by treasure work): `baijia`, `baijia_loadout`, `control_spread_ui`, `golden`, `hero_pool_view`, `mouyi_hongtu`, `report_coverage`, `strategy_flux`, `weiyu_render`. Re-check it before relying on it. Do not report `golden` as byte-identical while it is in the baseline.
10. **Report.** List what changed by file, separating **engine changes** (mechanic, hook, ctx field, tests) from **data changes**. Give the assumptions you made (group choice, hint tiers, Chinese wording, units, timing semantics of new mechanics) and anything still missing.

## Stop and ask when

- The game id, name or affix name already exists with different data.
- The pool group is not given and cannot be read from the source.
- An affix or stable effect has no engine landing point (see the engine gate).
- The mechanic needs combat-time behaviour that no existing hook covers, and the operator has not approved the engine work.
- A roll range is missing from a new affix.
- Assets are missing and the CDN download fails.

Do not commit or push unless the operator asks.

## Notes

- A treasure's pool must be a valid group's `affixPool` for official treasures. Client-hot treasures may carry an explicit pool that matches no group only when the operator has confirmed it (as with 镂影, group 13).
- Affixes are shared across treasures by Chinese name. Translate each affix once and reuse it.
- Chinese wording written by the agent for missing source fields is accepted in this project (the goal is Vietnamese-only); flag it in the report.
