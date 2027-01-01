---
name: add-ingame-general
description: Add a new in-game general from operator-provided images. OCR the general name, base stats, growth, visible general metadata, and the general's skill, then update localisation, hero data, skill data, engine code, and generated data when source-of-truth and mechanics are confirmed.
---

# Add In-game General

Use this skill when an operator asks to add a new in-game general and provides:

- the exact general name
- an image of the general's stats and growth
- an image of the general's skill

This skill is closely related to `add-ingame-skill`, but a general addition also requires general-specific data:

- official/general id
- faction
- base troop
- rarity
- cost/stat-rate
- attack range
- base attack/defense/strategy/speed
- growth attack/defense/strategy/speed
- gender
- tags/SP/XP/season markers
- mutual-exclusion group, if the general is a named variant
- main skill attachment
- Vietnamese general name

Do not treat the general skill image as sufficient information for the general stats/growth image, and do not treat the stats/growth image as sufficient information for the skill mechanics.

**Assume engine work is likely for the main skill.** Stats and growth need no new engine code (see "Existing engine support check"), but the general's main skill often does. A general row and a localised name do not make the main skill work in battle. Classify the main skill with `add-ingame-skill` ("Engine changes") before writing any data. If that classification says new mechanism, the general is not finished until the engine work and its mechanism contract test are done. Report it as "data in place, engine pending" rather than "added".

## Operator input

Require:

- exact general name
- one readable stats/growth image
- one readable skill image
- intended client language, if the images are not clearly Vietnamese
- the meaning of every visible rating/grade/star label

The skill image may be:

- an official Vietnamese client screenshot
- a Chinese client screenshot
- an English client screenshot
- a skill detail panel from another client/build

The stats/growth image may show:

- level-1/base stats
- current-level stats
- growth rates
- faction/troop/rarity/cost/attack range
- a general detail panel
- a growth table
- a level-up/attribute panel

Do not assume:

- that a visible current-level stat is a base stat
- that a visible current-level stat excludes free points
- that a visible growth number is a per-level growth
- that a visible star/rating label is a `S/A/B/C/D` grade
- that a visible faction/troop label uses the repository's engine token
- that the skill image language matches the stats/growth image language

If the operator provides one combined image containing both the general and skill, accept it only if both panels are readable. Otherwise ask for separate images.

## OCR pass

Read both images directly.

### General stats/growth image

OCR exact visible text, including:

- general name
- visible level
- faction
- troop
- rarity/star
- cost/stat-rate
- attack range
- attack
- defense
- strategy
- speed
- growth attack
- growth defense
- growth strategy
- growth speed
- gender
- SP/XP/season tags
- any visible official/general id
- labels that indicate `base`, `initial`, `current`, `level`, `growth`, or `upgrade`

Return:

```text
General image: <file>
Language: <detected or unknown>
General name: <exact OCR text>
Visible level: <exact OCR text or none>
Faction: <exact OCR text>
Troop: <exact OCR text>
Rarity/rating: <exact OCR text>
Cost/stat-rate: <exact OCR text>
Attack range: <exact OCR text>
Current/visible stats: <attack / defense / strategy / speed>
Base stats: <attack / defense / strategy / speed or not visible>
Growth: <attack / defense / strategy / speed or not visible>
Visible metadata: <gender / tags / official id / other labels>
Confidence: <high / medium / low>
Ambiguities: <uncertain characters or lines>
```

### General skill image

Use the `add-ingame-skill` OCR workflow:

- exact skill name
- full description
- grade/rating
- type
- target
- category
- level/level range
- numbers, percentages, durations, status names
- official skill id, if visible

Return:

```text
Skill image: <file>
Language: <detected or unknown>
Skill name: <exact OCR text>
Description: <exact OCR text>
Rating/grade: <exact OCR text>
Visible metadata: <type / target / category / level / official id / other labels>
Confidence: <high / medium / low>
Ambiguities: <uncertain characters or lines>
```

If either image is blurry, cropped, partially obscured, or ambiguous:

