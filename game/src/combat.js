// GELANGGANG combat core: pure logic over plain state objects (no DOM).
// Owns fighter state, attack phases, hit resolution, chip damage, meter, SENJA BURST,
// projectiles, the BIMA grab tech window, dashing, jumping and the combo counter.
import { ARENA, FIGHTER_H, fighterById } from './fighters.js';
import {
  BURST_COST, BURST_MULT, CHIP_BASE, CHIP_SUDDEN_DUSK, GRAB_TECH_DAMAGE, GRAB_TECH_WINDOW,
  MOVES, PROJECTILE_CAP, PROJECTILE_DECAY_AFTER, PROJECTILE_DECAY_DAMAGE,
} from './moves.js';

export const GRAVITY = 0.7;
export const COMBO_WINDOW = 72; // 1.2s at 60fps
const HITSTUN = 10;
const BLOCKSTUN = 6;
const KNOCKDOWN_TIME = 42;

export function createFighterState(defId, x, facing) {
  const def = fighterById(defId);
  return {
    def, defId, x, y: ARENA.groundY, vx: 0, vy: 0, facing,
    hp: def.hp, maxHp: def.hp, meter: 0,
    state: 'idle', // idle | attack | hitstun | blockstun | ko | down
    attack: null, // { moveKey, move, phase, t, burst, hitDone, dashed }
    stunT: 0, downT: 0, blocking: false, crouchBlock: false,
    dashT: 0, dashDir: 0, lastTapDir: 0, lastTapT: -99, frame: 0,
    grabTech: null, // { t, attacker } while a landed grab can still be teched
    cornerT: 0, // continuous frames spent cornered while opponent advances
    stats: { damage: 0, hits: 0, longestCombo: 0 },
    combo: { count: 0, timer: 0 },
    flashT: 0, // telegraph / armor flash frames remaining
  };
}

export function resetFighter(f, x, facing) {
  const fresh = createFighterState(f.defId, x, facing);
  Object.assign(f, fresh);
}

function phaseOf(atk) {
  const m = atk.move;
  if (atk.t < m.startup) return 'startup';
  if (atk.t < m.startup + m.active) return 'active';
  return 'recovery';
}
export function attackPhase(f) { return f.attack ? phaseOf(f.attack) : null; }
export function inRecovery(f) {
  return !!(f.attack && phaseOf(f.attack) === 'recovery');
}
export function recoveryLeft(f) {
  if (!f.attack) return 0;
  const m = f.attack.move;
  const total = m.startup + m.active + m.recovery;
  return Math.max(0, total - f.attack.t - (m.startup + m.active)) ;
}

function gainMeter(f, amount, mult) {
  f.meter = Math.min(100, f.meter + amount * mult);
}

// Start an attack. Returns an event string or null. Burst: a special started with
// meter >= BURST_COST becomes a SENJA BURST (x1.5 damage, consumes exactly 50 meter).
export function startAttack(f, moveKey, ctx) {
  if (f.state === 'ko' || f.state === 'down' || f.stunT > 0 || f.attack) return null;
  const move = MOVES[f.defId][moveKey];
  if (!move) return null;
  if (move.kind === 'projectile') {
    const active = ctx.projectiles.filter((p) => p.owner === f && p.alive).length;
    if (active >= PROJECTILE_CAP) return null;
  }
  let burst = false;
  if (moveKey === 'special' && f.meter >= BURST_COST) {
    burst = true;
    f.meter -= BURST_COST;
  }
  f.attack = { moveKey, move, t: 0, burst, hitDone: false, dashed: 0, spawned: false };
  f.state = 'attack';
  if (move.telegraph) f.flashT = move.telegraph;
  gainMeter(f, move.meter[0], ctx.meterMult(f));
  return burst ? 'burst' : 'attack';
}

export function tryDash(f, dir, ctx) {
  if (f.state === 'ko' || f.attack || f.stunT > 0) return false;
  if (f.lastTapDir === dir && f.frame - f.lastTapT <= 16) {
    f.dashT = 12; f.dashDir = dir; f.lastTapT = -99;
    return true;
  }
  f.lastTapDir = dir; f.lastTapT = f.frame;
  return false;
}

