---
name: enhance-skill-translation
description: Resume and extend the Vietnamese Infinite Borders in-game localisation workflow. Use when the user wants to fill or correct skill names, general names, skill descriptions, status terms, or other in-game domain terminology across multiple chats.
---

# Enhance In-game Translation

Use this skill for Vietnamese localisation of Infinite Borders domain terms.

## Startup

1. Run `npx tsx scripts/_localization_scan.mts`.
2. Read the first returned item.
3. Display exactly one item to the user.
4. The scan is ordered S → A → B → C → D.
5. Within each grade, process missing skill name, provisional skill description, then missing general name.
6. Do not automatically translate the whole repository.
7. Ask the user to provide one of:
   - Vietnamese client screenshot
   - exact literal Vietnamese text
   - an English/Chinese description to translate
   - `skip`
   - `mark provisional`
   - `delete the skill`

## General portrait (main-skill items)

When an item is a general's main skill (its scan `category` is `main skill of <general>`, or it has a non-empty `generalChinese`), show that general's portrait with the item. Universal skills have no general, so skip this for them.

1. Resolve the hero id: find the entry in `web/data/heroes.json` whose `mainSkillId` equals the item's `sourceKey`. Its `id` (e.g. `h574`) is the hero id. For a `hero_name` item, `sourceHeroId` is already the id.
2. Portrait file: `public/portraits/<heroId>.jpg`. If it is missing, use `public/portraits/<heroId>_s.jpg` (small avatar). If neither exists, say so explicitly and do not invent an image.
3. Show the image by reading the file with the Read tool, so it renders in the reply. Also write the path in text.
4. Place it right under the item header and above the Chinese description, labelled `General portrait: <Chinese general name> (<heroId>)`.
5. The portrait only confirms which general the skill belongs to. Never take official wording or names from it.

## Item types

- `skill_name`: source skill key + Chinese name + grade/type/category/general + source description.
- `hero_name`: source hero id + Chinese name + faction/troop + main skill.
- `skill_description`: source skill key + Chinese name + grade/type/category/general + source Chinese description + provisional Vietnamese description.
- `status`: source status key + Chinese status name + provisional Vietnamese term.

## User input rules

- Screenshot: read the exact Vietnamese name, type, grade, target, and description. The screenshot is authoritative for official wording.
- Literal Vietnamese text: use it exactly. If the user says it is official client text, mark it official.
- Description: translate it to Vietnamese. If the user says it is official client wording, mark it official.
- Lv1/Lv2 numbers may differ from source-of-truth Lv10 numbers. Keep source-of-truth Lv10 numbers unless the user explicitly changes them.
- If the meaning matches but numbers differ, keep source-of-truth numbers.
- Never invent an official Vietnamese name. If no official source exists, keep the Chinese name and mark the Vietnamese entry provisional.

## Delete the skill

- `delete the skill` is available only for a `skill_name` item whose source skill is believed not to exist.
- If the operator chooses `delete the skill`, do not delete anything immediately.
- Ask the operator to verify that this is really what they want to do, using a confirmation question such as:
  "Are you sure you want to delete this skill from the code? This is irreversible and should only be used when the skill does not really exist."
- Proceed only after the operator explicitly confirms `yes`.
- If the operator says `no`, `cancel`, or gives any answer other than explicit `yes`, keep the item unresolved and ask the operator to provide one of the normal options again.
- After explicit confirmation, identify every code reference to the source skill key and remove the skill from code, including the source skill registry entry and any code mappings/references that would otherwise leave a broken or stale skill.
- Do not delete unrelated source Chinese data or unrelated skills.
- Remove any stale localization dictionary entry for the deleted source skill key where applicable.
- Run the same type checks and scan flow as `After one item`; do not add the deleted item to the session-only skip list.
- If deletion scope is uncertain, stop and ask the operator for clarification before editing.

## Update rules

- Edit the current split source-of-truth file, never the compatibility barrel:
  - `src/localization/skills.ts`: `SKILL_VI`, `SKILL_DESC_VI`, `OFFICIAL_SKILL_NAME_IDS`, `OFFICIAL_SKILL_DESC_IDS`
  - `src/localization/general_names.ts`: `HERO_VI`
  - `src/localization/status_effects.ts`: `STATUS_VI`, `OFFICIAL_STATUS_IDS`
- `SKILL_VI`: confirmed Vietnamese skill name keyed by source skill id.
- `HERO_VI`: confirmed Vietnamese general name keyed by Chinese source name.
- `SKILL_DESC_VI`: Vietnamese full-level and level-1 descriptions keyed by source skill id.
- `OFFICIAL_SKILL_NAME_IDS`: add a skill id only when the name was confirmed from an official Vietnamese client screenshot or the operator confirms it is official; never mark it with a trailing comment.
- `OFFICIAL_SKILL_DESC_IDS`: add a skill id only when the description was confirmed from an official Vietnamese client screenshot or exact official client text.
- `STATUS_VI`: Vietnamese status term keyed by English engine status key.
- `OFFICIAL_STATUS_IDS`: add a status key only when the term was confirmed from an official client screenshot or exact official client text.
- Preserve English engine keys. Never translate `confusion`, `rampage`, `cowardice`, `hesitation`, or other engine keys.
- Preserve source Chinese data. Do not overwrite source names/descriptions.

## After one item

1. Update the persistent dictionary.
2. Add/remove official-ID marker as appropriate.
3. If the user says `skip`, add `type:key` to the current session-only skip list.
4. Run `npx tsc --noEmit` and `npx tsc -p web/tsconfig.json --noEmit`.
5. Immediately run `npx tsx scripts/_localization_scan.mts` again, passing every current-session skip as `--skip=type:key`.
6. Display the next unresolved item and ask for input.
7. Continue automatically until the user says `stop`, `pause`, or `end session`.
8. Never repeat a skipped item in the current session.
9. A new chat starts with no skips; skipped items appear again.

## Resume across chats

The persistent status is the `src/localization/` module:
- `src/localization/skills.ts`: `SKILL_VI`, `SKILL_DESC_VI`, `OFFICIAL_SKILL_NAME_IDS`, `OFFICIAL_SKILL_DESC_IDS`
- `src/localization/general_names.ts`: `HERO_VI`
- `src/localization/status_effects.ts`: `STATUS_VI`, `OFFICIAL_STATUS_IDS`
- `src/localization/index.ts`: compatibility re-exports only; do not edit dictionaries there

### Current structure and legacy fallback

- The current source-of-truth is the split `src/localization/` module. `src/localization.ts` no longer exists.
- `scripts/_localization_scan.mts` reads the three split files directly. It does not use `src/localization/index.ts` as a dictionary source.
- A read-only attachment named `file_localization.ts` is a snapshot of the old monolithic `src/localization.ts`. It may be useful for historical comparison, but it is not current source-of-truth.
- If a tool, editor, or skill loader falls back to `file_localization.ts` or `src/localization.ts`, re-resolve the current split files before editing or reporting status.
- Never copy the old monolithic file back into the repository, and never merge its old contents with the current split dictionaries without checking the exact current file.

In a new chat, run the startup script and continue from the first unresolved item. Do not rely on previous chat context.

## Treasures

Treasures (宝物) and forging affixes are handled by `enhance-treasure-translation`, not this skill.