1. do not guess
2. list the uncertain characters/lines
3. ask for a clearer image or exact literal text

If a file path cannot be read, ask for the image attachment or a readable path.

## Confirm before code changes

Before editing, present both OCR reports and ask the operator to confirm:

- exact general name
- exact general stats/growth values
- whether visible stats are base/initial stats or current-level stats
- whether current-level stats include free points
- exact growth values and their unit/per-level meaning
- exact faction/troop/rarity/cost/attack range
- exact skill name
- exact skill description
- exact skill grade/rating
- intended source language
- whether the images are official client screenshots
- whether the general already exists in the code
- whether the skill already exists in the code
- whether the operator wants localisation, engine implementation, or both
- whether the general is a normal, SP, XP, season, or other variant

Do not edit code from OCR alone.

## Find the source-of-truth

After confirmation:

1. Search repository data for the exact general name and skill name.
2. Search:
   - `dateyuan/hero_growth_verified.json`
   - `scripts/hero_extra.json`
   - `web/data/heroes.json`
   - `src/data/heroes.ts`
   - `src/data/hero-utils.ts`
   - `src/localization/general_names.ts`
   - `src/localization/skills.ts`
   - `src/data/skills.ts`
   - `scripts/build_heroes_seed.mjs`
   - `scripts/skill_extra.json`
   - `web/data/skill_desc.json`
3. Search by:
   - Chinese general name
   - Vietnamese general name
   - English general name
   - official hero id/package id
   - stable engine hero id
   - skill Chinese name
   - skill engine key
   - official skill id
4. If the general exists:
   - reuse the existing hero id/engine id
   - preserve source Chinese data
   - determine whether the request is a localisation correction, stats/growth correction, skill correction, or new main-skill attachment
5. If the general does not exist:
   - ask for authoritative source Chinese name/description
   - ask for the official hero id/package id
   - ask for an authoritative source for base stats/growth if the image does not clearly contain level-1 base stats and per-level growth
   - do not invent a hero id, faction, troop, rarity, cost, attack range, base stats, growth, gender, tags, or mechanics

The image is authoritative for visible text, but it is not automatically authoritative for engine mechanics or the repository's data schema.

## Existing engine support check

The current engine already supports general base stats and per-level growth:

- `HeroRecord` stores:
  - `baseAttack`
  - `baseDefense`
  - `baseStrategy`
  - `baseSpeed`
  - `growthAttack`
  - `growthDefense`
  - `growthStrategy`
  - `growthSpeed`
- `recordToGeneral` converts a `HeroRecord` into a level-1 `General`
- `leveledFromRecord` applies:
  - `attribute = round(base + (level - 1) * growth) + freePoints`
- `baseStatsAt` applies the same base/growth formula without free points
- `buildGeneral` applies level, free points, red/level troops, position, morale, secondary troop, traits, treasure, and Chenshou
- `mainSkillSlot` attaches the main skill to the correct slot by skill type
- `attachSkills` attaches extra skills by skill type

This means a new general does not require a new engine stat/growth system when the operator supplies valid base/growth data.

The engine still requires the repository data pipeline to contain the new general:

- `HeroRecord`/hero JSON row
- `mainSkillId`
- `mainSkillName`
- `skillDesc`
- `faction`
- `troopType`
- `attackRange`
- `rarity`
- `cost`
- `tags`
- `mutualExclusionGroup`
- gender metadata, if gender-specific mechanics are required

If the new general is not present in `web/data/heroes.json`, `buildGeneral` cannot construct it even if `HeroRecord` support exists.

## General data changes

For a new general:

1. confirm the stable engine hero id
2. confirm official hero/package id
3. confirm exact source Chinese name
4. confirm exact source skill name/id
5. add/update the source row in `dateyuan/hero_growth_verified.json` when that is the current source-of-truth
6. add/update `scripts/build_heroes_seed.mjs` mapping only when the general needs a special id/tag/mutual-exclusion rule
7. run `node scripts/build_heroes_seed.mjs`
8. run `node scripts/seed_db.mjs` when MySQL is available
9. run `node scripts/export_web_data.mjs` when MySQL is available
10. if MySQL is unavailable, stop and ask for a DB-accessible source or an exact manual Web JSON row; do not silently fabricate a new hero row
11. verify `web/data/heroes.json` contains the new hero
12. verify `mainSkillId` points to the new/reused skill engine key
13. verify `buildGeneral` can construct the general

