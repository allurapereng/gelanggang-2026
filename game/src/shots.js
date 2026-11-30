// GELANGGANG deterministic screenshot staging behind ?shot=<name>&seed=<n>.
// Each scene builds the real game state with the real modules, steps it a fixed number
// of frames with scripted inputs, then freezes: the frame a screenshot captures is a
// frame the game itself produces, and the same seed always gives the same frame.
import { createMatch, stepMatch, PHASE } from './rounds.js';
import { startAttack } from './combat.js';
import { createAI, aiStep } from './ai.js';
import { createRandom } from './random.js';

function blank() {
  return { left: false, right: false, jump: false, block: false, pressed: new Set() };
}
function runIntro(m, frames) {
  for (let i = 0; i < frames; i += 1) stepMatch(m, [blank(), blank()]);
}

// Returns { screen, match, aiState, select } for main.js to render statically.
export function stageShot(name, seed) {
  const rng = createRandom(seed || 7);
  void rng;
  if (name === 'select') {
    return { screen: 'select', match: null, aiState: null, select: { p1: 0, p2: 3, mode: 'cpu', difficulty: 'normal' } };
  }
  if (name === 'ko') {
    const m = createMatch('sekar', 'bima', seed || 7);
    runIntro(m, 80);
    const [A, B] = m.ctx.fighters;
    // B must stand inside the heavy's reach (range 78 + 30 body = 108) or the staged
    // blow whiffs and the KO never happens: at the reach edge, 108px apart, so the
    // frozen frame shows winner and fallen loser side by side, never overlapping.
    A.x = 460; B.x = 568; B.hp = 4;
    startAttack(A, 'heavy', m.ctx);
    for (let i = 0; i < 26 && m.phase !== PHASE.KO; i += 1) stepMatch(m, [blank(), blank()]);
    for (let i = 0; i < 10; i += 1) stepMatch(m, [blank(), blank()]);
    // No AI pill in the KO frame: the CPU fighter is the one on the floor.
    return { screen: 'fight', match: m, aiState: null };
  }
  if (name === 'depth') {
    // A second system on show: LARAS's Wind Blade projectile in flight while TARA —
    // the CPU, pill on PUNISH — answers with her Counter Thrust, frozen inside the
    // thrust's counter window (frames 10-14) with the blade still travelling.
    const m = createMatch('laras', 'tara', seed || 7);
    runIntro(m, 80);
    const [A, B] = m.ctx.fighters;
    A.x = 300; B.x = 840; A.hp = 830; B.hp = 764; // a match already traded blows
    startAttack(A, 'heavy', m.ctx); // Wind Blade: a real projectile once active
    let started = false;
    for (let i = 0; i < 110; i += 1) {
      stepMatch(m, [blank(), blank()]);
      const proj = m.ctx.projectiles.find((p) => p.alive);
      if (!started && proj && proj.x > 610) { startAttack(B, 'heavy', m.ctx); started = true; }
      if (started && B.attack && B.attack.t >= 12) break;
    }
    return { screen: 'fight', match: m, aiState: 'PUNISH' };
  }
  if (name === 'end') {
    // A genuine AI-vs-AI match (the tests/sim.test.mjs pattern): both fighters driven by
    // their own seeded brain, no HP is ever touched by hand, so the end-screen stats are
    // the real record of a real match.
    const m = createMatch('tara', 'laras', seed || 7);
    // Brain seeds picked so the two AIs actually engage (some seed pairs circle and
    // whiff for two whole rounds): this pair fights a real 2-0 with traded damage.
    const aiA = createAI(createRandom((seed || 7) + 31), 'normal');
    const aiB = createAI(createRandom((seed || 7) + 97), 'normal');
    runIntro(m, 80);
    let guard = 0;
    while (m.phase !== PHASE.MATCH_END && guard < 60 * 60 * 5) {
      guard += 1;
      let inA = blank();
      let inB = blank();
      if (m.phase === PHASE.FIGHT) {
        inA = aiStep(aiA, m.ctx.fighters[0], m.ctx.fighters[1]);
        inB = aiStep(aiB, m.ctx.fighters[1], m.ctx.fighters[0]);
      }
      stepMatch(m, [inA, inB]);
    }
    return { screen: 'fight', match: m, aiState: aiB.state };
  }
  if (name === 'lastko') {
    // A genuine AI-vs-AI match frozen on the match-deciding K.O. itself: banner up,
    // loser in the fallen 'ko' pose, winner standing, win pips at 1-1 in round 3.
    // The sim is deterministic, so it runs twice: pass 1 counts the match's K.O.s,
    // pass 2 stops ten frames into the last one. SEKAR vs BIMA at seed 7 fights a
    // real three-round war (2-1, two K.O.s, 2,535 damage / 247 hits for the winner).
    const playMatch = (stopAtLastKO, koTotal) => {
      const m = createMatch('sekar', 'bima', seed || 7);
      const aiA = createAI(createRandom((seed || 7) + 31), 'normal');
      const aiB = createAI(createRandom((seed || 7) + 97), 'normal');
      runIntro(m, 80);
      let guard = 0;
      let koSeen = 0;
      let prevPhase = m.phase;
      while (m.phase !== PHASE.MATCH_END && guard < 60 * 60 * 5) {
        guard += 1;
        let inA = blank();
        let inB = blank();
        if (m.phase === PHASE.FIGHT) {
          inA = aiStep(aiA, m.ctx.fighters[0], m.ctx.fighters[1]);
          inB = aiStep(aiB, m.ctx.fighters[1], m.ctx.fighters[0]);
        }
        stepMatch(m, [inA, inB]);
        if (prevPhase !== PHASE.KO && m.phase === PHASE.KO) {
          koSeen += 1;
          if (stopAtLastKO && koSeen === koTotal) {
            for (let i = 0; i < 10; i += 1) stepMatch(m, [blank(), blank()]);
            return { match: m, koSeen };
          }
        }
        prevPhase = m.phase;
      }
      return { match: m, koSeen };
    };
    const counted = playMatch(false, 0);
    const frozen = playMatch(true, counted.koSeen);
    return { screen: 'fight', match: frozen.match, aiState: null };
  }
  // Default: 'fight' — SEKAR's SENJA BURST Dash Slash connecting on BIMA, CPU pill on PUNISH.
  const m = createMatch('sekar', 'bima', seed || 7);
  const ai = createAI(createRandom((seed || 7) + 11), 'normal');
  ai.state = 'PUNISH';
  runIntro(m, 80);
  const [A, B] = m.ctx.fighters;
  A.x = 450; B.x = 632; A.meter = 62; B.hp = 640;
  startAttack(A, 'special', m.ctx); // meter >= 50: this is a SENJA BURST
  // Freeze on the connecting frame itself: step until the dash actually lands, then
  // one frame more — SEKAR's blade is in BIMA, BIMA is in hitstun, and the two bodies
  // are still separated enough to read as two fighters, not one merged blob.
  let hitDamage = 0;
  for (let i = 0; i < 20 && hitDamage === 0; i += 1) {
    const events = stepMatch(m, [blank(), blank()]);
    for (const e of events) if (e.type === 'hit' && e.ev.damage > 0) hitDamage = e.ev.damage;
  }
  stepMatch(m, [blank(), blank()]);
  return { screen: 'fight', match: m, aiState: 'PUNISH', hitDamage };
}
