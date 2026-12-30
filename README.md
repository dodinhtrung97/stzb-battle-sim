# Shuaitu Simulator (率土模拟器)

> **Vietnamese localisation of [ybytlai78-dev/stzb-battle-sim](https://github.com/ybytlai78-dev/stzb-battle-sim)**, the original project this repository is forked from. This fork adds the Vietnamese localisation of the simulator's in-game text; the battle engine and data come from the upstream project.

> A web-based turn-based battle simulator in the style of 《率土之滨》 (Shuaitu Zhi Bin / *Land of Honor*): build your own teams, run 8 full rounds, and check every single damage instance line by line. Same seed, same battle, every time.

**▶ [Try it online](https://ybytlai78-dev.github.io/stzb-battle-sim/)** No install · No sign-up · Opens directly in a mobile browser ｜ **⬇ [Android APK](https://github.com/ybytlai78-dev/stzb-battle-sim/releases/latest)** Officially signed APK

![Team builder](docs/screenshots/main.png)

---

## Disclaimer & Licence: Unofficial work, assets belong to NetEase, code under MIT

> [!IMPORTANT]
> **Unofficial work** — This project is an unofficial technical research and study work made by players. It has no relationship with **NetEase Inc. and its affiliates** (the developer and operator of 《率土之滨》), and it is not authorised, endorsed or sponsored by them. It is not the game client, a private server or a cheat tool, it provides no game service, and it does not pretend to be the official client.
>
> **Assets belong to NetEase** — The name, generals, portraits, logos, skill text and values of 《率土之滨》 are owned by NetEase Inc. and its affiliates, and **are not covered by this project's MIT licence**. This repository honestly includes some of these assets (portraits `public/portraits/`, logo `public/rate-logo.png`, data and text `web/data/*.json`). They serve only the functional demonstration of this project: do not redistribute them separately, and do not use them to train models or build datasets.
>
> **Code under MIT** — Code written by this project itself (`src/` `web/` `tests/` `scripts/`) is released under the [MIT Licence](LICENSE) and may be freely used, modified and distributed.
>
> **No profit or commercial use in any form** — For study, exchange and personal non-commercial use only. Selling this project or any bundle of it, paid downloads or paid distribution are prohibited, as are advertising, donations, memberships, sponsorship and any other form of monetisation.
>
> **Takedown on infringement** — If a rights holder believes this project infringes their rights, please contact us via an [Issue](https://github.com/ybytlai78-dev/stzb-battle-sim/issues). We will take down the relevant content immediately after receiving notice (both repository files and the online site).
>
> **Provided "as is"** — No warranty is given. All values and simulation results are research-grade reconstructions; they do not represent official data or official rules. Use at your own risk.

The full terms, asset list and source register are in **[NOTICE.md](NOTICE.md)**.

---

## What is this

A **web-based battle inference tool**. It reconstructs the turn-based battle rules of 《率土之滨》 — turn order, skill triggers, damage formulas, statuses and conflicts — as a deterministic engine: set up your teams, press one button, and it runs and gives an 8-round battle report you can check line by line.

No download and no sign-up: open the web page and use it. If you want it on your phone there is also an Android installation package.

| Entry | What it does |
|-------|--------------|
| **Team builder** | Choose from 104 listed five-star generals, filter by faction (Han / Wei / Shu / Wu / Qun / Jin) and troop type (Cavalry / Infantry / Archer), or search by name. Arrange three generals per side in Vanguard / Centre / Rear; level, redness, stat points and morale are all adjustable |
| **Battle report** | Summary for the result, detailed view for the process, statistics for the numbers: round by round, who acts first, who is hit, how much damage is dealt, and how troops are lost |
| **Presets** | Save common line-ups and deploy them with one click |
| **Skills** | Quick reference for the type, attack range, trigger rate, targets and full-level text of 386 skills |
| **Damage test** | Replace the opponent with a training target whose parameters you can freely set (attack / defence / strategy / speed / troops), specifically to measure how much damage a skill set can really deal |
| **AI team advisor** | Ask it in one sentence to help build a team, swap skills, or compare two plans; all numbers come from real engine runs, not from the model's own guesses |
| **Tutorial / Announcements** | A beginner walkthrough, and a change log for each version |

**Battles can be reproduced**: every battle report carries a random seed, and the same seed always gives exactly the same result. A battle can therefore be discussed and reviewed again and again, rather than being a one-off product of luck.

---

## Screens

### Battle report

Summary shows troops and the result, detailed view shows the round-by-round action log, and statistics shows the numbers.

![Battle report](docs/screenshots/report.png)

### Damage test laboratory

The opponent is an adjustable training target, used for single-point numerical verification.

![Damage test laboratory](docs/screenshots/damage-lab.png)

---

## Download & install

| Method | Description |
|--------|-------------|
| **Web version (recommended)** | <https://ybytlai78-dev.github.io/stzb-battle-sim/> — no install, no sign-up. On a phone browser you can "Add to Home Screen"; once opened the first time it works offline |
| **Android package** | Download the APK from [Releases](https://github.com/ybytlai78-dev/stzb-battle-sim/releases/latest) (current Android package **2.16** / site version **1.31**, officially signed). On first install you must allow "install unknown apps" in system settings; after installing it appears on the desktop as "战斗模拟器" (Battle Simulator) |

---

## How faithful is it

- **All values and mechanics are implemented from the research documents; nothing is made up.** The derivation and cross-checking process is recorded in the research documents under [`dateyuan/`](dateyuan/). Simplified rules from community simulators are not adopted.
- The library registers **168** five-star generals, of which **104** are listed: 7 whose main skill is not yet implemented, and 57 whose growth rate (dependent on intelligence / attack) is not yet confirmed, are not released by default (you can open "Show delisted generals" in the team builder to view them).
- Some mechanics (support cover, counter-attack, taunt, etc.) are not modelled yet, so skills involving them are not yet included. The gaps are catalogued by missing mechanic in [Pending mechanics list](docs/待补充机制清点.md).

---

## For developers

| Layer | Location | Description |
|-------|----------|-------------|
| Battle engine | `src/engine` `src/data` | Pure-logic TypeScript (strict), zero UI / framework dependencies; randomness only through a seeded RNG, reproducible byte-for-byte from the same seed |
| Simulator front end | `web/` | Team builder → turn-based simulation → report / statistics / damage test / AI advisor |
| Android shell | `android/` | Capacitor wrapping a WebView; the product is the APK above |

```bash
npm install
npm run web          # start the simulator (Vite dev server)
npm run web:build    # build the web bundle
npm run dev          # run one battle from the command line, print a text report
```

---

<sub>Online site <https://ybytlai78-dev.github.io/stzb-battle-sim/> ｜ Full disclaimer [NOTICE.md](NOTICE.md) ｜ Code licence [LICENSE](LICENSE) ｜ Mechanics research [dateyuan/](dateyuan/) ｜ Developer docs [docs/](docs/)</sub>