export function tryJump(f) {
  if (f.y >= ARENA.groundY && !f.attack && f.stunT === 0 && f.state !== 'ko' && f.state !== 'down') {
    f.vy = f.def.jumpVel;
    return true;
  }
  return false;
}

// Resolve one landed hit from attacker A on defender D. `via` is 'melee' or a projectile.
// Returns an event object describing the outcome (used by impact/audio/tests).
export function resolveHit(A, D, move, opts, ctx) {
  const ev = { type: 'whiff', damage: 0, blocked: false, burst: !!(opts && opts.burst) };
  if (D.state === 'ko') return ev;
  // Dash invulnerability (SEKAR special, frames 6-10 of the move timeline).
  if (D.attack && D.attack.move.invuln) {
    const [a, b] = D.attack.move.invuln;
    if (D.attack.t >= a && D.attack.t <= b) { ev.type = 'invuln'; return ev; }
  }
  // BIMA charge armor: absorbs one NON-special hit; any special breaks it.
  if (D.attack && D.attack.move.armor && !opts.isSpecial) {
    const [a, b] = D.attack.move.armor;
    if (D.attack.t >= a && D.attack.t <= b) {
      ev.type = 'armored'; // armor negates the hit only; the charge itself continues
      return ev;
    }
  }
  let dmg = move.damage;
  if (opts && opts.burst) dmg *= BURST_MULT;
  if (move.punishBonus && inRecovery(D) && !D.attack.hitDone && recoveryLeft(D) <= 6) dmg *= move.punishBonus;
  // TARA Counter Thrust: the x1.5 counter bonus lands only inside the move's counter
  // frames (f10-f14 of its own timeline) and only against a foe who is mid-attack
  // (startup or active) — beating a move to the punch, never punishing recovery.
  if (move.counterMult && move.counter && A.attack && D.attack && phaseOf(D.attack) !== 'recovery') {
    const [ca, cb] = move.counter;
    if (A.attack.t >= ca && A.attack.t <= cb) dmg *= move.counterMult;
  }
  if (opts && typeof opts.damageOverride === 'number') dmg = opts.damageOverride;
  dmg = Math.round(dmg);

  const blocked = D.blocking && D.y >= ARENA.groundY && !D.attack;
  const chipRate = ctx.suddenDusk ? CHIP_SUDDEN_DUSK : CHIP_BASE;
  if (move.kind === 'grab') {
    if (blocked || D.y < ARENA.groundY) { ev.type = 'grab-whiff'; return ev; }
    D.hp = Math.max(0, D.hp - dmg);
    D.grabTech = { t: GRAB_TECH_WINDOW, attacker: A, fullDamage: dmg };
    D.state = 'down'; D.downT = KNOCKDOWN_TIME; D.vx = A.facing * 3;
    registerHit(A, dmg, ctx);
    ev.type = 'grab'; ev.damage = dmg;
    if (D.hp <= 0) { D.state = 'ko'; ev.type = 'ko'; }
    return ev;
  }
  if (blocked) {
    const chip = Math.max(1, Math.round(dmg * chipRate));
    D.hp = Math.max(1, D.hp - chip); // chip can never kill: HP floor is 1
    D.stunT = BLOCKSTUN; D.state = 'blockstun';
    D.vx = A.facing * (move.pushBlock / 12);
    gainMeter(A, move.meter[2], ctx.meterMult(A));
    gainMeter(D, 2, ctx.meterMult(D));
    ev.type = 'blocked'; ev.damage = chip; ev.blocked = true;
    return ev;
  }
  D.hp = Math.max(0, D.hp - dmg);
  D.stunT = move.kind === 'aoe' ? HITSTUN + 6 : HITSTUN;
  D.state = move.knockdown ? 'down' : 'hitstun';
  if (move.knockdown) D.downT = KNOCKDOWN_TIME;
  if (move.launch) D.vy = -8;
  D.vx = A.facing * (move.pushHit / 10);
  D.attack = null;
  registerHit(A, dmg, ctx);
  gainMeter(A, move.meter[1], ctx.meterMult(A));
  gainMeter(D, 3, ctx.meterMult(D));
  ev.type = D.hp <= 0 ? 'ko' : 'hit';
  ev.damage = dmg;
  if (D.hp <= 0) D.state = 'ko';
  return ev;
}

