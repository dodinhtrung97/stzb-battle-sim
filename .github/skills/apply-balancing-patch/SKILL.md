---
name: apply-balancing-patch
description: Apply an in-game balance patch from an operator-provided screenshot or full text. Parse changed generals, weapons/gear, treasures, skills, stats, growth, ratings, descriptions, and mechanics, then update localisation, data, and engine code when source-of-truth and mechanics are confirmed.
---

# Apply Balancing Patch

Use this skill when an operator provides:

- one balance-patch screenshot, or
- full text describing a balance patch

The patch may contain:

- small changes such as general base stats or growth
- weapon/gear changes
- treasure changes
- skill numbers, ratings, descriptions, targets, durations, or conditions
- full skill rewrites
- new mechanics or removed mechanics
- multiple entities in one patch

Do not assume that all patch entries are already implemented in this repository.

## Operator input

Require one of:

- a readable balance-patch screenshot
- full patch text
- a readable file path to a patch screenshot/text file

If the operator provides both screenshot and text:

- use exact text as the primary source
- use the screenshot to resolve OCR ambiguity
- if they conflict, stop and ask which one is authoritative

If the patch text is incomplete:

- do not infer missing values
- list missing fields
- ask for the exact source text/screenshot

## OCR / text parsing pass

For a screenshot:

1. OCR every patch entry
2. preserve exact entity names
3. preserve exact old/new values
4. preserve plus/minus signs
5. preserve percentages, points, rounds, counts, distances, durations, rates, and status names
6. preserve change scope:
   - general
   - weapon
   - treasure/gear
   - skill
   - status
   - other
7. preserve the patch language

For full text:

1. split into individual change records
2. identify entity name and change category
3. identify old value/new value where explicitly stated
4. identify whether the change is:
   - data-only
   - localisation-only
   - engine mechanism change
   - skill rewrite
   - new/removed mechanic
   - unsupported/uncertain

Return a short parsed patch report:

```text
Source: <screenshot / full text / file>
Language: <detected / unknown>
Patch entries:
1. Entity: <name>
   Category: <general / weapon / treasure / skill / status / other>
   Field: <field>
   Old: <exact old value or not stated>
   New: <exact new value or not stated>
   Scope: <data / localisation / engine / full rewrite>
   Confidence: <high / medium / low>
   Ambiguities: <uncertain text>
```

If OCR/text is ambiguous:

- do not guess
- list uncertain characters/lines
- ask for a clearer screenshot or exact literal text

## Confirm before code changes

Before editing, present the parsed patch report and ask the operator to confirm:

- exact entity names
- exact old/new values
- intended source language
- whether the screenshot/text is official
- whether each change is a direct replacement or a relative change
- whether `base stats`, `current stats`, `growth`, `rating`, `grade`, or `star` have the intended meaning
- whether a skill change is a data-only change or a full mechanism rewrite
- whether a weapon change means:
  - treasure/gear
  - a weapon equipment system
  - another existing entity
- whether localisation should be updated
- whether engine code should be updated

Do not edit code from OCR/text alone.

## Resolve entities

For every patch entry:

1. search exact source names in the repository
2. search Chinese, Vietnamese, English, and stable engine names
3. search official ids/package ids
4. search engine keys
5. distinguish:
   - exact entity
   - named variant/SP/XP/season variant
   - duplicate name
   - old/renamed entity
   - a similar but different entity
6. if exact resolution is uncertain, stop and ask

Search surfaces:

- generals:
  - `dateyuan/hero_growth_verified.json`
  - `scripts/hero_extra.json`
  - `web/data/heroes.json`
  - `src/data/heroes.ts`
  - `src/data/hero-utils.ts`
  - `src/localization/general_names.ts`
- skills:
  - `src/data/skills.ts`
  - `scripts/skill_extra.json`
  - `web/data/skill_desc.json`
  - `src/localization/skills.ts`
  - `scripts/build_heroes_seed.mjs`
- treasures/gear:
  - `src/data/treasures.ts`
  - `src/engine/treasure.ts`
  - `scripts/gen_treasure_data.mjs`
  - `dateyuan/宝物数据.json`
- weapons:
  - search repository for `weapon`, `weapons`, `武器`
  - if no weapon schema/system exists, stop
- statuses:
  - `src/engine/types.ts`
  - `src/engine/action.ts`
  - `src/localization/status_effects.ts`

Do not rename a stable engine key solely because a Chinese/Vietnamese display name changed.

## Patch classification

Classify every entry before editing:

### Data-only

Examples:

