---
name: enhance-skill-translation
description: Resume and extend the Vietnamese Infinite Borders in-game localisation workflow. Use when the user wants to fill or correct skill names, general names, skill descriptions, status terms, or other in-game domain terminology across multiple chats.
---

# Enhance In-game Translation

Use this skill for Vietnamese localisation of Infinite Borders domain terms.

## Startup

1. Run `npx tsx scripts/_localization_scan.mts`.
2. Read the first returned item.
3. Display exactly one item to the user, formatted according to **Output format** below.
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

## Output format (mandatory: the operator cannot read Chinese)

The operator cannot read Chinese at all. Every reply to the operator that shows Chinese text must also show its Vietnamese counterpart in the same message, placed directly beside it. This applies to every item, every scan result, every status update, and every skill description you quote.

**Skill description** (`skill_description`, and any description quoted in another item). Show these in order:

1. Source key, Chinese name, grade, type, and general.
2. Chinese source description, quoted exactly.
3. **Provisional Vietnamese description**, always present, labelled by its status:
   - `SKILL_DESC_VI` already has an entry: show it, labelled `Provisional VI (SKILL_DESC_VI, unofficial)`. If the id is in `OFFICIAL_SKILL_DESC_IDS`, label it `Official VI` instead.
   - No entry exists: first say so explicitly, in words, as `No provisional Vietnamese translation exists for this description.` Then provide a best-effort Vietnamese translation of the Chinese yourself now, label it `Provisional VI (best effort, new, unofficial)`, and show it. Do not wait for the operator to ask. The best-effort translation follows the stat glossary and the rules below, and it is never presented as official.
4. Then the input options.

**Skill name, general name, and status items** follow the same rule: show the Chinese term with a provisional Vietnamese term beside it, labelled provisional unless it is confirmed official. If no provisional Vietnamese term exists, say `No provisional Vietnamese term exists for this <name|general|status>.` and then give a best-effort Vietnamese term labelled `Provisional VI (best effort, new, unofficial)`.

**Scan field caveat:** `provisionalVietnameseDescription` in `scripts/_localization_scan.mts` output falls back to the Chinese description when no Vietnamese entry exists (`skill_name` items). Before showing it, check whether it contains CJK characters. If it does, it is Chinese, not Vietnamese: discard it and translate the description yourself as in step 3.

**Hard rules:**

- Never show a Chinese string without a Vietnamese version beside it. If you cannot produce one, say so explicitly and do not present the item as ready for confirmation.
- A provisional translation is never marked official. Entries stay out of the `OFFICIAL_*` lists unless the text is confirmed from an official client screenshot or exact client text. Storing a provisional translation in a dictionary follows the normal "After one item" flow; it is not a reason to skip showing the Vietnamese beside the Chinese.
- Use this stat glossary in every provisional translation: 攻击 → Công, 防御 → Thủ, 谋略 → Mưu, 速度 → Tốc. Keep other terms consistent with `STATUS_VI`.

**Example layout** (the Vietnamese wording below is illustrative only):

```
Skill: xxx (source key `xxx_key`) · S · Pursuit · 张三
Chinese: <Chinese description, exact>
Provisional VI (new, unofficial): <Vietnamese translation>
Options: screenshot · exact Vietnamese text · English/Chinese to translate · skip · mark provisional · delete the skill
```

## Chinese text lookup (standing rule)

Whenever you present anything written in Chinese to the operator (a skill name, general name, description, status term, or any other Chinese text in an item, scan result, or reply), first try to find an existing Vietnamese translation for that exact Chinese text before showing it:

- Search the persistent dictionaries (`SKILL_VI`, `SKILL_DESC_VI`, `HERO_VI`, `STATUS_VI`) for the source key or Chinese name, and show any hit alongside the Chinese text.
- Search the repository for the Chinese string (for example, `Grep` over `src/localization/`, `web/`, `dateyuan/`, `docs/`, and `scripts/`) and check whether a Vietnamese equivalent already exists anywhere, including attachments such as `file_localization.ts` (historical reference only, per the legacy fallback rule).
- If a Vietnamese translation is found, report its location and whether it is marked official (`OFFICIAL_*` lists). Do not treat an unofficial hit as confirmed.
- If nothing is found, say so explicitly ("no existing Vietnamese translation found") before asking for input.
- This lookup is a best-effort check to avoid duplicate or conflicting translations. It never overrides the rule against inventing official Vietnamese names.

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
  - `src/localization/skills.ts`: `SKILL_VI`, `SKILL_DESC_VI`, `OFFICIAL_SKILL_DESC_IDS`
  - `src/localization/general_names.ts`: `HERO_VI`
  - `src/localization/status_effects.ts`: `STATUS_VI`, `OFFICIAL_STATUS_IDS`
- `SKILL_VI`: confirmed Vietnamese skill name keyed by source skill id.
- `HERO_VI`: confirmed Vietnamese general name keyed by Chinese source name.
- **Same-screenshot general names (mandatory):** when an operator's screenshot or text for a skill also shows the general's name, record that general name in `HERO_VI` in the same update, keyed by the source Chinese hero name exactly as `heroes.json` gives it (keep the `XP` prefix when the hero is an XP variant, e.g. `XP程昱`). Do not wait for the `hero_name` item to come up in the scan. Strip the client's `General ` label; keep other tags such as `XP` or `S2` as shown in the client header.
  - Before adding it, check whether the key already exists. If it does and the value differs, stop and ask the operator instead of overwriting.
  - Report the general name you recorded alongside the skill name in the same reply.
  - The scan drops a `hero_name` item once its key exists in `HERO_VI`, so re-running the scan after recording it is enough; no skip entry is needed.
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
- `src/localization/index.ts`: compatibility re-exports only; do not edit dictionaries there

### Current structure and legacy fallback

- The current source-of-truth is the split `src/localization/` module. `src/localization.ts` no longer exists.
- `scripts/_localization_scan.mts` reads the three split files directly. It does not use `src/localization/index.ts` as a dictionary source.
- A read-only attachment named `file_localization.ts` is a snapshot of the old monolithic `src/localization.ts`. It may be useful for historical comparison, but it is not current source-of-truth.
- If a tool, editor, or skill loader falls back to `file_localization.ts` or `src/localization.ts`, re-resolve the current split files before editing or reporting status.
- Never copy the old monolithic file back into the repository, and never merge its old contents with the current split dictionaries without checking the exact current file.

In a new chat, run the startup script and continue from the first unresolved item. Do not rely on previous chat context.

## Future categories

When the user asks to localise weapons/treasures, add `WEAPON_VI`, `WEAPON_DESC_VI`, and `OFFICIAL_WEAPON_DESC_IDS`, then extend the scan script to include them.
