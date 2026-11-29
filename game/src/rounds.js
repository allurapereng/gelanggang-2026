// GELANGGANG round and match flow: best-of-3 rounds, 60s timer, ROUND/FIGHT banners,
// KO slow-motion, timeout by remaining HP, Sudden Dusk in the final 15 seconds.
import { createCombatContext, createFighterState, resetFighter, stepCombat } from './combat.js';
import { createRandom } from './random.js';

export const ROUND_TIME = 60;
export const SUDDEN_DUSK_AT = 15;
export const ROUNDS_TO_WIN = 2;
export const PHASE = { INTRO: 'intro', FIGHT: 'fight', KO: 'ko', ROUND_END: 'roundEnd', MATCH_END: 'matchEnd' };

export function createMatch(defIdA, defIdB, seed) {
  const ctx = createCombatContext(createRandom(seed || 1));
  const A = createFighterState(defIdA, 380, 1);
  const B = createFighterState(defIdB, 900, -1);
  ctx.fighters = [A, B];
  return {
    ctx, round: 1, wins: [0, 0], phase: PHASE.INTRO, phaseT: 0,
    timer: ROUND_TIME, frame: 0, timeScale: 1, slowmoT: 0,
    banner: 'ROUND 1', winner: -1, lastEvents: [], suddenDusk: false,
    stats: null,
    matchStats: [{ damage: 0, hits: 0, longestCombo: 0 }, { damage: 0, hits: 0, longestCombo: 0 }],
  };
}

function startRound(m) {
  // Fold the finished round's per-fighter stats into the match-level totals
  // before resetFighter zeroes them, so the end screen reports the whole match.
  m.ctx.fighters.forEach((f, i) => {
    const ms = m.matchStats[i];
    ms.damage += f.stats.damage;
    ms.hits += f.stats.hits;
    if (f.stats.longestCombo > ms.longestCombo) ms.longestCombo = f.stats.longestCombo;
  });
  resetFighter(m.ctx.fighters[0], 380, 1);
  resetFighter(m.ctx.fighters[1], 900, -1);
  m.ctx.projectiles = [];
  m.ctx.suddenDusk = false;
  m.suddenDusk = false;
  m.timer = ROUND_TIME;
  m.phase = PHASE.INTRO;
  m.phaseT = 0;
  m.banner = `ROUND ${m.round}`;
  m.timeScale = 1;
}

export function rematch(m) {
  m.round = 1;
  m.wins = [0, 0];
  m.winner = -1;
  m.matchStats = [{ damage: 0, hits: 0, longestCombo: 0 }, { damage: 0, hits: 0, longestCombo: 0 }];
  for (const f of m.ctx.fighters) { f.stats = { damage: 0, hits: 0, longestCombo: 0 }; }
  startRound(m);
}

function endRound(m, winnerIdx) {
  m.wins[winnerIdx] += 1;
  if (m.wins[winnerIdx] >= ROUNDS_TO_WIN) {
    m.winner = winnerIdx;
    m.phase = PHASE.MATCH_END;
    const [A, B] = m.ctx.fighters;
    m.stats = [A, B].map((f, i) => ({
      name: f.def.name,
      damage: m.matchStats[i].damage + f.stats.damage,
      hits: m.matchStats[i].hits + f.stats.hits,
      longestCombo: Math.max(m.matchStats[i].longestCombo, f.stats.longestCombo),
    }));
  } else {
    m.phase = PHASE.ROUND_END;
  }
  m.phaseT = 0;
}

// Advance the match one real frame. inputs: [inA, inB]. timeScale handles KO slow-motion.
export function stepMatch(m, inputs) {
  m.frame += 1;
  m.lastEvents = [];
  if (m.slowmoT > 0) { m.slowmoT -= 1; if (m.slowmoT === 0) m.timeScale = 1; }

  if (m.phase === PHASE.INTRO) {
    m.phaseT += 1;
    if (m.phaseT === 55) m.banner = 'FIGHT!';
    if (m.phaseT >= 80) { m.phase = PHASE.FIGHT; m.phaseT = 0; m.banner = ''; }
    return m.lastEvents;
  }
  if (m.phase === PHASE.ROUND_END) {
    m.phaseT += 1;
    if (m.phaseT >= 110) { if (!m.replayRound) m.round += 1; m.replayRound = false; startRound(m); }
    return m.lastEvents;
  }
  if (m.phase === PHASE.KO) {
    m.phaseT += 1;
    if (m.phaseT >= 90) endRound(m, m.koWinner);
    return m.lastEvents;
  }
  if (m.phase !== PHASE.FIGHT) return m.lastEvents;

  // Accumulate fractional steps for slow-motion (0.25x during KO).
  m.acc = (m.acc || 0) + m.timeScale;
  let steps = 0;
  while (m.acc >= 1) { m.acc -= 1; steps += 1; }
  for (let s = 0; s < steps; s += 1) {
    const events = stepCombat(m.ctx, inputs[0], inputs[1]);
    m.lastEvents.push(...events);
    m.timer -= 1 / 60;
    if (!m.suddenDusk && m.timer <= SUDDEN_DUSK_AT) {
      m.suddenDusk = true;
      m.ctx.suddenDusk = true;
      m.banner = 'SUDDEN DUSK';
      m.bannerT = 70;
    }
    const [A, B] = m.ctx.fighters;
    if (A.hp <= 0 || B.hp <= 0) {
      const winner = A.hp <= 0 ? 1 : 0;
      m.phase = PHASE.KO;
      m.phaseT = 0;
      m.banner = 'K.O.';
      m.timeScale = 0.25;
      m.slowmoT = 48; // 0.8s of real time at full rate
      m.koWinner = winner;
      return m.lastEvents;
    }
    if (m.timer <= 0) {
      m.timer = 0;
      if (A.hp === B.hp) {
        // Drawn round: no win awarded; the same round number replays.
        m.replayRound = true;
        m.phase = PHASE.ROUND_END;
        m.phaseT = 0;
        m.banner = 'DRAW';
      } else {
        endRound(m, A.hp > B.hp ? 0 : 1);
        m.banner = 'TIME UP';
      }
      return m.lastEvents;
    }
  }
  if (m.bannerT > 0) { m.bannerT -= 1; if (m.bannerT === 0 && m.banner === 'SUDDEN DUSK') m.banner = ''; }
  return m.lastEvents;
}

export function stepKO(m) {
  // Called by main loop while phase === KO: fighters still settle, then the round closes.
  m.phaseT += 1;
  if (m.slowmoT > 0) { m.slowmoT -= 1; if (m.slowmoT === 0) m.timeScale = 1; }
  if (m.phaseT >= 90) endRound(m, m.koWinner);
}