- general base stat change
- general growth change
- skill trigger rate change
- skill damage rate change
- treasure value change
- status duration change
- rating/grade change

Use the existing engine field/mechanism.

### Localisation-only

Examples:

- skill name/description wording change
- general name wording change
- status term change

Update current split localisation files only.

### Existing mechanism, changed data

Examples:

- existing skill output reused with a new value
- existing status reused with a new duration
- existing treasure mechanic reused with a new value

Update data and generated files; do not add a new engine hook.

### Mechanism rewrite

Examples:

- skill target changes
- skill output changes from physical to strategy
- a status becomes a DoT
- a trigger becomes on-hurt or after-act
- a skill gains/removes a chain/subskill
- an existing skill becomes a different mechanic

Inspect the engine and add minimal reusable fields/hooks if required.

### New/removed mechanic

Examples:

- new status
- new output kind
- new trigger
- new target pool
- new weapon/gear system
- removal of an existing mechanic

Stop if the engine has no reusable mechanism.

## General changes

Current engine support:

- `HeroRecord` stores `baseAttack`, `baseDefense`, `baseStrategy`, `baseSpeed`
- `HeroRecord` stores `growthAttack`, `growthDefense`, `growthStrategy`, `growthSpeed`
- `recordToGeneral` creates a level-1 general
- `leveledFromRecord` applies:
  - `round(base + (level - 1) * growth) + freePoints`
- `baseStatsAt` applies the same formula without free points
- `buildGeneral` applies level/free points/troops/position/morale/secondary troop/traits/treasure/Chenshou

For a general patch:

1. resolve exact hero id/engine id
2. determine whether the patch changes:
   - base stat
   - current-level stat
   - growth
   - cost
   - faction
   - troop
   - rarity
   - attack range
   - gender/tag/mutual-exclusion
   - main skill
3. if the patch says `base stats`, update `baseAttack/baseDefense/baseStrategy/baseSpeed`
4. if the patch says `growth`, update `growthAttack/growthDefense/growthStrategy/growthSpeed`
5. if the patch shows current-level stats:
   - do not treat them as base stats
   - ask for level/free-point state
   - derive base only when the source explicitly provides level and free-point exclusion
6. update the current source-of-truth:
   - `dateyuan/hero_growth_verified.json`
   - then run `node scripts/build_heroes_seed.mjs`
   - run `node scripts/seed_db.mjs` when MySQL is available
   - run `node scripts/export_web_data.mjs` when MySQL is available
7. if MySQL is unavailable and the exact Web JSON row is unknown, stop
8. verify `buildGeneral` produces exact stats at the stated level

Do not update `web/data/heroes.json` manually when generation can produce it.

## Skill changes

Follow `add-ingame-skill` rules.

For a patch entry that changes a skill:

1. resolve exact engine key and source Chinese name
2. preserve the stable engine key unless the operator explicitly requests a key rename
3. identify exact changed fields
4. update `src/data/skills.ts`
5. update `scripts/build_heroes_seed.mjs` `SKILL_ID_BY_NAME` only when the Chinese source name/mapping changed
6. update `scripts/skill_extra.json`/generated grade/description data only from authoritative source
7. update localisation:
   - `src/localization/skills.ts`
   - `OFFICIAL_SKILL_NAME_IDS` only for official Vietnamese client names
   - `OFFICIAL_SKILL_DESC_IDS` only for official Vietnamese client text
8. if the patch rewrites a skill entirely:
   - compare old/new target, range, type, trigger, output, statuses, durations, scaling, conditions
   - remove obsolete fields
   - add required fields
   - preserve unrelated fields
9. if a new mechanic is required:
   - explain the missing capability
   - inspect `src/engine/types.ts`, `src/engine/action.ts`, `src/engine/formulas.ts`, and relevant tests
   - add a minimal reusable hook/status/output
   - wire every relevant execution path
   - add focused mechanism contract tests
10. if a skill is a hero main skill:
   - verify `mainSkillId`
   - verify `SKILL_ID_BY_NAME`
   - verify `mainSkillName`
   - if scaled growth is unconfirmed, register in `OFFLINE_MAIN_SKILLS`

Do not infer missing numbers, durations, targets, conditions, or mechanics from a similar skill.

## Treasure / gear changes

Current repository support:

- `src/data/treasures.ts` contains treasure definitions and affixes
- `src/engine/treasure.ts` maps treasure/affix names to engine mechanics
- `scripts/gen_treasure_data.mjs` generates treasure data
- `dateyuan/宝物数据.json` is the source snapshot

For a treasure/gear patch:

