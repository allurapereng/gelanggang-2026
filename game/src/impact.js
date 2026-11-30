// GELANGGANG Impact Bus: one central feel layer (design section 4).
// Hit-stop scaled by damage (the background keeps animating through it), bezier impact
// arcs in the attacker's accent, frame chalklines along special trajectories, radial
// silhouette glow on impact, spark particles, damage-scaled screenshake, and the
// ai-state-change hook that feeds the CPU state pill.
export function createImpact() {
  const bus = {
    hitStop: 0, shake: 0, shakeX: 0, shakeY: 0,
    arcs: [], chalks: [], glows: [], sparks: [], rays: [], petals: [], mist: [], dmgNums: [],
    listeners: {},
    on(name, fn) { (bus.listeners[name] = bus.listeners[name] || []).push(fn); },
    emit(name, data) { for (const fn of bus.listeners[name] || []) fn(data); },

    // Called for every resolved hit event coming out of combat.
    onHitEvent(hit) {
      const { ev, atk, def, move } = hit;
      if (!ev || ev.damage <= 0 && ev.type !== 'blocked') return;
      const dmg = Math.max(ev.damage, 3);
      bus.hitStop = Math.min(6, Math.max(3, Math.round(dmg / 4))); // 3-6f, scaled by damage
      if (ev.type === 'blocked') bus.hitStop = 2;
      bus.shake = Math.min(11, 2 + dmg * 0.45);
      // Impact arc: a bezier slash in the attacker's accent colour.
      bus.arcs.push({
        x: def.x, y: def.y - 84, dir: atk.facing, color: atk.def.accent,
        t: 0, life: 10, power: Math.min(1, dmg / 20),
      });
      // Radial silhouette glow behind the defender.
      bus.glows.push({ x: def.x, y: def.y - 70, color: atk.def.accent, t: 0, life: 6, r: 72 + dmg * 2.5 });
      if (ev.type === 'blocked') {
        // Block feedback: a defender-coloured flash on the shield point plus a ring
        // of small sparks, so a blocked hit reads as clearly as a clean one in a
        // single frozen frame.
        bus.glows.push({ x: def.x + def.facing * 36, y: def.y - 66, color: def.def.accent2, t: 0, life: 5, r: 56 });
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
          const sp = 1.2 + Math.random() * 2.2;
          bus.sparks.push({ x: def.x + def.facing * 36, y: def.y - 66, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 10 + Math.random() * 6, color: def.def.accent2, size: 2 + Math.random() * 1.6 });
        }
      }
      // Floating damage number over the defender (chip through a block counts too).
      if (ev.damage > 0) {
        bus.dmgNums.push({
          x: def.x, y: def.y - 158, dmg: ev.damage, color: atk.def.accent2,
          t: 0, life: 34, blocked: ev.type === 'blocked',
        });
      }
      // Sparks: a dense core burst plus a few long ray streaks radiating from the
      // contact point — layered so the hit still reads at contact-sheet size.
      const n = 11 + Math.floor(dmg);
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.5 + Math.random() * 4.5;
        bus.sparks.push({ x: def.x, y: def.y - 84, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, t: 0, life: 14 + Math.random() * 10, color: atk.def.accent2, size: 2 + Math.random() * 2.6 });
      }
      const nRays = 5 + Math.floor(dmg / 6);
      for (let i = 0; i < nRays; i += 1) {
        bus.rays.push({
          x: def.x, y: def.y - 84, ang: Math.random() * Math.PI * 2,
          len: 26 + Math.random() * 30 + dmg * 1.2, color: atk.def.accent2, t: 0, life: 7 + Math.random() * 4,
        });
      }
      if (hit.move && atk.attack && atk.attack.moveKey === 'special') {
        // Frame chalkline: a thin line along the special's trajectory showing its reach.
        bus.chalks.push({
          x1: atk.x, x2: atk.x + atk.facing * (move.range + 30), y: atk.y - 92,
          color: atk.def.accent, t: 0, life: 8,
        });
      }
      bus.emit('hit', hit);
    },

    onAIState(state) { bus.emit('ai-state-change', state); },

    // Ambient particles, seeded once by the renderer.
    seedAmbient(rng) {
      bus.petals = [];
      bus.mist = [];
      for (let i = 0; i < 26; i += 1) bus.petals.push({ x: rng() * 1280, y: rng() * 620, s: 2 + rng() * 3, ph: rng() * 6.28, sp: 0.3 + rng() * 0.7 });
      for (let i = 0; i < 7; i += 1) bus.mist.push({ x: rng() * 1280, y: 470 + rng() * 120, w: 220 + rng() * 260, sp: 0.12 + rng() * 0.2, a: 0.05 + rng() * 0.05 });
    },

    // Advance one frame. Runs even during hit-stop: the world behind the fighters lives.
    update(frame) {
      if (bus.hitStop > 0) bus.hitStop -= 1;
      bus.shake *= 0.82;
      if (bus.shake < 0.2) bus.shake = 0;
      bus.shakeX = (Math.random() * 2 - 1) * bus.shake;
      bus.shakeY = (Math.random() * 2 - 1) * bus.shake * 0.6;
      for (const list of [bus.arcs, bus.chalks, bus.glows, bus.sparks, bus.rays, bus.dmgNums]) {
        for (const p of list) p.t += 1;
      }
      bus.arcs = bus.arcs.filter((p) => p.t < p.life);
      bus.chalks = bus.chalks.filter((p) => p.t < p.life);
      bus.glows = bus.glows.filter((p) => p.t < p.life);
      bus.rays = bus.rays.filter((p) => p.t < p.life);
      bus.dmgNums = bus.dmgNums.filter((p) => p.t < p.life);
      for (const s of bus.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.25; }
      bus.sparks = bus.sparks.filter((p) => p.t < p.life);
      for (const p of bus.petals) {
        p.x -= p.sp * 0.7; p.y += Math.sin(frame / 40 + p.ph) * 0.35 + 0.22;
        if (p.x < -10) { p.x = 1290; p.y = Math.random() * 500; }
        if (p.y > 640) p.y = 20;
      }
      for (const mst of bus.mist) { mst.x -= mst.sp; if (mst.x + mst.w < 0) mst.x = 1300; }
    },
  };
  return bus;
}