Do not manually edit generated `scripts/seed_heroes.sql` or `web/data/heroes.json` when the generation scripts can produce them.

### Base stats/growth interpretation

Existing engine formula:

```text
attribute at level L =
round(base + (L - 1) * growth) + freePoints
```

If the image shows:

- level-1 base stats: use them directly
- current-level stats with no free points and a known level:
  - derive base = current - (level - 1) * growth
  - verify the derived base against the source
- current-level stats with free points:
  - do not derive base from the visible stat
  - ask for base or a source that excludes free points
- current-level stats with redness/Chenshou/secondary troop/other modifiers:
  - do not treat the visible stat as raw base
  - ask for raw base/growth or the exact source panel

If the image shows only current stats and growth but no level/free-point state:

1. stop
2. ask for a clearer source panel
3. do not derive base by guessing

### General metadata interpretation

Map visible text to repository tokens only after confirmation:

- faction: `魏/蜀/吴/群/汉/晋` or the exact repository faction string
- troop: `cavalry/infantry/archer`
- rarity: `4星/5星`
- tags: `sp/xp/s2` or another repository tag
- gender: `male/female`
- mutual exclusion: only add a group when the general is a named variant that must be mutually exclusive

Do not infer `SP`/`XP`/season tags from the general name alone.

## General skill changes

Follow `add-ingame-skill`:

1. OCR/confirm the exact skill
2. search `src/data/skills.ts` and `scripts/skill_extra.json`
3. reuse an existing skill engine key if the skill already exists
4. if it is a new skill:
   - add `SKILL_REGISTRY` entry
   - add exact type/range/trigger/target/output/status/duration/scaling
   - add `tags`
   - add focused mechanism contract test if the mechanic is new
5. if the skill is a hero main skill:
   - add/update `SKILL_ID_BY_NAME`
   - run `node scripts/build_heroes_seed.mjs`
   - verify `mainSkillId`
   - if a scaled segment has unconfirmed growth, register the main skill in `OFFLINE_MAIN_SKILLS`
6. if the skill is a learnable skill:
   - ensure registry/grade/description generation covers it
   - ensure listing behavior is intentional

Do not invent missing skill numbers or mechanics.

## Localisation changes

Follow `enhance-skill-translation`:

- edit `src/localization/general_names.ts` for the Vietnamese general name
- edit `src/localization/skills.ts` for the Vietnamese skill name/description
- edit `src/localization/status_effects.ts` only if a new status term is being localised
- never edit `src/localization/index.ts` dictionaries
- preserve source Chinese data
- preserve English engine keys
- never invent an official Vietnamese name
- add `OFFICIAL_SKILL_DESC_IDS` only when the description was confirmed from an official Vietnamese client screenshot or exact official client text
- use provisional entries when the operator confirms the text is not official

For a new general:

- add `HERO_VI[chineseName]` only when the Vietnamese general name is confirmed
- if no official Vietnamese name exists, keep the Chinese name and mark the entry provisional/unknown
- do not derive a Vietnamese name from a transliteration tool

For the general skill:

- add `SKILL_VI[engineKey]`
- add `SKILL_DESC_VI[engineKey]` full-level and level-1 descriptions
- add official-ID marker only for official Vietnamese client text

## Data generation surfaces

Inspect every relevant surface:

- `dateyuan/hero_growth_verified.json`: source general/base/growth row
- `scripts/build_heroes_seed.mjs`: hero id/tag/mutual-exclusion mapping + `SKILL_ID_BY_NAME`
- `scripts/seed_heroes.sql`: generated hero seed
- `scripts/seed_db.mjs`: database refresh
- `scripts/export_web_data.mjs`: Web hero JSON export
- `web/data/heroes.json`: Web general records
- `web/data/hero_meta.json`: gender metadata
- `scripts/sync_hero_meta.mjs`: gender metadata generation
- `src/data/listing.ts`: `OFFLINE_MAIN_SKILLS`
- `src/data/skills.ts`: skill registry
- `scripts/skill_extra.json`: official skill grade/description
- `scripts/gen_skill_data.mjs`: `web/data/skill_grades.json` / `skill_desc.json`
- `src/localization/general_names.ts`: Vietnamese general name
- `src/localization/skills.ts`: Vietnamese skill name/description

Do not manually edit generated files when the generation script can produce them.

## Validation

After code/data changes:

1. run the smallest targeted test that covers the new general/skill behavior
2. run `npx tsc --noEmit`
3. run `npx tsc -p web/tsconfig.json --noEmit` when Web/localisation/generated data changed
4. run `npx vitest run tests/golden.test.ts` after general/skill behavior changes
5. run `npx vitest run tests/dataIntegrity.test.ts` or the repository's current data integrity test
6. run `npx vitest run tests/offline_pool.test.ts` when `OFFLINE_MAIN_SKILLS` changed
7. run `npx vitest run tests/listing.test.ts` when hero listing changed
8. run the full test suite for engine changes
9. verify `buildGeneral(newHeroId, ..., level, freePoints)` produces:
   - exact base/growth-derived stats
   - exact main skill slot
   - exact faction/troop/range
   - exact level/troops

For a new general that uses existing skill mechanisms:

- do not add a per-general sample test (project policy: contract tests are per mechanism, not per general)
- use the existing mechanism contract test or add a focused mechanism test only if the behavior is new

For a new general whose main skill needs a new mechanism:

- the mechanism contract test and the wiring checks in `add-ingame-skill` ("New mechanism") are required
- run the full suite and compare the failing set with the baseline below. Report any failure outside it before calling the work done

Baseline at `f59737b` (2026-12-31, clean HEAD, not caused by general work): `baijia`, `baijia_loadout`, `control_spread_ui`, `golden`, `hero_pool_view`, `mouyi_hongtu`, `report_coverage`, `strategy_flux`, `weiyu_render`. Re-check it before relying on it. Do not report `golden` as byte-identical while it is in the baseline.

For a data-only general addition:

- verify the hero JSON row
- verify `buildGeneral`
- verify the main skill mapping
- verify localisation
- run data integrity and listing tests

## Stop conditions

Stop and ask the operator instead of guessing when:

- either image is unreadable or ambiguous
- the general name or skill name is uncertain
- visible stats are current-level but base stats are unknown
- current-level stats include free points but the free-point split is unknown
- growth is visible but the unit/per-level meaning is unknown
- a visible rating/star label is ambiguous
- the official hero id/package id is unknown
- faction/troop/rarity/cost/attack range/gender/tag is unknown
- the source Chinese name/description is unknown
- the skill mechanic/number/duration/target/scaling is missing
- the general already exists but the operator did not specify whether to correct or create a variant
- the skill already exists but the operator did not specify whether to reuse or create a variant
- the general is a named SP/XP/season variant and mutual-exclusion behavior is uncertain
- the main skill needs a mechanic the engine lacks, and the operator has not approved the engine work
- MySQL is unavailable and the new hero has no exact Web JSON row source
- the operator has not chosen official/provisional localisation status

## Completion report

After implementation, report:

- exact general OCR text confirmed
- exact stats/growth OCR text confirmed
- base/current/free-point interpretation used
- exact skill OCR text confirmed
- source-of-truth used
- engine hero id and official hero id
- engine skill key reused/added
- general data entries added
- localisation entries added
- engine mechanism added/reused, and whether it is **engine work** (new hook, ctx field, wiring, contract test) or data-only, with the reason
- mechanism contract test added, and its result
- full-suite failing set compared with the baseline
- status: "complete" only when the main skill has a working engine path; otherwise "data in place, engine pending"
- generated files updated
- tests/commands run
- unresolved items or operator decisions still required
