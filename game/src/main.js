// GELANGGANG — boot and screens flow: title -> character select -> fight -> match end.
// Fixed-step 60fps logic with hit-stop and KO slow-motion handled inside the match stepper.
// ?shot=select|fight|ko|end&seed=N stages a deterministic scene and sets window.__shotReady.
import { FIGHTERS } from './fighters.js';
import { MOVES } from './moves.js';
import { createMatch, stepMatch, rematch, PHASE } from './rounds.js';
import { createAI, aiStep } from './ai.js';
import { createImpact } from './impact.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRandom } from './random.js';
import { drawArena, drawFighter, drawProjectiles, drawImpactFx, W, H } from './render.js';
import { drawHUD, drawBanner } from './hud.js';
import { stageShot } from './shots.js';
import { ART, loadArt, imgReady, drawCover } from './assets.js';

// Preload the painted backdrop + portraits; missing files resolve to null and every
// draw site falls back to the procedural render, so art is an upgrade, never a dependency.
loadArt();

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const audio = createAudio();
const impact = createImpact();
impact.seedAmbient(createRandom(99));

const ui = {
  screen: 'title', // title | select | fight | end
  sel: { p1: 0, p2: 3, mode: 'cpu', difficulty: 'normal', p1Done: false, p2Done: false },
  match: null, ai: null, frame: 0, winnerName: '',
};

function drawTitle() {
  drawArena(ctx, ui.frame, impact, false);
  ctx.fillStyle = 'rgba(2,6,23,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const g = ctx.createLinearGradient(0, 190, 0, 300);
  g.addColorStop(0, '#fef9c3'); g.addColorStop(0.55, '#f59e0b'); g.addColorStop(1, '#dc2626');
  ctx.font = 'bold 104px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(2,6,23,0.9)';
  ctx.strokeText('GELANGGANG', 640, 292);
  ctx.fillStyle = g;
  ctx.fillText('GELANGGANG', 640, 292);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#e0e7ff';
  ctx.fillText('A two-player fighting game on a floating sky-temple at dusk', 640, 336);
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillStyle = (ui.frame % 70 < 44) ? '#f8fafc' : '#94a3b8';
  ctx.fillText('Press ENTER', 640, 452);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#c7d2fe';
  ctx.fillText('VS CPU with a readable 6-state AI — or 2P LOCAL on one keyboard', 640, 492);
  ctx.fillText('P1: A/D move · W jump · S block · F/G/H attacks      P2: Arrows · K/L/O attacks', 640, 522);
  ctx.fillStyle = '#64748b';
  ctx.fillText('M mute · Esc back', 640, 552);
}

function drawPortrait(c, f, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.translate(-60, -150);
  const fake = {
    def: f, defId: f.id, x: 60, y: 150, facing: 1, vx: 0, state: 'idle',
    attack: null, stunT: 0, blocking: false, dashT: 0, flashT: 0,
  };
  drawFighter(c, fake, ui.frame, null);
  c.restore();
}

function statBar(x, y, label, frac, color) {
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 58, y - 6, 120, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x + 58, y - 6, Math.min(1, frac) * 120, 10);
}