1. resolve exact treasure id/name
2. determine whether the patch changes:
   - self-effect value
   - affix value
   - affix pool
   - treasure type
   - effect name/description
   - engine mechanic
3. update source data first
4. run `node scripts/gen_treasure_data.mjs`
5. update `src/engine/treasure.ts` `MECHANICS`/`OVERRIDES`/hooks only when the mechanic changed
6. update generated `src/data/treasures.ts`
7. run treasure data/effect tests

Do not change a treasure's self-effect scaling or affix unit based on description wording alone.

## Weapon changes

Current repository check:

- there is no `WEAPON`/`weapon` data schema
- there is no weapon registry
- there is no weapon engine system
- the existing `treasure`/gear system is not a weapon system

Therefore:

1. search repository for `weapon`, `weapons`, `武器`
2. if the patch means treasure/gear, route it to the treasure/gear workflow
3. if the patch means a weapon equipment system:
   - stop
   - ask for the exact weapon source schema
   - ask whether the operator wants a new weapon system implemented
   - do not silently map weapons to treasures
4. if the patch means a weapon-like stat attached to a general:
   - stop and ask for exact source field/schema

A balancing patch skill can detect and report unsupported weapon changes, but it cannot apply them without a weapon schema/system.

## Localisation changes

Follow `enhance-skill-translation`:

- `src/localization/skills.ts`
  - `SKILL_VI`
  - `SKILL_DESC_VI`
  - `OFFICIAL_SKILL_NAME_IDS`
  - `OFFICIAL_SKILL_DESC_IDS`
- `src/localization/general_names.ts`
  - `HERO_VI`
- `src/localization/status_effects.ts`
  - `STATUS_VI`
  - `OFFICIAL_STATUS_IDS`
- never edit `src/localization/index.ts` dictionaries
- preserve source Chinese data
- preserve English engine keys
- never invent an official Vietnamese name
- add official-ID marker only for official Vietnamese client text
- use provisional entries when the operator confirms text is not official

If the patch changes a source Chinese name:

- preserve the stable engine key
- update source Chinese name in the current source-of-truth
- update mappings/references
- update Vietnamese name only when an official/provisional Vietnamese name is confirmed

## Patch application order

Apply entries in this order:

1. resolve/confirm entity identities
2. update source-of-truth data
3. update engine mechanism/hooks
4. update mappings/registration
5. update localisation
6. generate data
7. run validation
8. re-read the patch report and verify every entry was applied or explicitly unresolved

Do not apply a later entry that depends on an earlier unresolved entry.

## Validation

After changes:

1. run the smallest targeted test covering the changed entity/mechanism
2. run `npx tsc --noEmit`
3. run `npx tsc -p web/tsconfig.json --noEmit` when Web/localisation/generated data changed
4. run relevant data integrity tests
5. run `npx vitest run tests/golden.test.ts` after engine/data behavior changes
6. run the full test suite for engine changes
7. run `npx vitest run tests/offline_pool.test.ts` when `OFFLINE_MAIN_SKILLS` changed
8. run `npx vitest run tests/listing.test.ts` when hero/skill listing changed
9. run treasure data/effect tests when treasure data changed
10. verify every parsed patch entry has one of:
    - applied
    - intentionally unchanged
    - unresolved/awaiting operator

For a data-only skill change:

- do not add a per-skill sample test
- use existing mechanism contract tests or data integrity

For a new engine mechanism:

- add focused mechanism contract tests
- run targeted tests before full suite

## Stop conditions

Stop and ask the operator instead of guessing when:

- OCR/text is ambiguous
- entity name resolution is uncertain
- old/new value is missing
- a relative change (`+10%`, `-2 rounds`) is ambiguous about base or final value
- current-level stats are shown but base/growth/free-point state is unknown
- growth unit/per-level meaning is unknown
- rating/grade/star meaning is unknown
- a skill rewrite lacks target/type/range/trigger/output/condition/duration
- a skill change requires a missing engine mechanism
- a patch entry changes a weapon and no weapon system exists
- a patch entry means treasure/gear but the operator intended weapon
- a source Chinese name/description is unknown
- official/provisional localisation status is unknown
- MySQL is unavailable and exact generated Web JSON source is unknown
- the patch conflicts with another patch entry
- the operator did not confirm whether a change is direct replacement or relative change

## Completion report

After implementation, report:

- parsed patch entries
- exact source text/screenshot used
- entity identities resolved
- applied changes
- localisation entries added/changed
- engine mechanisms added/reused
- generated files updated
- tests/commands run
- intentionally unchanged entries
- unresolved entries requiring operator decision
