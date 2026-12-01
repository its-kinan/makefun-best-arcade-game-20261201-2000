// Starforge Salvage — every pixel the player sees.
// Canvas 2D, drawn fresh each frame from the world state: the starfield,
// the ringed planet, the skiff, the falling field, the HUD and the
// title / pause / game-over screens. No images, no fonts from the
// network — only canvas paths and the system font stack.

import { LIVES, PALETTE, PULSE_MAX, SCORE, SHIP, VIEW } from './config.js';
import { comboMultiplier } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { draw(state) { drawFrame(ctx, state); } };
}

function drawFrame(ctx, s) {
  ctx.save();
  if (s.shake > 0) {
    ctx.translate(((s.tick * 37) % 11) - 5, ((s.tick * 53) % 9) - 4);
  }
  drawSky(ctx, s);
  drawPlanet(ctx, s);
  drawStars(ctx, s);
  drawEntities(ctx, s);
  drawParticles(ctx, s);
  drawShip(ctx, s);
  drawFloaters(ctx, s);
  drawHud(ctx, s);
  if (s.banner) drawBanner(ctx, s);
  if (s.mode === 'title') drawTitle(ctx, s);
  if (s.mode === 'paused') drawPaused(ctx, s);
  if (s.mode === 'over') drawGameOver(ctx, s);
  ctx.restore();
}