function drawSelect() {
  drawArena(ctx, ui.frame, impact, false);
  ctx.fillStyle = 'rgba(2,6,23,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('CHOOSE YOUR FIGHTER', 640, 66);
  const sel = ui.sel;
  FIGHTERS.forEach((f, i) => {
    const x = 56 + i * 304;
    const y = 96;
    const picked1 = sel.p1 === i;
    const picked2 = sel.p2 === i;
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, 272, 420, 14); ctx.fill();
    ctx.lineWidth = picked1 || picked2 ? 4 : 1.5;
    ctx.strokeStyle = picked1 && picked2 ? '#f472b6' : picked1 ? '#22d3ee' : picked2 ? '#f43f5e' : 'rgba(148,163,184,0.4)';
    ctx.beginPath(); ctx.roundRect(x, y, 272, 420, 14); ctx.stroke();
    if (picked1) { ctx.fillStyle = '#22d3ee'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'left'; ctx.fillText('P1', x + 14, y + 26); }
    if (picked2) { ctx.fillStyle = '#fb7185'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'right'; ctx.fillText('P2', x + 258, y + 26); }
    // Portrait: the painted portrait cover-fit into the card's portrait box when loaded,
    // the procedural fighter render as fallback.
    const portrait = ART.portraits[f.id];
    if (imgReady(portrait)) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(x + 51, y + 34, 170, 168, 10); ctx.clip();
      drawCover(ctx, portrait, x + 51, y + 34, 170, 168);
      ctx.restore();
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x + 51, y + 34, 170, 168, 10); ctx.stroke();
    } else {
      drawPortrait(ctx, f, x + 106, y + 208, 1.05);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.fillStyle = f.accent2;
    ctx.fillText(f.name, x + 136, y + 240);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(f.title, x + 136, y + 262);
    const mv = MOVES[f.id];
    statBar(x + 22, y + 288, 'HP', f.hp / 1100, '#f87171');
    statBar(x + 22, y + 312, 'SPEED', f.speed / 5, '#38bdf8');
    statBar(x + 22, y + 336, 'POWER', mv.heavy.damage / 22, '#fbbf24');
    ctx.font = '13.5px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText(`Light ${mv.light.name} — ${mv.light.range}px`, x + 22, y + 358);
    ctx.fillText(`Heavy ${mv.heavy.name} — ${mv.heavy.range}px`, x + 22, y + 376);
    ctx.fillStyle = f.accent2;
    ctx.fillText(`Special ${mv.special.name} — ${mv.special.range}px`, x + 22, y + 394);
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  const modeLine = sel.mode === 'cpu' ? `MODE: VS CPU · DIFFICULTY: ${sel.difficulty.toUpperCase()} (Tab switches mode, 1/2/3 difficulty)` : 'MODE: 2P LOCAL — two players, one keyboard (Tab switches mode)';
  ctx.fillText(modeLine, 640, 540);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c7d2fe';
  ctx.fillText('P1: A/D choose, F confirm      P2: ←/→ choose, K confirm      ENTER starts when both are ready', 640, 574);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Mirror picks allowed. Specials at 50+ meter become SENJA BURST (x1.5 damage). Every special is punishable: recovery 16f or more.', 640, 604);
}

function drawEnd(opts = {}) {
  const m = ui.match;
  drawArena(ctx, ui.frame, impact, false);
  // The live end screen keeps the fighters standing under the dim; the staged
  // screenshot passes fightersUnderlay:false so the panel sits on the arena alone.
  if (opts.fightersUnderlay !== false) {
    for (const f of m.ctx.fighters) drawFighter(ctx, f, ui.frame, impact);
  }
  ctx.fillStyle = 'rgba(2,6,23,0.66)';
  ctx.fillRect(0, 0, W, H);
  const winner = m.ctx.fighters[m.winner];
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = winner.def.accent2;
  ctx.fillText(`${winner.def.name} WINS`, 640, 190);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(winner.def.title, 640, 224);
  // Stats table in three fixed columns that cannot collide at any value width:
  // P1 values right-aligned ending at x=600, P2 values left-aligned starting at
  // x=680, and the row labels centred at x=640 in a smaller font with short text,
  // so every label lives entirely inside the 600..680 gutter between the columns.
  const rows = [
    ['Damage', ...m.stats.map((s) => String(s.damage))],
    ['Hits', ...m.stats.map((s) => String(s.hits))],
    ['Best combo', ...m.stats.map((s) => String(s.longestCombo))],
    ['Rounds', String(m.wins[0]), String(m.wins[1])],
  ];
  ctx.font = 'bold 19px system-ui, sans-serif';
  const y0 = 292;
  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'right'; ctx.fillText(m.stats[0].name, 588, y0);
  ctx.textAlign = 'left'; ctx.fillText(m.stats[1].name, 692, y0);
  rows.forEach((r, i) => {
    const y = y0 + 38 + i * 30;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center'; ctx.fillText(r[0], 640, y);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'right'; ctx.fillText(r[1], 588, y);
    ctx.textAlign = 'left'; ctx.fillText(r[2], 692, y);
  });
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = (ui.frame % 70 < 44) ? '#f8fafc' : '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER = rematch · ESC = character select', 640, 520);
}

