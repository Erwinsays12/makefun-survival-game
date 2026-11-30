# Ember Isle — Survive the Night

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Erwinsays12/makefun-survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Erwinsays12/makefun-survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

An original top-down 2D survival game built for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200). You wake on a wild island with nothing but your hands: gather wood, stone and berries, build a campfire before dark, craft a spear, and keep the wolves away. Survive 5 days to win.

## How to play

- **WASD / arrows** — move
- **E** (or click a tree, rock or bush) — gather
- **Click / Space** — attack with your spear
- **Q** — eat a berry · **F** — eat meat
- **C** — crafting panel · **1–4** — quick craft (campfire, torch, spear, bandage)
- **P** — pause · **M** — mute

## Surviving

- **Day/night cycle** — a full day lasts 150 seconds. At night your warmth drains unless you stand by a campfire or carry a lit torch; freezing hurts.
- **Hunger** — eat berries and meat, or starve.
- **Wolves** — they spawn after dusk and hunt you. They shy away from campfire light. Drive one off and it drops meat.
- **Weather** — rain comes and goes, heavier at night.
- **Crafting** — campfire (5 wood + 3 stone), torch (2 wood + 1 fiber), spear (3 wood + 2 stone), bandage (2 fiber).

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome. No build step, no network requests — every sound is synthesised with WebAudio and every sprite is drawn in code.

## Layout

- `game/index.html` — the page
- `game/src/main.js` — game loop, states, day/night cycle
- `game/src/world.js` — island generation (one fixed seed)
- `game/src/player.js` — movement, gathering, hunger, warmth, health
- `game/src/creatures.js` — night wolves
- `game/src/crafting.js` — crafting panel
- `game/src/render.js` — all drawing, lighting, HUD
- `game/src/audio.js` — synthesised sound effects
- `game/src/input.js` — keyboard and mouse
- `game/src/rng.js` — seeded random numbers
- `main.ts` — the hand-in program (copies `game/` + `screenshots/` to `/output` and writes `dossier.json`)

## License

MIT — see [LICENSE](LICENSE).