function registerHit(A, dmg, ctx) {
  A.stats.damage += dmg;
  A.stats.hits += 1;
  A.combo.count += 1;
  A.combo.timer = COMBO_WINDOW;
  if (A.combo.count > A.stats.longestCombo) A.stats.longestCombo = A.combo.count;
  if (ctx && ctx.onHit) ctx.onHit(A);
}

// Tech a landed grab: defender input block+away inside the window escapes at 40% damage.
export function tryGrabTech(D) {
  if (!D.grabTech) return false;
  const g = D.grabTech;
  const refund = g.fullDamage - Math.round(g.fullDamage * GRAB_TECH_DAMAGE);
  D.hp = Math.min(D.maxHp, D.hp + refund);
  if (D.state === 'down' && D.hp > 0) { D.state = 'idle'; D.downT = 0; }
  D.grabTech = null;
  return true;
}

function moveFighter(f, input, ctx) {
  const grounded = f.y >= ARENA.groundY;
  if (f.dashT > 0) {
    f.x += f.dashDir * 9;
    f.dashT -= 1;
  } else if (!f.attack && f.stunT === 0 && f.state !== 'down' && f.state !== 'ko') {
    if (input.left) f.x -= f.def.speed;
    if (input.right) f.x += f.def.speed;
  }
  f.x += f.vx;
  f.vx *= grounded ? 0.6 : 0.92;
  if (Math.abs(f.vx) < 0.05) f.vx = 0;
  f.y += f.vy;
  if (f.y < ARENA.groundY) f.vy += GRAVITY;
  else { f.y = ARENA.groundY; f.vy = 0; }
  f.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, f.x));
}

function stepAttack(f, foe, ctx, events) {
  const atk = f.attack;
  if (!atk) return;
  const m = atk.move;
  atk.t += 1;
  const phase = phaseOf(atk);
  // Movement built into moves.
  if (m.kind === 'dash' && phase !== 'recovery') {
    f.x += f.facing * 11; atk.dashed += 11;
  }
  if (m.kind === 'charge' && phase === 'active') {
    f.x += f.facing * 13;
  }
  f.x = Math.max(ARENA.minX, Math.min(ARENA.maxX, f.x));

  if (phase === 'active' && !atk.hitDone) {
    if (m.kind === 'projectile') {
      if (!atk.spawned) {
        atk.spawned = true;
        ctx.projectiles.push({
          owner: f, x: f.x + f.facing * 46, y: f.y - 96, vx: f.facing * (m.projSpeed || 9),
          life: m.projLife || 60, travelled: 0, damage: m.damage, move: m, burst: atk.burst, alive: true,
        });
        events.push({ type: 'projectile', from: f });
      }
    } else if (m.kind === 'aoe') {
      if (foe.state !== 'down' && Math.abs(foe.x - f.x) <= m.range + 30 && Math.abs(foe.y - f.y) < 170) {
        atk.hitDone = true;
        events.push({ type: 'hit', ev: resolveHit(f, foe, m, { burst: atk.burst, isSpecial: atk.moveKey === 'special' }, ctx), atk: f, def: foe, move: m });
      }
    } else {
      const reach = m.range + 30;
      const inFront = (foe.x - f.x) * f.facing >= -24;
      if (foe.state !== 'down' && inFront && Math.abs(foe.x - f.x) <= reach && Math.abs(foe.y - (f.y - 60)) < 150) {
        atk.hitDone = true;
        events.push({ type: 'hit', ev: resolveHit(f, foe, m, { burst: atk.burst, isSpecial: atk.moveKey === 'special' }, ctx), atk: f, def: foe, move: m });
      }
    }
  }
  const total = m.startup + m.active + m.recovery;
  if (atk.t >= total) {
    f.attack = null;
    if (f.state === 'attack') f.state = 'idle';
  }
}

