# GELANGGANG — ROUND 2 notes (perfection round, 2026-11-29)

Base: HEAD 31540da (R1 entry 01a2281c). Build + verify only — NOT pushed, NOT submitted.

## A. Fighter presence (judge criterion 4 — the big lever)

Verified from the R1 2-fight.jpg: fighters were ~120px neon stick figures standing on a
procedural dark slab BELOW the painted stone disc.

- `fighters.js`: `ARENA.groundY` 560 → **505** — the painted disc's standing line. Feet and
  contact shadows now sit ON the disc, just behind its front rim.
- `render.js` painted path: the procedural platform slab, stone-top bar, runes and the
  translucent temple-row boxes are no longer drawn over the painting. Instead: a soft
  radial **fight-lane shade** behind the fighters + a contact shade along the standing
  line, so the bright disc never fights the silhouettes. Dusk grade 0.18 → 0.22.
  The procedural fallback (no painting) keeps its platform/runes unchanged.
- `render.js` drawFighter: figure scale 1.25× → **1.6×** (~195px silhouettes), contact
  shadow widened (rx 54 → 76). Filled volume added, all procedural and poseable:
  - all four: a filled **hip-cloth/skirt panel** from the belt (SEKAR/TARA short war-skirt,
    BIMA broad waist cloth, LARAS long robe to 38px) with accent hem — skipped while
    down/KO'd so a fallen body doesn't wear a sail.
  - BIMA: torso halves 15/20 → 17.5/23.5, shoulder pads r15 → r18, back fist r9.5 → r11.5.
  - SEKAR: filled shoulder guard on the leading shoulder; blades lengthened 41 → 47.
  - LARAS: staff lengthened (−18..46 → −22..54, orb at 58).
  - TARA: a filled **cape** (crimson gradient sweep trailing the shoulders, hem sways)
    and a gold **shield** disc with boss on the back forearm; spear lengthened
    (−26..68 → −30..76, head to 103).
- `hud.js`: AI state pill raised (f.y − 196 → − 224) to clear the taller heads.
- `impact.js` + `render.js`: **floating damage numbers** — every resolved hit (chip
  through block included, shown smaller/grey) floats a number over the defender in the
  attacker's light accent, rising and fading over 34f. Part of the live game, not a
  screenshot trick.

## B. GLM audit findings — status per item

Already fixed in R1 (commit e1ad145), verified in current code, NOT redone:
1. cooldownCut tempo change — `DIFFICULTY` carries reaction only; one fixed 10f
   transition cooldown for all difficulties (ai.js).
2. GUARD stall — failsafe: GUARD/BAIT held > 90f releases to APPROACH (ai.js).
3. Grab tech edge-press — tech accepts held block (`input.block`) + away (combat.js).
4a. Armor cancelling BIMA's own charge — absorb returns 'armored', charge continues.
6. punishBonus on non-whiffs — now requires `!D.attack.hitDone` (true whiff only).
7. Timeout tie → P1 — exact tie is a DRAW: no win, banner 'DRAW', round replays
   (rounds.js `replayRound`).
8 (stats). Match stats accumulate — `matchStats` folded at startRound, end screen
   reports match totals (rounds.js).
9 (down). Down protection — blocking excludes 'down'; melee/AoE/projectile steps all
   skip downed foes (combat.js).
10 (AI tech). AI grab-techs with a per-grab reaction roll, holding block+away through
    the window (ai.js).
GLM #8 (stepKO double-stepping) was the R1-verified false alarm: `stepKO` had no
caller — now **removed cleanly** (item 14 below).

Fixed in R2:
4b. Armor off-by-one — `armor: [12,20]` → **[12,19]**, exactly the charge's active
    frames (moves.js). Specials still break armor; non-specials are absorbed.
5. TARA counter window — `counter: [10,14]` added to tara.heavy and **read in
   resolveHit**: ×1.5 only when TARA's thrust lands inside its own counter frames
   against a foe mid-attack (startup or active); never vs recovery (combat.js).
11. Meter trickle — only while the fighter can act: `stunT === 0` and state not
    down/ko. No more meter for lying in hitstun/blockstun/down (combat.js).
12. Corner meterMult ×1.5 — **removed**. `meterMult` is now Sudden Dusk ×2 only;
    corner pressure remains as the visual neon pulse. README bullet corrected to match.
13. `bannerT` initialised — `bannerT: 0` in createMatch and reset in startRound
    (rounds.js).
14. `stepKO` dead code — verified unused (no caller in game/, tests/ or root) and
    removed from rounds.js.

Untouched per instructions: all move frame data (startup/active/recovery/damage/range/
pushback/meter — GLM-verified correct), roster, names, arena/portrait assets, audio,
modes, best-of-3, 60s timer, Sudden Dusk.

## C. Screenshots (real renders via tools/capture.mjs, JPEG q88, all ≤ 256 KiB, 1280×720)

Staging changes (shots.js): 'fight' now freezes on the connecting frame itself (steps
until the BURST Dash Slash lands, +1 frame) from wider spacing (450/632) — blade in
BIMA, hitstun lean, impact arc + sparks + chalkline on the contact point, the real
damage number **14** floating, PUNISH pill, both bars + timer + pips. 'ko' pair moved
to the reach edge (460/568) so winner and fallen loser read side by side; no AI pill
over the KO'd CPU; skirt settles when down.

| File | Bytes | Content |
|---|---|---|
| 1-select.jpg | 183,489 | unchanged composition (portraits, moves with ranges) |
| 2-fight.jpg | 166,991 | BURST Dash Slash connecting, dmg 14, PUNISH pill |
| 3-ko.jpg | 165,540 | K.O. banner, loser flat on the disc, winner standing |
| 4-end.jpg | 93,116 | LARAS WINS, accumulated match stats (2102 dmg / 206 hits) |

All four viewed full-size by the builder; fighters read as bodies at 50% scale too.

## D. Tests

`tests/sim.test.mjs` extended 7 → 16 tests, **ALL PASSED**:
armor absorb-continues + window [12,19] + special breaks armor · counter window
[10,14] in/out + no counter vs recovery · punish only on true whiff · grab tech while
already holding block (escape at 40% damage) · timeout equal-HP DRAW (no win, replay)
· downed fighter cannot block / melee + projectile pass · AI techs 5–35 of 40 seeded
grabs · GUARD exits vs passive foe · meter trickle gated (0 in hitstun/down, 1 per 4f
free). `tests/staging.check.mjs` **PASSED** (real KO; end = genuine AI match, LARAS
1–2, winnerDamage 2102, winnerHits 206 accumulated).

## E. Gates

- `node main.ts` two runs, fresh MAKEFUN_OUTPUT_DIR each: **byte-identical** outputs
  (diff -r clean); dossier.json md5 **74d379dfc4e7fb931fcbff45e68e7759**, **909,995 B**
  (≤ 1.5 MiB). (R1 was 7441fafd…, 917,161 B.)
- game/: 23 entries (≤ 993), 30,501,806 B (≤ 48 MiB), index.html 840 B (≤ 1 MiB),
  all references inside game/.
- Screenshots: 4 files, each ≤ 262,144 B, long side 1280, short side 720.
