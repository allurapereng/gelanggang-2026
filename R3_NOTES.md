# GELANGGANG — ROUND 3 notes (visuals & screenshots round, 2026-11-30)

Base: HEAD 11c3883 (R2 entry 01a228f0). Build + verify only — NOT committed, NOT pushed,
NOT submitted. Scope: visuals and screenshots ONLY. All mechanics, frame data, roster,
moves, AI, audio and modes are untouched (moves.js / combat.js / ai.js / fighters.js /
rounds.js / audio.js / input.js / random.js / hud.js have zero changes).

## A. Hit/block readability (render.js + impact.js only)

- **Layered hit sparks** (impact.js `onHitEvent`, render.js `drawImpactFx`): spark count
  5+dmg/2 → 11+dmg, longer life, per-spark size; drawn in three layers (soft halo,
  coloured body, white core). New **ray streaks**: 5+dmg/6 bright lines with white cores
  radiating from the contact point. Impact arcs gained a white-hot core line and a
  thicker body; the defender glow grew (r 60+dmg·2 → 72+dmg·2.5).
- **Block visual**: a blocked hit now flashes a defender-coloured glow on the shield
  point plus a 7-spark ring (impact.js). In render.js the block read is a filled
  translucent **shield bubble** in the blocker's light accent (stronger in blockstun),
  capped by a bright double arc — unmistakable in a frozen frame.
- **Damage numbers**: 24px → 35px bold (chip 17 → 23), outline 5 → 8, with a short
  pop-in scale over the first frames.
- **Rim light**: limb rim pass 3px → 4.5px, and the torso now gets a rim stroke in the
  fighter's light accent, so all four silhouettes separate from the painted disc.

## B. Screenshots (real renders via tools/capture.mjs, JPEG q88, 1280×720, seed 7)

shots.json now maps: 1-select (?shot=select), 2-fight (?shot=fight),
3-depth (?shot=depth — NEW scene), 4-ko (?shot=lastko — NEW scene).
Retired: 3-ko.jpg / 4-end.jpg (files removed).

| File | Bytes | Content |
|---|---|---|
| 1-select.jpg | 183,489 | unchanged composition: portraits, stat bars, move lists with ranges in px |
| 2-fight.jpg | 168,013 | SENJA BURST Dash Slash connecting: starburst of rays+sparks at the blade, damage **14**, PUNISH pill, BIMA's bar at 626 |
| 3-depth.jpg | 165,456 | NEW — LARAS's Wind Blade projectile in flight, ~120px from TARA, who is frozen mid-Counter-Thrust inside her counter window (attack t=12 of [10,14]); CPU pill on PUNISH; both bars show traded damage (830 / 764) |
| 4-ko.jpg | 167,058 | NEW — the match-deciding K.O. of a genuine AI-vs-AI match (SEKAR vs BIMA, seed 7): frozen 10 frames into the round-3 K.O. — "K.O." banner, BIMA at 0 HP in the fallen pose at SEKAR's feet, SEKAR standing at 605 HP, pips 1-1, ROUND 3, timer at 6 (Sudden Dusk), "29 HITS!" combo counter |

Staging honesty notes:
- 'depth' (shots.js): real modules only — LARAS's heavy spawns a real projectile;
  TARA's Counter Thrust is started when the blade passes x=610 and the freeze lands
  inside the move's actual counter frames. HP set by hand for a mid-match bar state,
  the same staging liberty the R1/R2 'ko' scene uses (B.hp = 4). main.js runShot now
  synthesizes NO impact layer for 'depth' — no hit has landed in that frame.
- 'lastko' (shots.js): the sim is deterministic, so it runs twice — pass 1 counts the
  match's K.O.s, pass 2 freezes ten frames into the last one. The full match behind
  the frame: SEKAR wins 2-1 with 2,535 damage / 247 hits (sim scan, seed 7, brain
  offsets +31/+97 as in 'end'). m.stats is null at KO phase, so no stats table exists
  in this frame — the accumulated evidence is the 29-hit combo counter, the 1-1 pips,
  ROUND 3 and both bars. An end-panel variant (fighters underlay) was captured and
  rejected: at MATCH_END the loser stands idle at the frame edge, which reads as a
  glitch; the K.O. frame was chosen instead.
- 'fight' shot synthesis (main.js runShot) now mirrors the live impact bus's new
  output for the staged hit: 14 sized sparks + 7 ray streaks at the contact point.
- All four viewed full-size and as a 300px-wide contact sheet (cover large, three
  small): fighters big and distinct, burst and "14" legible, pills readable, no HUD
  overlap.

## C. Gates (all run on the final tree)

- `node tests/sim.test.mjs` — **16/16 PASS** (ALL TESTS PASSED).
- `node tests/staging.check.mjs` — **PASSED** (ko scene: real KO, banner "K.O.";
  end scene: LARAS wins 1-2, winnerDamage 2102, winnerHits 206 — unchanged).
- `node main.ts` two runs, fresh MAKEFUN_OUTPUT_DIR each: **byte-identical**
  (diff -r clean); dossier.json md5 **7938f5e404f619bb9986366dbd66c51f**,
  **1,016,901 B** (≤ 1.5 MiB). (R2 was 74d379df…, 909,995 B — the dossier grew
  because game source grew; determinism is the gate, not size vs R2.)
- Screenshots: 4 files, each ≤ 262,144 B, 1280×720 (long 1280 ≤ 1280, short 720 ≥ 480).
- game/: **23 entries** (≤ 993), **30,508,724 B** (≤ 48 MiB); index.html unchanged.
- Files changed vs 11c3883: game/src/render.js, game/src/impact.js, game/src/shots.js,
  game/src/main.js (staging synthesis only), shots.json, screenshots/ (2 replaced,
  2 renamed/recomposed), R3_NOTES.md (new). Nothing else.
