// GELANGGANG CPU brain: the readable 6-state machine from the design table.
// APPROACH / STRIKE / BAIT / PUNISH / GUARD / RETREAT. Difficulty changes REACTION only
// (Easy 0.35, Normal 0.6, Hard 0.85); transition cooldown and aggression stay fixed so the
// CPU's character stays readable. The current state name is shown on a pill above the CPU.
import { inRecovery, recoveryLeft } from './combat.js';

export const AI_STATES = ['APPROACH', 'STRIKE', 'BAIT', 'PUNISH', 'GUARD', 'RETREAT'];
export const STATE_ICON = { APPROACH: '▶', STRIKE: '▲', BAIT: '◆', PUNISH: '■', GUARD: '🛡', RETREAT: '◀' };
export const DIFFICULTY = {
  easy: { reaction: 0.35 },
  normal: { reaction: 0.6 },
  hard: { reaction: 0.85 },
};
const COMMIT = { APPROACH: 18, STRIKE: 22, BAIT: 30, PUNISH: 14, GUARD: 20, RETREAT: 26 };
const AGGRESSION = { APPROACH: 0.75, STRIKE: 0.9, BAIT: 0.35, PUNISH: 1.0, GUARD: 0.2, RETREAT: 0.15 };

export function createAI(rng, difficulty) {
  const d = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  return {
    rng, reaction: d.reaction,
    state: 'APPROACH', stateT: 0, cooldown: 0,
    blockStreak: 0, whiffSeen: 0, sampleT: 0, history: ['APPROACH'],
    techGrab: null, techAttempt: false,
    onStateChange: null,
  };
}

function setState(ai, next) {
  if (ai.state === next) return;
  ai.state = next;
  ai.stateT = 0;
  ai.cooldown = 10; // one fixed transition cooldown for every difficulty
  ai.history.push(next);
  if (ai.onStateChange) ai.onStateChange(next);
}

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, pressed: new Set() };
}

// Decide one frame of input for `self` against `foe`. Deterministic for a seeded rng.
export function aiStep(ai, self, foe) {
  const input = emptyInput();
  ai.stateT += 1;
  if (ai.cooldown > 0) ai.cooldown -= 1;
  const dist = Math.abs(foe.x - self.x);
  const toward = foe.x >= self.x ? 'right' : 'left';
  const away = foe.x >= self.x ? 'left' : 'right';
  const foeWhiff = inRecovery(foe) && recoveryLeft(foe) > 6;
  const foeJumpIn = foe.vy < 0 && dist < 180;
  const react = ai.rng() < ai.reaction;

  // Detection bookkeeping: whiff sampled, block-spam counted.
  ai.sampleT += 1;
  if (ai.sampleT % 4 === 0 && foeWhiff) ai.whiffSeen = 12;
  if (ai.whiffSeen > 0) ai.whiffSeen -= 1;
  if (foe.state === 'blockstun') ai.blockStreak += 1; else if (ai.stateT % 90 === 0) ai.blockStreak = 0;

  // Grab tech: one roll per grab; on success hold block+away for the whole tech window.
  if (self.grabTech) {
    if (ai.techGrab !== self.grabTech) {
      ai.techGrab = self.grabTech;
      ai.techAttempt = ai.rng() < ai.reaction;
    }
    if (ai.techAttempt) { input.block = true; input[away] = true; return input; }
  }

  const committed = ai.stateT >= COMMIT[ai.state] && ai.cooldown <= 0;
  if (committed) {
    switch (ai.state) {
      case 'APPROACH':
        if (foeJumpIn) setState(ai, 'GUARD');
        else if (ai.whiffSeen > 0 && react) setState(ai, 'BAIT');
        else if (dist < 95) setState(ai, 'STRIKE');
        break;
      case 'STRIKE':
        if (foe.state === 'blockstun' && ai.blockStreak >= 2) setState(ai, 'GUARD');
        else if (self.meter < 30 && ai.rng() < 0.4) setState(ai, 'BAIT');
        else if (inRecovery(self)) setState(ai, 'RETREAT');
        else if (dist > 160) setState(ai, 'APPROACH');
        break;
      case 'BAIT':
        if ((foeWhiff || ai.whiffSeen > 0) && react) setState(ai, 'PUNISH');
        else if (self.hp < self.maxHp * 0.25 && foe.meter >= 100) setState(ai, 'RETREAT');
        else if (dist > 260) setState(ai, 'APPROACH');
        break;
      case 'PUNISH':
        if (dist <= 110) setState(ai, 'STRIKE');
        else setState(ai, 'APPROACH');
        break;
      case 'GUARD':
        if (foeWhiff && react) setState(ai, 'PUNISH');
        else if (dist > 300) setState(ai, 'APPROACH');
        break;
      case 'RETREAT':
        if (dist > 420) setState(ai, 'APPROACH');
        else if (ai.rng() < 0.3) setState(ai, 'BAIT');
        break;
      default: break;
    }
    // Global safety valves from the design table.
    if (self.hp < self.maxHp * 0.3 && ai.state !== 'RETREAT' && ai.rng() < 0.3) setState(ai, 'RETREAT');
    if (ai.blockStreak >= 3 && ai.state !== 'PUNISH' && react) setState(ai, 'PUNISH');
  }

  // Failsafe: GUARD/BAIT may not be held forever against a passive foe.
  if ((ai.state === 'GUARD' || ai.state === 'BAIT') && ai.stateT > 90) setState(ai, 'APPROACH');

  // Act on the state.
  const aggro = AGGRESSION[ai.state];
  switch (ai.state) {
    case 'APPROACH':
      input[toward] = true;
      if (foeJumpIn && react) { input.block = true; }
      if (dist < 130 && ai.rng() < 0.02) input.pressed.add('jump');
      break;
    case 'STRIKE': {
      if (dist > (self.def.id === 'tara' ? 100 : 84)) { input[toward] = true; break; }
      const roll = ai.rng();
      if (self.def.id === 'laras' && dist > 200) input.pressed.add('heavy');
      else if (roll < 0.45 * aggro + 0.2) input.pressed.add('light');
      else if (roll < 0.75) input.pressed.add('heavy');
      else input.pressed.add('special');
      break;
    }
    case 'BAIT':
      if (dist > 220) input[toward] = true;
      else if (dist < 100) input[away] = true;
      if (ai.rng() < 0.03) input.pressed.add('light'); // a teasing poke
      break;
    case 'PUNISH':
      if (dist > 110) input[toward] = true;
      else if (ai.stateT <= COMMIT.PUNISH) input.pressed.add(self.meter >= 50 || self.def.id === 'tara' ? 'special' : 'heavy');
      break;
    case 'GUARD':
      input.block = true;
      if (dist < 70) input[away] = true;
      break;
    case 'RETREAT':
      input[away] = true;
      if (self.def.id === 'laras' && dist > 260 && ai.rng() < 0.05) input.pressed.add('heavy');
      break;
    default: break;
  }
  return input;
}
