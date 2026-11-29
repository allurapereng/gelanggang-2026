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

console.log(failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