function drawFightScene() {
  const m = ui.match;
  ctx.save();
  ctx.translate(impact.shakeX, impact.shakeY);
  drawArena(ctx, ui.frame, impact, m.suddenDusk);
  for (const f of m.ctx.fighters) drawFighter(ctx, f, ui.frame, impact);
  drawProjectiles(ctx, m.ctx.projectiles, ui.frame);
  drawImpactFx(ctx, impact);
  ctx.restore();
  const aiInfo = ui.sel.mode === 'cpu' && ui.ai ? { fighter: m.ctx.fighters[1], state: ui.ai.state } : null;
  drawHUD(ctx, m, aiInfo, ui.frame);
}

function startMatch() {
  const sel = ui.sel;
  ui.match = createMatch(FIGHTERS[sel.p1].id, FIGHTERS[sel.p2].id, (Date.now() % 100000) | 0);
  ui.ai = sel.mode === 'cpu' ? createAI(createRandom((Math.random() * 1e9) | 0), sel.difficulty) : null;
  if (ui.ai) {
    ui.ai.onStateChange = (s) => impact.onAIState(s);
    impact.on('ai-state-change', () => {});
  }
  ui.screen = 'fight';
  audio.announce();
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'hit') {
      impact.onHitEvent(e);
      if (e.ev.type === 'blocked') audio.block();
      else if (e.ev.type === 'ko') audio.ko();
      else if (e.move && (e.move.damage >= 11)) audio.heavyHit();
      else audio.lightHit();
      if (e.atk && e.atk.attack && e.atk.attack.burst) audio.burst();
    } else if (e.type === 'projectile') audio.projectile();
    else if (e.type === 'tech') audio.blip();
  }
}

const input = createInput();

function handleUIKeys() {
  const u = input.ui();
  if (u.mute) audio.toggleMute();
  if (ui.screen === 'title' && u.confirm) { audio.unlock(); audio.blip(); ui.screen = 'select'; return; }
  if (ui.screen === 'select') {
    if (u.back) ui.screen = 'title';
    return;
  }
  if (ui.screen === 'end') {
    if (u.confirm) { rematch(ui.match); ui.screen = 'fight'; }
    if (u.back) { ui.screen = 'select'; ui.sel.p1Done = false; ui.sel.p2Done = false; }
    return;
  }
  if (ui.screen === 'fight' && u.back) { ui.screen = 'select'; ui.sel.p1Done = false; ui.sel.p2Done = false; }
}

// Select-screen discrete navigation is edge-triggered off the pressed queues.
function handleSelectNav(p1, p2) {
  const sel = ui.sel;
  if (p1.pressed.has('left')) sel.p1 = (sel.p1 + FIGHTERS.length - 1) % FIGHTERS.length;
  if (p1.pressed.has('right')) sel.p1 = (sel.p1 + 1) % FIGHTERS.length;
  if (p1.pressed.has('light')) sel.p1Done = true;
  if (p2.pressed.has('left')) sel.p2 = (sel.p2 + FIGHTERS.length - 1) % FIGHTERS.length;
  if (p2.pressed.has('right')) sel.p2 = (sel.p2 + 1) % FIGHTERS.length;
  if (p2.pressed.has('light')) sel.p2Done = true;
  if (input.isDown('Tab')) { /* handled on keydown below */ }
  if (sel.mode === 'cpu') sel.p2Done = true;
  if (sel.p1Done && sel.p2Done) startMatch();
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (ui.screen === 'select') {
    if (e.code === 'Tab') { e.preventDefault(); ui.sel.mode = ui.sel.mode === 'cpu' ? '2p' : 'cpu'; audio.blip(); }
    if (e.code === 'Digit1') ui.sel.difficulty = 'easy';
    if (e.code === 'Digit2') ui.sel.difficulty = 'normal';
    if (e.code === 'Digit3') ui.sel.difficulty = 'hard';
    if (e.code === 'Enter' && ui.sel.mode === 'cpu') { ui.sel.p1Done = true; }
  }
});

let last = performance.now();
let acc = 0;
const STEP_MS = 1000 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  acc += Math.min(now - last, 250);
  last = now;
  ui.frame += 1;
  impact.update(ui.frame);
  const [p1, p2] = input.frame();
  handleUIKeys();
  if (ui.screen === 'select') handleSelectNav(p1, p2);
  while (acc >= STEP_MS) {
    acc -= STEP_MS;
    if (ui.screen === 'fight' && ui.match) {
      if (impact.hitStop > 0) break; // fighters freeze; background already updated above
      let inB = p2;
      if (ui.sel.mode === 'cpu' && ui.ai && ui.match.phase === 'fight') {
        inB = aiStep(ui.ai, ui.match.ctx.fighters[1], ui.match.ctx.fighters[0]);
      }
      const events = stepMatch(ui.match, [p1, inB]);
      handleEvents(events);
      if (ui.match.phase === PHASE.MATCH_END) { ui.screen = 'end'; }
    } else break;
  }
  if (ui.screen === 'title') drawTitle();
  else if (ui.screen === 'select') drawSelect();
  else if (ui.screen === 'fight') drawFightScene();
  else if (ui.screen === 'end') drawEnd();
}

