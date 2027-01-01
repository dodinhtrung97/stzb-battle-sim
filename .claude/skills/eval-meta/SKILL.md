---
name: eval-meta
description: Search the operator's own account (stzb_my_account) for the strongest teams against the 17 Team meta presets, then list the top ten teams. Strategems, weapons and heroes may overlap across teams. Use when the operator asks for their best teams, a team search for their account, or the top configurable teams. Results are cached in a git-ignored ledger so each run continues the last one, and each run is capped at 4 minutes.
---

# eval-meta

## The idea

Start from somewhere, try to beat it, and keep recording and learning. A combination is only called ineffective once it has reached its potential.

- **The operator's presets are the bar, never the ground.** They are measured once, as saved, or repaired if faulty (see Rules), and the best ones at full depth. No line starts from a preset, and nothing is learned from one. Never write a hypothesis from a preset's heroes, and never suggest seeding the search with presets.
- **A line is one hero trio being developed.** It starts from any build and keeps a champion, its best build so far. Each try changes the champion: a strategem, a trade between heroes, a weapon, free points, troop or traits, a Trần Thọ effect, positions, or two or three of these at once.
- **Lenient by design.** A new line gets 30 guaranteed tries, however badly it starts. After that it stays **open** until 60 tries in a row fail to improve it. Only then is it **peaked**, and its score is its potential. Every open hypothesis line gets at least 20 tries per run (`--hyp-tries`), however low it scores.
- **Combinations are judged only on peaked lines.** A hero needs 6 peaked lines and a pair needs 4 before either can be called ineffective, and even then an unfinished line that does well clears it. Everything else is **undecided**.
- **Good parts move on.** Some new lines are bred: one hero of a strong champion is swapped and the other two builds are kept.

`scripts/eval_evolve.mts` runs the search and `scripts/eval_lines.mts` holds the rules. `scripts/eval_top_teams.mts` is the previous, preset-seeded search; do not use it here.

## Goal

- **Bar:** the best preset, as saved or repaired. A finding succeeds only when the report says it **beats the bar**, which means a gap of more than two standard errors.
- **Target:** beat the bar, then keep going.
- **Progress before that:** lines start near 0% win, so early findings are far below the bar. Judge a run by whether lines improved, not by the best win.

## Language rule

The operator reads English and Vietnamese only in game terms. Present results in **English**, with hero, strategem, weapon, troop and trait names in **Vietnamese** exactly as the script prints them. Never show Chinese text.

## Steps

1. **Get the two inputs.** Their paths from the last run are in `.eval-ledger/inputs.json` (`account`, `presets`; paths only).
   - If the record and both files exist, tell the operator the paths and ask: *"Have `stzb_my_account` or `stzb_team_presets` changed since the last run? (yes / no)"*. On "no", use them. On "yes", ask for the new file; a file they do not mention keeps its path.
   - Otherwise ask for both. The operator runs `copy(localStorage.stzb_my_account)` and `copy(localStorage.stzb_team_presets)` in the browser console and saves each to a file outside the repository. The account is required. Without presets there is no bar and weapon affixes are unknown, so say so.
   - Do not print the files. After the run starts, save the paths to `.eval-ledger/inputs.json`.
   - Do not ask for levels, redness or free points. Level matches the opponents, redness is fixed at 0, and the search sets free points, troops, traits and Trần Thọ effects. Any Trần Thọ effect can go on any hero, so do not ask which ones are owned; the only scarce one is Tung hoành (see Rules).
2. **Update the hypotheses** (usually 3–6) in `.eval-ledger/hypotheses.json`, as `[{ "id", "label", "heroes": ["<heroId>", ...], "skills": [] }]` with 1–3 owned heroes each.
   - Base each on a mechanic: one hero's effect triggers, spreads or amplifies another's.
   - Do not use a hero pair that appears in a preset.
   - Check the hero id. Several cards share a name (`h24` and `h794` are both Tuân Úc); put the faction in the label.
   - They are yours to change. Add, reword, replace or drop any of them whenever `learnings.md`, the last report or a new idea gives a reason, whether or not their lines have peaked. Never ask first.
   - Dropping one only ends its guaranteed tries: its lines stay in the ledger and compete like any other. It is not a verdict, so do not call the combination ineffective. Use a new `id` for a new idea; do not reuse an old one.
   - Tell the operator what changed and why, in a line or two.
