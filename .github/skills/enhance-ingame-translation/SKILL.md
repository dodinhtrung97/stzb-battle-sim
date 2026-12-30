---
name: enhance-ingame-translation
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

## Item types

- `skill_name`: source skill key + Chinese name + grade/type/category/general + source description.
- `hero_name`: source hero id + Chinese name + faction/troop + main skill.
- `skill_description`: source skill key + Chinese name + grade/type/category/general + source Chinese description + provisional Vietnamese description.
- `status`: source status key + Chinese status name + provisional Vietnamese term.

## User input rules

- Screenshot: read the exact Vietnamese name, type, grade, target, and description. The screenshot is authoritative for official wording.
- Literal Vietnamese text: use it exactly. If the user says it is official client text, mark it official.
- Description: translate it to Vietnamese. If the user says it is official client wording, mark it official.
- Lv1/Lv2 numbers may differ from source-of-trtruth Lv10 numbers. Keep source-of-truth Lv10 numbers unless the user explicitly changes them.
- If the meaning matches but numbers differ, keep source-of-truth numbers.
- Never invent an official Vietnamese name. If no official source exists, keep the Chinese name and mark the Vietnamese entry provisional.

## Update rules

- `SKILL_VI`: confirmed Vietnamese skill name keyed by source skill id.
- `HERO_VI`: confirmed Vietnamese general name keyed by Chinese source name.
- `SKILL_DESC_VI`: Vietnamese full-level and level-1 descriptions keyed by source skill id.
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
- `src/localization/skills.ts`: `SKILL_VI`, `SKILL_DESC_VI`, `OFFICIAL_SKILL_DESC_IDS`
- `src/localization/general_names.ts`: `HERO_VI`
- `src/localization/status_effects.ts`: `STATUS_VI`, `OFFICIAL_STATUS_IDS`
- `src/localization/index.ts`: compatibility re-exports for existing imports

In a new chat, run the startup script and continue from the first unresolved item. Do not rely on previous chat context.

## Future categories

When the user asks to localise weapons/treasures, add `WEAPON_VI`, `WEAPON_DESC_VI`, and `OFFICIAL_WEAPON_DESC_IDS`, then extend the scan script to include them.