async function runShot(name) {
  // Wait for the painted art to arrive (or fail) so staged frames show the final look;
  // a short timeout keeps a missing-assets run from ever hanging the capture.
  await Promise.race([loadArt(), new Promise((r) => setTimeout(r, 2500))]);
  const scene = stageShot(name, seed);
  if (scene.screen === 'select') {
    ui.sel = { ...ui.sel, ...scene.select };
    drawSelect();
    drawSelect();
    window.__shotReady = true;
    return;
  }
  ui.match = scene.match;
  ui.sel.mode = 'cpu';
  // Synthesize the impact layer the live game would show for this staged moment.
  const [A, B] = scene.match.ctx.fighters;
  const loser = A.hp <= 0 ? A : B.hp <= 0 ? B : B;
  const winner = loser === A ? B : A;
  // The 'depth' scene freezes a moment BEFORE any hit lands (a projectile still in
  // flight), so it gets no synthesized impact layer at all.
  if (name !== 'depth') {
    impact.arcs.push({ x: loser.x, y: loser.y - 84, dir: winner.facing, color: winner.def.accent, t: 2, life: 10, power: 0.9 });
    impact.glows.push({ x: loser.x, y: loser.y - 70, color: winner.def.accent, t: 1, life: 6, r: 92 });
  }
  if (name === 'fight') {
    impact.chalks.push({ x1: A.x, x2: A.x + A.facing * 180, y: A.y - 92, color: A.def.accent, t: 1, life: 8 });
    // The layered burst the live impact bus now produces for this hit: a dense
    // spark core with sizes, plus ray streaks radiating from the contact point.
    for (let i = 0; i < 14; i += 1) {
      impact.sparks.push({ x: loser.x + (i % 5 - 2) * 9, y: loser.y - 84 + ((i * 7) % 30) - 15, vx: 0, vy: 0, t: i % 4, life: 14, color: winner.def.accent2, size: 2 + (i % 4) * 0.9 });
    }
    for (let i = 0; i < 7; i += 1) {
      impact.rays.push({ x: loser.x, y: loser.y - 84, ang: (i / 7) * Math.PI * 2 + 0.4, len: 40 + (i % 3) * 14, color: winner.def.accent2, t: i % 3, life: 9 });
    }
    // The damage number the live impact bus would float for the staged hit: its value
    // is the damage the real staged blow actually dealt (recorded by shots.js).
    if (scene.hitDamage > 0) {
      impact.dmgNums.push({ x: loser.x, y: loser.y - 158, dmg: scene.hitDamage, color: winner.def.accent2, t: 5, life: 34, blocked: false });
    }
  }
  const fakeAi = scene.aiState ? { fighter: scene.match.ctx.fighters[1], state: scene.aiState } : null;
  const draw = () => {
    if (scene.match.phase === PHASE.MATCH_END) {
      // End panel over the dimmed arena only: no fighters or projectiles underneath.
      ui.match = scene.match;
      drawEnd({ fightersUnderlay: false });
      return;
    }
    ctx.save();
    drawArena(ctx, 120, impact, scene.match.suddenDusk);
    for (const f of scene.match.ctx.fighters) drawFighter(ctx, f, 120, impact);
    drawProjectiles(ctx, scene.match.ctx.projectiles, 120);
    drawImpactFx(ctx, impact);
    ctx.restore();
    drawHUD(ctx, scene.match, fakeAi, 120);
    // A staged KO frame re-stamps the shared centre banner (the same drawBanner the
    // live HUD uses) so the frozen frame always carries its "K.O.".
    if (scene.match.phase === PHASE.KO) drawBanner(ctx, scene.match);
  };
  draw();
  draw();
  window.__shotReady = true;
}

if (shotName) runShot(shotName);
else requestAnimationFrame(frame);