3. **Run the search** from the repository root (about 4 minutes; one run at a time):

   ```
   npx tsx scripts/eval_evolve.mts --account <account.json> --presets <presets.json> --hypotheses .eval-ledger/hypotheses.json --budget 240
   ```

4. **Read** `.eval-ledger/last-report.md` and `.eval-ledger/learnings.md`.
5. **Answer in English**, leading with whether anything beat the bar:
   - The bar and the best finding, each with its margin and battle count.
   - The top ten as a table with every team's full makeup: strategems, weapon, troop and traits, free points and Trần Thọ effect for all three heroes, plus the team's total cost, its Tung hoành cards and its win rate after the charge. Rank by the win rate after the charge, as the report does.
   - Lines: how many are incubating, open and peaked, and which open lines are climbing fastest (score, start → now).
   - Hypotheses: best score, best verified win, and whether they are still open.
   - Verdicts: any hero or pair newly judged strong or ineffective, with its number of peaked lines.
6. **Close with a learning review.** Compare with earlier rows of the Runs table in `learnings.md`: the mean score of the 10 best lines (the main signal), the number of improvements, and the number of peaked lines. Say whether each moved. Then name one concrete change for next time and the reason. If it is a hypothesis change, write it to `hypotheses.json` now and say so. Ask before changing the scripts, their limits or this skill.

## Rules

- **Every number comes from the script's output.** Do not compute or estimate win rates. State the battle count next to each rate.
- **Never call an open or incubating line, or an undecided combination, weak or ineffective.** Say it is still being developed.
- **The score is not a win rate.** It mixes wins with the share of losses inflicted so that losing teams can still improve. Use it only to compare lines.
- **"Level with the bar" is not an improvement.**
- **Do not repeat or discard work.** The ledger `.eval-ledger/evolve.jsonl` holds every line and try, and each run continues from it. Do not delete it unless asked. It restarts by itself when the engine, its data or the opponents change; say so when "earlier runs" shows 0 lines unexpectedly.
- **Cap: 4000 battles per composition** (`--cap`). The operator set it; do not raise it unless asked.
- **Team cost limit: 10** (`--cost`), set by the operator. The search never fields a team above it. A preset above it is faulty and gets repaired (next rule). The Team meta opponents are played as saved, even above the limit.
- **Faulty presets are repaired, not set aside.** A preset is faulty when it is over the cost limit, uses a weapon the account does not own, or has more than 2 Tung hoành cards. The script tries to fix it with a weapon change or Trần Thọ effects: each owned weapon in place of the missing one, a card taken off, and Xuất sư · Tranh tiên (cost -0.5) on each hero in turn. The strongest legal version counts as a real bar. Name each repaired preset and its fix, as the input notes give them. Only a preset that cannot be fixed this way is kept out of the bar; say why. The operator's presets file is never changed. `--bar-only` measures the presets and stops.
- **Trần Thọ effects are part of every test.** Presets use the effects saved in them, apart from repairs. The search gives each hero at most one, only effects that matter in battle or lower the cost (Tranh tiên). Effects with a 4–10% range are played at 5%, and Chí lệ at 9 points spread evenly. Mẫn học (4-star to 5-star) is left out: every hero here is already 5-star.
- **Tung hoành cards are scarce.** The operator owns 2 for all teams together. A team may use at most 2, and each costs 2 points of win rate and of score, for presets too (`CARD_LIMIT` and `CARD_PRICE` in `scripts/eval_lines.mts`). The order and the comparison with the bar use the win rate after the charge; always give the real win rate as well. Other Trần Thọ effects are not limited.
- **Missing alignment is not charged.** The battles already withhold the alliance and troop bonuses, so a charge would count it twice.
- **Two runs with a different "Charge per card" are not comparable.** Do not read a drop in the mean score across that change as a setback.
- **The account data is private.** Do not commit it or send it to any external service.
- **Known limits:** weapon affixes are read from the presets file as an inventory, so an owned weapon that no preset uses is played without an affix. The opponents keep the free points saved in Team meta, which can exceed our redness-0 budget.