function stepProjectiles(ctx, events) {
  for (const p of ctx.projectiles) {
    if (!p.alive) continue;
    p.x += p.vx;
    p.travelled += Math.abs(p.vx);
    p.life -= 1;
    if (p.life <= 0 || p.x < 20 || p.x > ARENA.width - 20) { p.alive = false; continue; }
    const foe = p.owner === ctx.fighters[0] ? ctx.fighters[1] : ctx.fighters[0];
    if (foe.state !== 'down' && Math.abs(foe.x - p.x) < 34 && Math.abs((foe.y - 70) - p.y) < 84) {
      p.alive = false;
      const dmg = p.travelled > PROJECTILE_DECAY_AFTER ? PROJECTILE_DECAY_DAMAGE : p.damage;
      const ev = resolveHit(p.owner, foe, p.move, { burst: p.burst, isSpecial: false, damageOverride: p.burst ? Math.round(dmg * BURST_MULT) : dmg }, ctx);
      events.push({ type: 'hit', ev, atk: p.owner, def: foe, move: p.move, projectile: true });
    }
  }
  ctx.projectiles = ctx.projectiles.filter((p) => p.alive);
}

// One fixed 60fps step of both fighters. inputA/inputB: {left,right,jump,block,light,heavy,special,pressed:Set}
export function stepCombat(ctx, inA, inB) {
  const [A, B] = ctx.fighters;
  const events = [];
  for (const [f, foe, input] of [[A, B, inA], [B, A, inB]]) {
    f.frame += 1;
    if (f.flashT > 0) f.flashT -= 1;
    if (f.combo.timer > 0) { f.combo.timer -= 1; if (f.combo.timer === 0) f.combo.count = 0; }
    if (f.grabTech) { f.grabTech.t -= 1; if (f.grabTech.t <= 0) f.grabTech = null; }
    if (f.stunT > 0) { f.stunT -= 1; if (f.stunT === 0 && f.state !== 'ko' && f.state !== 'down') f.state = 'idle'; }
    if (f.state === 'down') { f.downT -= 1; if (f.downT <= 0 && f.hp > 0) f.state = 'idle'; }
    f.blocking = !!input.block && !f.attack && f.stunT === 0 && f.state !== 'ko' && f.state !== 'down';
    // Facing: always toward the opponent while free to act.
    if (!f.attack && f.state !== 'ko') f.facing = foe.x >= f.x ? 1 : -1;
    if (input.pressed) {
      if (input.pressed.has('left')) tryDash(f, -1, ctx);
      if (input.pressed.has('right')) tryDash(f, 1, ctx);
      if (input.pressed.has('jump')) tryJump(f);
      if (input.pressed.has('light')) startAttack(f, 'light', ctx);
      else if (input.pressed.has('heavy')) startAttack(f, 'heavy', ctx);
      else if (input.pressed.has('special')) startAttack(f, 'special', ctx);
      if (f.grabTech && (input.block || input.pressed.has('block'))) {
        const away = f.facing === 1 ? input.left : input.right;
        if (away && tryGrabTech(f)) events.push({ type: 'tech', def: f });
      }
    }
    moveFighter(f, input, ctx);
    stepAttack(f, foe, ctx, events);
    // Corner pressure bookkeeping: at an edge while the opponent closes in.
    const atEdge = f.x <= ARENA.minX + 2 || f.x >= ARENA.maxX - 2;
    const foeAdvancing = Math.abs(foe.x - f.x) < 340 && ((foe.x < f.x && foe.vx >= 0) || (foe.x > f.x && foe.vx <= 0) || Math.abs(foe.x - f.x) < 200);
    if (atEdge && foeAdvancing && f.state !== 'ko') f.cornerT += 1; else f.cornerT = 0;
    // Active-frame meter trickle: +1 per 2 frames, but only while the fighter can act —
    // no meter for lying down or sitting in hitstun/blockstun.
    if (f.frame % 2 === 0 && f.stunT === 0 && f.state !== 'ko' && f.state !== 'down') gainMeter(f, 0.5, ctx.meterMult(f));
  }
  stepProjectiles(ctx, events);
  return events;
}

export function createCombatContext(rng) {
  const ctx = {
    fighters: [], projectiles: [], suddenDusk: false, rng: rng || null, onHit: null,
    meterMult(f) {
      // The only meter multiplier in the design: Sudden Dusk doubles all meter gain.
      // (Corner pressure is a visual pulse only — it grants no meter.)
      void f;
      return ctx.suddenDusk ? 2 : 1;
    },
  };
  return ctx;
}

export { FIGHTER_H };
