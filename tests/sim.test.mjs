// GELANGGANG headless tests: frame-data invariants and a full CPU-vs-CPU match simulation.
// Run: node tests/sim.test.mjs  (exit code is non-zero if any test fails)
import { MOVES, BURST_COST } from '../game/src/moves.js';
import { FIGHTERS } from '../game/src/fighters.js';
import {
  createCombatContext, createFighterState, resolveHit, startAttack, stepCombat,
} from '../game/src/combat.js';
import { createAI, aiStep } from '../game/src/ai.js';
import { createMatch, stepMatch, PHASE } from '../game/src/rounds.js';
import { createRandom } from '../game/src/random.js';

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (err) {
    failures += 1;
    console.log(`FAIL ${name}: ${err.message}`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function blank() { return { left: false, right: false, jump: false, block: false, pressed: new Set() }; }

function freshPair(aId, bId) {
  const ctx = createCombatContext(createRandom(3));
  const A = createFighterState(aId, 500, 1);
  const B = createFighterState(bId, 620, -1);
  ctx.fighters = [A, B];
  return [ctx, A, B];
}

// (a) Every special has recovery >= 16f: always punishable.
test('specials are punishable (recovery >= 16f)', () => {
  for (const f of FIGHTERS) {
    const rec = MOVES[f.id].special.recovery;
    assert(rec >= 16, `${f.id} special recovery ${rec} < 16`);
  }
});

// (b) Chip damage never kills: HP floor is 1.
test('chip damage never kills (HP floor 1)', () => {
  const [ctx, A, B] = freshPair('tara', 'sekar');
  B.hp = 3;
  B.blocking = true;
  const ev = resolveHit(A, B, MOVES.tara.special, { isSpecial: true }, ctx);
  assert(ev.blocked, 'hit should be blocked');
  assert(B.hp >= 1, `chip reduced HP to ${B.hp}`);
  assert(B.state !== 'ko', 'fighter died to chip damage');
});

// (c) SENJA BURST consumes exactly 50 meter and multiplies damage by 1.5.
test('burst consumes exactly 50 and multiplies damage', () => {
  const [ctx, A, B] = freshPair('sekar', 'bima');
  A.meter = 80;
  const before = B.hp;
  const started = startAttack(A, 'special', ctx);
  assert(started === 'burst', `expected burst start, got ${started}`);
  assert(A.meter === 80 - BURST_COST + MOVES.sekar.special.meter[0], `meter after burst start: ${A.meter}`);
  let ev = null;
  for (let i = 0; i < 30 && !ev; i += 1) {
    const events = stepCombat(ctx, blank(), blank());
    const hit = events.find((e) => e.type === 'hit');
    if (hit) ev = hit.ev;
  }
  assert(ev, 'burst special never connected');
  const expected = Math.round(MOVES.sekar.special.damage * 1.5);
  assert(ev.damage === expected, `burst damage ${ev.damage} != ${expected}`);
  assert(before - B.hp === expected, 'HP loss does not match burst damage');
});

// (d) LARAS projectile cap is 2.
test('LARAS projectile cap is 2', () => {
  const [ctx, A, B] = freshPair('laras', 'tara');
  B.x = 1150; // far away, so blades are still in flight when counted
  for (let round = 0; round < 3; round += 1) {
    startAttack(A, 'heavy', ctx);
    for (let i = 0; i < 40; i += 1) stepCombat(ctx, blank(), blank());
    const active = ctx.projectiles.filter((p) => p.alive).length;
    assert(active <= 2, `projectiles active: ${active} > 2`);
  }
  assert(ctx.projectiles.length > 0, 'no projectile was ever spawned');
});

// (e) AI transitions are deterministic under a fixed seed.
test('AI is deterministic under a fixed seed', () => {
  function run() {
    const rng = createRandom(42);
    const ctx = createCombatContext(rng);
    const A = createFighterState('bima', 400, 1);
    const B = createFighterState('sekar', 800, -1);
    ctx.fighters = [A, B];
    const ai = createAI(createRandom(42), 'normal');
    for (let i = 0; i < 600; i += 1) {
      const input = aiStep(ai, B, A);
      stepCombat(ctx, blank(), input);
    }
    return ai.history.join(',');
  }
  const first = run();
  const second = run();
  assert(first === second, 'same seed produced different AI state sequences');
  assert(first.split(',').length > 1, 'AI never changed state');
});

// (f) A full CPU-vs-CPU simulated match ends with a winner within 3 rounds x 60s.
test('CPU vs CPU match ends with a winner', () => {
  const m = createMatch('sekar', 'tara', 1234);
  const aiA = createAI(createRandom(101), 'normal');
  const aiB = createAI(createRandom(202), 'normal');
  let frames = 0;
  const maxFrames = 60 * 60 * 3 + 60 * 30;
  while (m.phase !== PHASE.MATCH_END && frames < maxFrames) {
    frames += 1;
    let inA = blank(); let inB = blank();
    if (m.phase === 'fight') {
      inA = aiStep(aiA, m.ctx.fighters[0], m.ctx.fighters[1]);
      inB = aiStep(aiB, m.ctx.fighters[1], m.ctx.fighters[0]);
    }
    stepMatch(m, [inA, inB]);
  }
  assert(m.phase === PHASE.MATCH_END, `match did not end after ${frames} frames (phase ${m.phase})`);
  assert(m.winner === 0 || m.winner === 1, 'no winner recorded');
  assert(m.wins[m.winner] === 2, `winner has ${m.wins[m.winner]} round wins`);
  console.log(`     match ended in ${frames} frames, winner ${m.ctx.fighters[m.winner].def.name}, rounds ${m.wins.join('-')}`);
});

// (g) Frame-data ranges match the design values for all 12 moves.
test('frame-data ranges match the design file', () => {
  const expected = {
    sekar: { light: 62, heavy: 78, special: 150 },
    bima: { light: 70, heavy: 58, special: 420 },
    laras: { light: 74, heavy: 420, special: 90 },
    tara: { light: 88, heavy: 96, special: 110 },
  };
  for (const [fid, moves] of Object.entries(expected)) {
    for (const [key, range] of Object.entries(moves)) {
      assert(MOVES[fid][key].range === range, `${fid}.${key} range ${MOVES[fid][key].range} != ${range}`);
    }
  }
});

// (h) BIMA armor ABSORBS a non-special hit and the charge continues; the window is
// exactly the active frames [12,19] — at t=20 (recovery) the hit lands; a special
// breaks the armor outright.
test('BIMA armor absorbs and continues, window [12,19], specials break it', () => {
  assert(JSON.stringify(MOVES.bima.special.armor) === '[12,19]', `armor window is ${MOVES.bima.special.armor}`);
  const [ctx, A, B] = freshPair('sekar', 'bima');
  B.attack = { moveKey: 'special', move: MOVES.bima.special, t: 15, burst: false, hitDone: false, dashed: 0, spawned: false };
  const hp0 = B.hp;
  let ev = resolveHit(A, B, MOVES.sekar.light, { isSpecial: false }, ctx);
  assert(ev.type === 'armored', `expected armored, got ${ev.type}`);
  assert(B.hp === hp0, 'armor leaked damage');
  assert(B.attack && B.attack.moveKey === 'special', 'armor cancelled the charge itself');
  B.attack.t = 20; // first recovery frame: armor is gone
  ev = resolveHit(A, B, MOVES.sekar.light, { isSpecial: false }, ctx);
  assert(ev.type === 'hit', `t=20 should be a clean hit, got ${ev.type}`);
  assert(B.hp === hp0 - MOVES.sekar.light.damage, 'recovery hit damage wrong');
  const [ctx2, A2, B2] = freshPair('sekar', 'bima');
  B2.attack = { moveKey: 'special', move: MOVES.bima.special, t: 15, burst: false, hitDone: false, dashed: 0, spawned: false };
  ev = resolveHit(A2, B2, MOVES.sekar.special, { isSpecial: true }, ctx2);
  assert(ev.type === 'hit', `special should break armor, got ${ev.type}`);
});

// (i) TARA counter window [10,14] is read: inside the window vs a mid-attack foe the
// thrust pays x1.5; outside the window, or against a foe in recovery, it does not.
test('TARA counter bonus only inside counter frames [10,14] vs a mid-attack foe', () => {
  assert(JSON.stringify(MOVES.tara.heavy.counter) === '[10,14]', `counter window is ${MOVES.tara.heavy.counter}`);
  const mk = (aT, dT) => {
    const [ctx, A, B] = freshPair('tara', 'bima');
    A.attack = { moveKey: 'heavy', move: MOVES.tara.heavy, t: aT, burst: false, hitDone: false, dashed: 0, spawned: false };
    B.attack = { moveKey: 'light', move: MOVES.bima.light, t: dT, burst: false, hitDone: false, dashed: 0, spawned: false };
    return resolveHit(A, B, MOVES.tara.heavy, { isSpecial: false }, ctx);
  };
  assert(mk(12, 5).damage === 21, 'counter inside window should pay 14 x 1.5 = 21');
  assert(mk(5, 5).damage === 14, 'counter outside window should pay plain 14');
  assert(mk(12, 30).damage === 14, 'no counter against a foe in recovery');
});

// (j) Punish Lance bonus applies only to a TRUE whiff (attack finished without hitting).
test('punish bonus only on a true whiff', () => {
  const mk = (hitDone) => {
    const [ctx, A, B] = freshPair('tara', 'sekar');
    B.attack = { moveKey: 'heavy', move: MOVES.sekar.heavy, t: 24, burst: false, hitDone, dashed: 0, spawned: false };
    return resolveHit(A, B, MOVES.tara.special, { isSpecial: true }, ctx);
  };
  assert(mk(false).damage === 30, 'whiff punish should pay 20 x 1.5 = 30');
  assert(mk(true).damage === 20, 'an attack that already hit must not be punish-bonused');
});

// (k) Grab tech works for a defender who is ALREADY holding block: held block + a fresh
// away press inside the window escapes at 40% damage.
test('grab tech works while already holding block', () => {
  const [ctx, A, B] = freshPair('bima', 'sekar');
  B.x = 560;
  const press = blank(); press.pressed.add('heavy');
  stepCombat(ctx, press, blank());
  let guard = 0;
  while (!B.grabTech && guard < 40) { guard += 1; stepCombat(ctx, blank(), blank()); }
  assert(B.grabTech, 'grab never landed');
  assert(B.hp === B.maxHp - 22, `grab should have dealt 22, hp=${B.hp}`);
  const hold = { left: false, right: true, jump: false, block: true, pressed: new Set() }; // block held, away = right
  let teched = false;
  for (let i = 0; i < 8 && !teched; i += 1) {
    const events = stepCombat(ctx, blank(), hold);
    if (events.some((e) => e.type === 'tech')) teched = true;
  }
  assert(teched, 'held-block tech never fired');
  assert(B.hp === B.maxHp - Math.round(22 * 0.4), `tech should leave 40% damage, hp=${B.hp}`);
  assert(B.state === 'idle', `teched fighter should be back up, state=${B.state}`);
});

// (l) Timeout with exactly equal HP is a DRAWN round: no win, banner DRAW, round replays.
test('timeout with equal HP draws the round', () => {
  const m = createMatch('sekar', 'tara', 5);
  for (let i = 0; i < 80; i += 1) stepMatch(m, [blank(), blank()]);
  const [A, B] = m.ctx.fighters;
  A.hp = 500; B.hp = 500;
  m.timer = 0.01;
  let guard = 0;
  while (m.phase !== PHASE.ROUND_END && guard < 30) { guard += 1; stepMatch(m, [blank(), blank()]); }
  assert(m.banner === 'DRAW', `banner is ${JSON.stringify(m.banner)}, expected DRAW`);
  assert(m.wins[0] === 0 && m.wins[1] === 0, `a draw awarded a win: ${m.wins.join('-')}`);
  assert(m.replayRound === true, 'drawn round should replay the same round number');
});

// (m) Down-state protection: a downed fighter cannot block, melee whiffs over them and
// projectiles pass through them for no damage.
test('downed fighters cannot block and cannot be hit', () => {
  const [ctx, A, B] = freshPair('sekar', 'bima');
  B.x = 560; B.state = 'down'; B.downT = 40;
  const press = blank(); press.pressed.add('light');
  const holdBlock = { left: false, right: false, jump: false, block: true, pressed: new Set() };
  stepCombat(ctx, press, holdBlock);
  for (let i = 0; i < 12; i += 1) stepCombat(ctx, blank(), holdBlock);
  assert(B.blocking === false, 'downed fighter is blocking');
  assert(B.hp === B.maxHp, `downed fighter took damage: hp=${B.hp}`);
  const [ctx2, L, D] = freshPair('laras', 'tara');
  D.x = 800; D.state = 'down'; D.downT = 999;
  const cast = blank(); cast.pressed.add('heavy');
  stepCombat(ctx2, cast, blank());
  for (let i = 0; i < 70; i += 1) stepCombat(ctx2, blank(), blank());
  assert(D.hp === D.maxHp, `projectile hit a downed fighter: hp=${D.hp}`);
});

// (n) The AI grab-techs at its designed escape rate: sometimes yes, sometimes no —
// never always, never never.
test('AI grab-techs at a designed rate (sometimes)', () => {
  let techs = 0;
  for (let seed = 1; seed <= 40; seed += 1) {
    const [ctx, A, B] = freshPair('bima', 'sekar');
    void ctx;
    const ai = createAI(createRandom(seed), 'normal');
    B.grabTech = { t: 8, attacker: A, fullDamage: 22 };
    const input = aiStep(ai, B, A);
    if (input.block && input.right) techs += 1; // block + away (A stands to B's left)
  }
  assert(techs >= 5 && techs <= 35, `AI teched ${techs}/40 grabs — outside the designed band`);
});

// (o) GUARD has a guaranteed exit: against a passive foe at mid distance the AI may
// not hold GUARD forever (failsafe releases it to APPROACH).
test('GUARD cannot stall forever against a passive foe', () => {
  const [, A, B] = freshPair('sekar', 'bima');
  B.x = 700; // 200px away: inside the band where GUARD used to hang
  const ai = createAI(createRandom(9), 'normal');
  ai.state = 'GUARD';
  for (let i = 0; i < 200; i += 1) aiStep(ai, B, A);
  assert(ai.state !== 'GUARD', `AI still in GUARD after 200f (state=${ai.state})`);
});

// (p) Meter trickle runs only while the fighter can act: nothing in hitstun or down,
// the usual trickle while free.
test('meter trickle only while the fighter can act', () => {
  const [ctx, A] = freshPair('sekar', 'bima');
  A.state = 'hitstun'; A.stunT = 6;
  for (let i = 0; i < 4; i += 1) stepCombat(ctx, blank(), blank());
  assert(A.meter === 0, `hitstun trickled meter to ${A.meter}`);
  const [ctx2, A2] = freshPair('sekar', 'bima');
  A2.state = 'down'; A2.downT = 10;
  for (let i = 0; i < 4; i += 1) stepCombat(ctx2, blank(), blank());
  assert(A2.meter === 0, `down state trickled meter to ${A2.meter}`);
  const [ctx3, A3] = freshPair('sekar', 'bima');
  for (let i = 0; i < 4; i += 1) stepCombat(ctx3, blank(), blank());
  assert(A3.meter === 1, `free fighter should trickle to 1 in 4f, got ${A3.meter}`);
});

console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
