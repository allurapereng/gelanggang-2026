# GELANGGANG

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/allurapereng/gelanggang-2026/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/allurapereng/gelanggang-2026/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

Built for the make.fun bounty [Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) — referral: [make.fun/r/jmspvkv8](https://make.fun/r/jmspvkv8).

A two-player fighting game on a floating sky-temple arena at dusk. Four original fighters,
best-of-3 rounds of 60 seconds, playable **VS CPU** or **2P LOCAL** on one keyboard.
The fighters, animation and sound are procedural — canvas-drawn fighters in every pose,
WebAudio-synthesized effects — and the static art (a painted dusk sky-temple backdrop and
four fighter portraits in `game/assets/`) is AI-painted for this game. All files are local:
no network requests. If a painting is missing, the game falls back to its procedural sky
and portrait renders automatically.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

or serve `game/` with any static file server. Hand-in (make.fun):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| | P1 | P2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Light | F | K |
| Heavy | G | L |
| Special | H | O |

Double-tap a direction to dash. Enter confirms, Esc goes back, M mutes.

## The fighters

- **SEKAR** (cyan, HP 900) — blade dancer. Fastest light in the game (4f), Dash Slash
  special with dash invulnerability frames 6–10.
- **BIMA** (crimson, HP 1100) — grappler. Shoulder Charge with armor against non-special
  hits (a 6f telegraphed flash comes first; any special breaks the armor) and a 22-damage
  Command Grab with an 8-frame tech window (block + away escapes at 40% damage).
- **LARAS** (violet, HP 950) — wind zoner. Wind Blade projectiles, at most 2 active, damage
  decaying 9 → 6 after 300px of travel; Updraft Spin is her anti-air.
- **TARA** (gold, HP 1000) — spear punisher. The longest poke (88px) and a Punish Lance
  that deals +50% against an opponent caught in the last 6 frames of whiff recovery.

## Systems

- **Frame data** (`game/src/moves.js`): every move has startup / active / recovery, damage,
  range in px, pushback and meter gains. Every special has recovery ≥ 16f — always punishable.
- **Blocking & chip**: chip damage is 0.25× and can never reduce a fighter below 1 HP.
- **SENJA meter & BURST**: meter 0–100 from fighting. A special started at 50+ meter becomes
  a **SENJA BURST**: ×1.5 damage, bigger visuals, consumes exactly 50 meter.
- **Combo counter**: hits chained within 1.2s increment the counter shown in the HUD and are
  totalled in the end-of-match stats.
- **Sudden Dusk**: in the final 15 seconds of a round, meter gain doubles and chip rises to
  0.35× — turtling melts.
- **Corner pressure**: a fighter held at an arena edge for 6 continuous seconds is marked
  by a neon pulse at that corner — a warning to fight your way out. (Visual only: the
  only meter multiplier in the game is Sudden Dusk's ×2.)
- **CPU AI** (`game/src/ai.js`): a readable 6-state machine — APPROACH, STRIKE, BAIT,
  PUNISH, GUARD, RETREAT — that detects whiffs, block spam and jump-ins. Its current state
  is always shown on a pill above the CPU fighter, so you can learn to read and bait it.
  Difficulty (Easy / Normal / Hard) changes reaction only, never aggression.
- **Feel** (`game/src/impact.js`): hit-stop scaled by damage while the background keeps
  animating, impact arcs, frame chalklines showing a special's reach, silhouette glow,
  sparks, screenshake, drifting mist and petals.
- **Flow**: title → character select (portraits, stat bars, move lists with ranges in px,
  both control maps) → fight (ROUND / FIGHT banners, KO slow-motion, win pips, timeout
  decided by remaining HP) → match end with a stats table (damage, hits, longest combo,
  rounds). Enter rematches, Esc returns to select.

## Layout

- `game/src/fighters.js` — fighter definitions · `moves.js` — frame data
- `game/src/combat.js` — hit resolution, chip, meter, burst, projectiles, combos
- `game/src/ai.js` — the 6-state CPU · `rounds.js` — round/match flow
- `game/src/render.js` — arena + fighters · `hud.js` — bars, meter, pill, banners
- `game/src/impact.js` — feel layer · `audio.js` — synthesized sound · `input.js` — keys
- `game/src/shots.js` — deterministic screenshot staging (`?shot=select|fight|ko|end&seed=N`)
- `tests/sim.test.mjs` — headless tests: frame-data invariants, chip floor, burst math,
  projectile cap, AI determinism, and a full CPU-vs-CPU match simulation.
