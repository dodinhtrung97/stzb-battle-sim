---
name: add-ingame-skill
description: Add a new in-game skill from an operator-provided image. OCR the visible skill name, description, rating/grade, and other visible metadata, then update localisation and engine code when the source-of-truth and mechanics are confirmed.
---

# Add In-game Skill

Use this skill when an operator asks to add a new in-game skill and provides an image file.

## Operator input

The operator must provide:

- one image file, or a readable file path to one image
- the intended client language, if the image is not clearly Vietnamese
- `rating` meaning, if it is ambiguous:
  - `grade` (`S`, `A`, `B`, `C`, `D`)
  - star rating
  - another visible rating label

The image may be:

- an official Vietnamese client screenshot
- a Chinese client screenshot
- an English client screenshot
- a skill detail panel from another client or build

Do not assume the image language or the meaning of `rating`.

## OCR pass

Read the image directly. OCR the exact visible text, including:

- skill name
- full description
- rating/grade
- skill type
- target
- category
- level or level range
- any visible numbers, percentages, durations, and status names
- any visible Chinese/Vietnamese/English labels that identify the panel

Return a short OCR report:

```text
Image: <file>
Language: <detected or unknown>
Skill name: <exact OCR text>
Description: <exact OCR text>
Rating/grade: <exact OCR text>
Visible metadata: <type / target / category / level / other labels>
Confidence: <high / medium / low>
Ambiguities: <uncertain characters or lines>
```

If the image is blurry, cropped, partially obscured, or the text is ambiguous:

1. do not guess
2. list the uncertain characters/lines
3. ask the operator for a clearer image or exact literal text

If the operator provides a file path that cannot be read, ask for the image attachment or a readable path.

## Confirm before code changes

Before editing, present the OCR report and ask the operator to confirm:

- exact skill name
- exact description
- exact rating/grade
- intended source language
- whether the image is an official client screenshot
- whether the skill already exists in the code
- whether the operator wants localisation, engine implementation, or both

Do not edit code from OCR alone.

## Find the source-of-truth

After OCR confirmation:

1. Search the repository for the exact OCR name and description.
2. Search `src/data/skills.ts`, `scripts/skill_extra.json`, `web/data/skill_desc.json`, and `src/localization/skills.ts`.
3. Search by Chinese name, Vietnamese name, English name, official skill id, and stable engine key where available.
4. If a matching skill exists:
   - reuse the existing engine key
   - preserve source Chinese data
   - determine whether the request is a localisation correction, engine correction, or both
5. If no matching skill exists:
   - ask for the source Chinese name/description or an authoritative Chinese/English source
   - ask for the official skill id/package id if available
   - do not invent a Chinese source name, description, numbers, or mechanics

The image is authoritative for the text visible in that image, but it is not automatically authoritative for engine mechanics.

## Localisation changes

Follow `enhance-skill-translation` rules:

- edit current split source-of-truth files:
  - `src/localization/skills.ts`
  - `src/localization/general_names.ts`
  - `src/localization/status_effects.ts`
- never edit `src/localization/index.ts` dictionaries
- preserve English engine keys
- preserve source Chinese data
- never overwrite source names/descriptions
- never invent an official Vietnamese name
- add `OFFICIAL_SKILL_DESC_IDS` only when the description was confirmed from an official Vietnamese client screenshot or exact official client text
- use a provisional Vietnamese entry when the operator confirms the text is not official

For a new skill:

- add the Vietnamese name to `SKILL_VI` when confirmed
- add full-level and level-1 descriptions to `SKILL_DESC_VI` when confirmed
- if the image is an official Vietnamese client screenshot, mark the skill id official
- if the image is Chinese/English or a mockup, do not mark the Vietnamese description official

If the image is Vietnamese but the source Chinese skill is unknown, stop and ask for the Chinese source before adding a new engine key.

## Engine changes

**Assume engine work is likely.** A skill's text is only data until the engine can execute it. Adding `SKILL_REGISTRY` data or a localisation entry does not make a skill work in battle. Treat the classification below as a gate: decide it before editing data, and report the result. A skill that only uses existing mechanisms can skip new engine code, but that must be shown, not assumed.

Engine work is likely when the skill's text mentions any of these: a new status or condition, a counted or per-round rule, a damage-type or target filter the registry lacks, a hit-, death- or attack-triggered effect, or a rule that depends on another unit's state. If you are unsure, classify it as new mechanism and check.

First classify the requested skill:

- existing mechanism, existing skill data
- existing mechanism, new skill data
- new mechanism requiring a new engine hook/status/output
- unsupported/uncertain mechanics

Search existing patterns before adding logic:

- `src/data/skills.ts` for registry entries and existing output/status patterns
- `src/engine/types.ts` for supported output/status fields
- `src/engine/action.ts` for execution hooks
- `src/engine/formulas.ts` for damage/heal/scaling formulas
- `src/engine/subSkill.ts` for chain/subskill attribution
- `tests/*` for mechanism contract tests

### Existing mechanism, new skill

Add the skill definition to `src/data/skills.ts` using the existing mechanism fields.

Use the exact confirmed:

- engine key
- Chinese source name
- skill type
- range
- trigger rate
- target mode
- output segments
- statuses
- durations
- scaling
- grade/rating

Do not infer missing numbers or mechanics from a similar skill.

### New mechanism

If the skill requires a new engine capability:

1. explain the missing capability
2. ask the operator for exact mechanics and authoritative source text
3. inspect existing engine types and execution flow
4. add a minimal reusable hook/status/output field
   - per-unit state lives on an optional `CombatContext` field declared in `src/engine/action.ts` and initialised lazily (`ctx.x ??= new Map()`), so the default path is unchanged;
   - a per-round rule is armed or reset in a round-start hook, so it covers exactly one round;
5. wire every relevant execution path. A hit-based effect usually needs the hit path (`dealAttack`, `applyDamage`), the DoT path and the chain/subskill path, not only the one the operator named. Find each caller with a search before deciding it is complete;
6. add a focused mechanism contract test (`tests/<mechanic>.test.ts`). Include a state-machine test and an end-to-end test that compares the same seed with and without the mechanic, so RNG consumption is identical and the difference is the mechanic alone. Confirm the hook's call site is reachable, because a hook that never runs passes a table-only check;
7. run targeted tests, type checks, and the full suite, then compare the failing set with the baseline in Validation.

Never invent a mechanic to make the skill compile.

Reference for a finished example: `tests/treasure_tang_phong.test.ts` and the changes in `src/engine/action.ts` (`dealAttack`, `takeArmedBasicIgnore`) and `src/engine/treasure.ts` (`ROUND_START_HOOKS`).

### Chain/subskill attribution

If the new skill invokes another registered skill:

- use `asSubSkillOf` for parent attribution
- use `labelSubSkillEvents` for event labels
- preserve the referenced skill's `range`, `output`, `type`, and target mode
- keep parent `skillId`/`skillName` for statistics
- keep the referenced subskill name in `subSkill`

Do not create a parent-to-subskill mapping that is ambiguous or lossy.

## Data and registration surfaces

When adding a new skill, inspect every relevant surface:

- `src/data/skills.ts`: `SKILL_REGISTRY`
- `scripts/build_heroes_seed.mjs`: `SKILL_ID_BY_NAME`, when the skill is a hero main skill
- `scripts/skill_extra.json`: official grade/description source, when available
- `scripts/gen_skill_data.mjs`: generated `web/data/skill_grades.json` and `web/data/skill_desc.json`
- `web/data/heroes.json`: hero main-skill mapping, when the skill is attached to a hero
- `scripts/seed_heroes.sql`: generated hero seed, when the hero mapping changes
- `src/data/listing.ts`: `OFFLINE_MAIN_SKILLS`, when a scaled segment has unconfirmed growth
- `src/localization/skills.ts`: Vietnamese name/description
- `src/data/skills.ts` comments: source/rating/mechanics caveats

Do not manually edit generated files when the generation script can produce them.

If the skill is a learnable skill rather than a hero main skill:

- ensure `SKILL_REGISTRY` contains the skill
- ensure grade/description generation covers it
- ensure `isLearnableSkillListed` behavior is intentional

If the skill is a hero main skill:

- add the Chinese-name mapping in `SKILL_ID_BY_NAME`
- run the data generation/sync flow
- verify the hero's `mainSkillId`
- if growth is unknown, register the hero main skill in `OFFLINE_MAIN_SKILLS`

## Rating/grade handling

`rating` is not a universal field.

- If the image shows `S/A/B/C/D`, treat it as grade.
- If the image shows stars or a numeric rating, preserve the exact visible value and ask the operator whether it is a game grade or a UI rating.
- If `rating` is ambiguous, do not map it to `S/A/B/C/D`.
- Grade must come from the official source or an operator-confirmed official image.
- Do not derive grade from skill power or description.

## Validation

After code changes:

1. run the smallest targeted test that covers the new behavior
2. run `npx tsc --noEmit`
3. run `npx tsc -p web/tsconfig.json --noEmit` when web/localisation/generated data changed
4. run the relevant data integrity test
5. run the full test suite for engine changes
6. run `npx vitest run tests/golden.test.ts` after data/slot/engine behavior changes
7. if golden output intentionally changed, regenerate the snapshot only after confirming the change

For a new skill that uses an existing mechanism:

- do not add a per-skill sample test (project policy: contract tests are per mechanism, not per skill)
- use the existing mechanism contract test or add a focused mechanism test only if the behavior is new

For a new skill that needs a new mechanism:

- the mechanism contract test from "New mechanism" step 6 is required
- run the full suite and compare the failing set with the baseline below. Report any failure outside it before calling the work done

Baseline at `f59737b` (2026-12-31, clean HEAD, not caused by skill work): `baijia`, `baijia_loadout`, `control_spread_ui`, `golden`, `hero_pool_view`, `mouyi_hongtu`, `report_coverage`, `strategy_flux`, `weiyu_render`. Re-check it before relying on it. Do not report `golden` as byte-identical while it is in the baseline.

For a data-only addition:

- verify grade/description generation
- verify registry/data integrity
- run the golden snapshot if the skill changes fixed test data or behavior

## Stop conditions

Stop and ask the operator instead of guessing when:

- OCR text is ambiguous
- the image language or rating meaning is unknown
- the source Chinese name/description is unknown
- the official skill id/package id is unknown and required for registration
- a mechanic is missing from the engine, and the operator has not approved the engine work described above
- a number, duration, target, condition, or scaling value is missing
- the skill may be a duplicate/variant of an existing skill
- the requested localisation is not official and the operator has not chosen provisional/official status

## Completion report

After implementation, report:

- exact OCR text confirmed
- source-of-truth used
- engine key added/reused
- localisation entries added
- engine mechanism added/reused, and whether it is **engine work** (new hook, ctx field, wiring, contract test) or data-only, with the reason
- mechanism contract test added, and its result
- full-suite failing set compared with the baseline
- generated files updated
- tests/commands run
- unresolved items or operator decisions still required
