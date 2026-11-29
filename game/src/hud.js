// GELANGGANG HUD: health bars with names, SENJA meter, round timer, win pips,
// combo counters, the CPU AI state pill, corner-pressure pulse and centre banners.
import { ARENA } from './fighters.js';
import { STATE_ICON } from './ai.js';
import { ROUNDS_TO_WIN } from './rounds.js';
import { ART, imgReady, drawCover } from './assets.js';

function bar(ctx, x, y, w, frac, color, flip) {
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  ctx.fillRect(x - 3, y - 3, w + 6, 24);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, y, w, 18);
  const fw = Math.max(0, Math.min(1, frac)) * w;
  const g = ctx.createLinearGradient(x, y, x, y + 18);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  if (flip) ctx.fillRect(x + w - fw, y, fw, 18);
  else ctx.fillRect(x, y, fw, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 18);
}

export function drawHUD(ctx, match, aiInfo, frame) {
  const [A, B] = match.ctx.fighters;
  ctx.textBaseline = 'alphabetic';
  // Small painted portraits beside the health bars (procedural game if absent: skipped).
  for (const [f, x] of [[A, 4], [B, 1240]]) {
    const img = ART.portraits[f.defId];
    if (imgReady(img)) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(x, 22, 36, 36, 7); ctx.clip();
      drawCover(ctx, img, x, 22, 36, 36);
      ctx.restore();
      ctx.strokeStyle = f.def.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x, 22, 36, 36, 7); ctx.stroke();
    }
  }
  // Health bars.
  bar(ctx, 46, 30, 500, A.hp / A.maxHp, A.def.accent, false);
  bar(ctx, 734, 30, 500, B.hp / B.maxHp, B.def.accent, true);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(`${A.def.name} · ${Math.ceil(A.hp)}`, 46, 24);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(B.hp)} · ${B.def.name}`, 1234, 24);
  // Meter bars (SENJA meter, glows when a SENJA BURST is ready).
  for (const [f, x, flip] of [[A, 46, false], [B, 734, true]]) {
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    ctx.fillRect(x - 3, 57, 506, 15);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, 60, 500, 9);
    const ready = f.meter >= 50;
    ctx.fillStyle = ready ? '#f472b6' : '#818cf8';
    const mw = (f.meter / 100) * 500;
    if (flip) ctx.fillRect(x + 500 - mw, 60, mw, 9); else ctx.fillRect(x, 60, mw, 9);
    if (ready) {
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = '#fbcfe8';
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.fillText('SENJA BURST READY', flip ? x + 500 : x, 84);
    }
  }
  // Timer in a dusk medallion.
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  ctx.beginPath(); ctx.arc(640, 46, 31, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = match.suddenDusk ? '#f43f5e' : '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(640, 46, 31, 0, Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = match.suddenDusk ? '#fda4af' : '#fde68a';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timer))), 640, 57);
  // Win pips.
  for (let side = 0; side < 2; side += 1) {
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      const x = side === 0 ? 566 + i * 20 : 694 - i * 20;
      ctx.beginPath(); ctx.arc(x, 88, 6, 0, Math.PI * 2);
      ctx.fillStyle = match.wins[side] > i ? '#fbbf24' : 'rgba(255,255,255,0.18)';
      ctx.fill();
    }
  }
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`ROUND ${match.round}`, 640, 104);
  // Combo counters.
  for (const [f, x, align] of [[A, 60, 'left'], [B, 1220, 'right']]) {
    if (f.combo.count >= 2) {
      ctx.font = 'bold 27px system-ui, sans-serif';
      ctx.fillStyle = f.def.accent2;
      ctx.textAlign = align;
      ctx.fillText(`${f.combo.count} HITS!`, x, 140);
    }
  }
  // Corner pressure: subtle neon pulse at a corner held for 6+ seconds.
  for (const f of [A, B]) {
    if (f.cornerT >= 360) {
      const cx = f.x <= ARENA.minX + 4 ? 26 : 1254;
      const pulse = 0.35 + 0.3 * Math.sin(frame / 6);
      ctx.strokeStyle = `rgba(244,114,182,${pulse.toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, ARENA.groundY - 60, 34 + Math.sin(frame / 6) * 4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // CPU state pill above the AI fighter.
  if (aiInfo && aiInfo.fighter) {
    const f = aiInfo.fighter;
    const label = `${STATE_ICON[aiInfo.state] || ''} ${aiInfo.state}`;
    ctx.font = 'bold 15px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 22;
    const x = Math.max(8, Math.min(1272 - w, f.x - w / 2));
    const y = f.y - 196;
    ctx.fillStyle = 'rgba(2,6,23,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 26, 13); ctx.fill();
    ctx.strokeStyle = f.def.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, 26, 13); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + 18.5);
  }
  drawBanner(ctx, match);
}

// Centre banner (ROUND n / FIGHT / K.O. / SUDDEN DUSK / TIME UP). Shared: the live HUD
// draws it every frame, and the staged-shot path re-stamps this same drawing on a
// frozen KO frame so the screenshot carries the banner the live game would show.
export function drawBanner(ctx, match) {
  if (!match.banner) return;
  const isKO = match.banner === 'K.O.';
  ctx.font = `bold ${isKO ? 92 : 56}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(2,6,23,0.85)';
  const by = isKO ? 330 : 300;
  ctx.strokeText(match.banner, 640, by);
  const g = ctx.createLinearGradient(0, by - 60, 0, by);
  g.addColorStop(0, '#fef9c3');
  g.addColorStop(1, match.banner === 'SUDDEN DUSK' ? '#f43f5e' : '#f59e0b');
  ctx.fillStyle = g;
  ctx.fillText(match.banner, 640, by);
}