function drawSky(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Nebula washes.
  nebula(ctx, 980, 180, 260, PALETTE.nebulaPurple);
  nebula(ctx, 240, 420, 300, PALETTE.nebulaTeal);
  nebula(ctx, 700, 620, 220, PALETTE.nebulaPink);
  // Floor glow: the belt's lower edge.
  const floor = ctx.createLinearGradient(0, 640, 0, VIEW.height);
  floor.addColorStop(0, 'rgba(34, 211, 238, 0)');
  floor.addColorStop(1, 'rgba(34, 211, 238, 0.10)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 640, VIEW.width, VIEW.height - 640);
}

function nebula(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawPlanet(ctx, s) {
  // A ringed gas giant hanging over the left of the belt.
  const cx = 178 + Math.sin(s.planetSeed * 6.28) * 8;
  const cy = 128;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);
  const g = ctx.createLinearGradient(-90, -70, 90, 70);
  g.addColorStop(0, '#312e81');
  g.addColorStop(0.5, '#6d28d9');
  g.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 92, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 128, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 148, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Cloud bands.
  ctx.fillStyle = 'rgba(221, 214, 254, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-18, -18, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(22, 16, 70, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStars(ctx, s) {
  for (let layer = 0; layer < s.stars.length; layer++) {
    for (const st of s.stars[layer]) {
      const alpha = 0.35 + 0.55 * Math.abs(Math.sin(st.tw));
      ctx.fillStyle = layer === 2 ? `rgba(232, 251, 255, ${alpha})` : `rgba(165, 200, 220, ${alpha * 0.8})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawShip(ctx, s) {
  if (s.mode === 'over') return;
  const x = s.shipX;
  const y = SHIP.y;
  const blink = s.tick < s.shipInvulnerableUntil && Math.floor(s.tick / 6) % 2 === 0;
  ctx.save();
  ctx.translate(x, y);
  if (blink) ctx.globalAlpha = 0.35;

  // Engine flame.
  const flick = 10 + Math.sin(s.tick * 0.9) * 4;
  const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick + 16);
  flame.addColorStop(0, 'rgba(251, 191, 36, 0.9)');
  flame.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-9, 12);
  ctx.lineTo(0, 12 + flick + 16);
  ctx.lineTo(9, 12);
  ctx.closePath();
  ctx.fill();

  // Tractor glow above the hull: the catch zone.
  const beam = ctx.createLinearGradient(0, -14, 0, -58);
  beam.addColorStop(0, 'rgba(34, 211, 238, 0.20)');
  beam.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-30, -12);
  ctx.lineTo(-12, -58);
  ctx.lineTo(12, -58);
  ctx.lineTo(30, -12);
  ctx.closePath();
  ctx.fill();

  // Hull.
  ctx.shadowColor = PALETTE.shipGlow;
  ctx.shadowBlur = 18;
  const hull = ctx.createLinearGradient(-40, 0, 40, 0);
  hull.addColorStop(0, '#7dd3fc');
  hull.addColorStop(0.5, PALETTE.shipHull);
  hull.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(30, 2);
  ctx.lineTo(46, 12);
  ctx.lineTo(20, 14);
  ctx.lineTo(-20, 14);
  ctx.lineTo(-46, 12);
  ctx.lineTo(-30, 2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // Cockpit and trim.
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.ellipse(0, -4, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 251, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-2, -5, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.shipTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-38, 10);
  ctx.lineTo(38, 10);
  ctx.stroke();
  ctx.restore();
}

function drawEntities(ctx, s) {
  for (const e of s.entities) {
    if (e.kind === 'shard') drawShard(ctx, e, PALETTE.cyan, PALETTE.cyanSoft);
    else if (e.kind === 'core') drawShard(ctx, e, PALETTE.gold, PALETTE.goldSoft);
    else drawMine(ctx, e, s);
  }
}

function drawShard(ctx, e, color, soft) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.rot);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -e.size);
  ctx.lineTo(e.size * 0.7, 0);
  ctx.lineTo(0, e.size);
  ctx.lineTo(-e.size * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = soft;
  ctx.beginPath();
  ctx.moveTo(0, -e.size * 0.55);
  ctx.lineTo(e.size * 0.38, 0);
  ctx.lineTo(0, e.size * 0.55);
  ctx.lineTo(-e.size * 0.38, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMine(ctx, e, s) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const pulse = 1 + Math.sin(s.tick * 0.12 + e.phase) * 0.12;
  ctx.scale(pulse, pulse);
  ctx.shadowColor = PALETTE.red;
  ctx.shadowBlur = 18;
  // Spikes.
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + e.rot * 0.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * e.size * 0.7, Math.sin(a) * e.size * 0.7);
    ctx.lineTo(Math.cos(a) * (e.size + 9), Math.sin(a) * (e.size + 9));
    ctx.stroke();
  }
  // Body.
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, e.size);
  g.addColorStop(0, '#fb7185');
  g.addColorStop(0.55, '#e11d48');
  g.addColorStop(1, '#4c0519');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, e.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Warning ring.
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, e.size + 7 + Math.sin(s.tick * 0.15 + e.phase) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, s) {
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, s) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  for (const f of s.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 30);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, s) {
  // Top band.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, 84, VIEW.width, 2);

  // Lives, top left: little skiffs.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('LIVES', 28, 26);
  for (let i = 0; i < LIVES; i++) {
    const x = 34 + i * 34;
    const y = 52;
    ctx.save();
    ctx.translate(x, y);
    if (i < s.lives) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.shadowColor = PALETTE.shipGlow;
      ctx.shadowBlur = 8;
    } else {
      ctx.fillStyle = 'rgba(143, 184, 201, 0.25)';
    }
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(16, 7);
    ctx.lineTo(-16, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('SCORE', VIEW.width / 2, 26);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textBright;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(String(s.score).padStart(6, '0'), VIEW.width / 2, 64);
  ctx.shadowBlur = 0;

  // Combo bar under the score, floating just below the HUD band.
  const mult = comboMultiplier(s.combo);
  if (s.combo >= 2) {
    const w = 150;
    const x0 = VIEW.width / 2 - w / 2;
    ctx.fillStyle = 'rgba(6, 10, 29, 0.72)';
    ctx.fillRect(x0 - 12, 92, w + 24, 30);
    ctx.fillStyle = 'rgba(143, 184, 201, 0.25)';
    ctx.fillRect(x0, 98, w, 5);
    ctx.fillStyle = mult >= 3 ? PALETTE.gold : PALETTE.cyan;
    ctx.fillRect(x0, 98, (w * (s.combo % SCORE.comboStep || SCORE.comboStep)) / SCORE.comboStep, 5);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = mult >= 3 ? PALETTE.goldSoft : PALETTE.cyanSoft;
    ctx.fillText(`COMBO x${mult} · ${s.combo} IN A ROW`, VIEW.width / 2, 116);
  }

  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('WAVE', VIEW.width - 28, 26);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textBright;
  ctx.fillText(String(s.wave).padStart(2, '0'), VIEW.width - 28, 64);

  // Pulse charges, bottom left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('PULSE  [SPACE]', 28, VIEW.height - 44);
  for (let i = 0; i < PULSE_MAX; i++) {
    ctx.beginPath();
    ctx.arc(40 + i * 26, VIEW.height - 24, 8, 0, Math.PI * 2);
    if (i < s.pulses) {
      ctx.fillStyle = PALETTE.violet;
      ctx.shadowColor = 'rgba(167, 139, 250, 0.7)';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(143, 184, 201, 0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Controls hint, bottom right.
  ctx.textAlign = 'right';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('← → / mouse to fly · P pause · M mute', VIEW.width - 28, VIEW.height - 24);
}

function drawBanner(ctx, s) {
  const b = s.banner;
  const fade = Math.min(1, (b.until - s.tick) / 30, (s.tick - (b.until - 110)) / 12 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textBright;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText(b.text, VIEW.width / 2, 250);
  ctx.shadowBlur = 0;
  if (b.sub) {
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(b.sub, VIEW.width / 2, 282);
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 10, 29, 0.82)';
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 150, 700, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cyanSoft;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('A NEON SALVAGE ARCADE', VIEW.width / 2, 205);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textBright;
  ctx.shadowColor = 'rgba(34, 211, 238, 0.8)';
  ctx.shadowBlur = 28;
  ctx.fillText('STARFORGE', VIEW.width / 2, 280);
  ctx.fillText('SALVAGE', VIEW.width / 2, 348);
  ctx.shadowBlur = 0;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Catch the falling star-shards. Dodge the mines.', VIEW.width / 2, 396);
  ctx.fillText('Chain catches to raise your combo — gold cores pay 5x.', VIEW.width / 2, 424);
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('ENTER or CLICK to launch  ·  SPACE fires a pulse', VIEW.width / 2, 478);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('← → or A / D or mouse to fly · P pause · M mute', VIEW.width / 2, 522);
}

function drawPaused(ctx, s) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textBright;
  ctx.fillText('PAUSED', VIEW.width / 2, 350);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Press P to keep flying', VIEW.width / 2, 392);
}

function drawGameOver(ctx, s) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 330, 130, 620, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.redSoft;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('SIGNAL LOST', VIEW.width / 2, 188);
  ctx.fillStyle = PALETTE.textBright;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(244, 63, 94, 0.7)';
  ctx.shadowBlur = 22;
  ctx.fillText('GAME OVER', VIEW.width / 2, 256);
  ctx.shadowBlur = 0;

  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 306);
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.fillText(String(s.score).padStart(6, '0'), VIEW.width / 2, 362);

  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.textBright;
  const rows = [
    `Wave reached      ${s.wave}`,
    `Shards salvaged   ${s.shardsCaught}  (${s.coresCaught} gold cores)`,
    `Best combo        x${comboMultiplier(s.bestCombo)}  ·  ${s.bestCombo} in a row`,
    `Mines dodged      ${s.minesDodged}  ·  near misses  ${s.nearMisses}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, 410 + i * 30));

  ctx.fillStyle = PALETTE.cyanSoft;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R or CLICK to fly again', VIEW.width / 2, 556);
}
