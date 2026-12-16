// 2.5D Oblique Depth-Sorted Renderer & Procedural Hero Portraits

import { ARENA_WIDTH, ARENA_HEIGHT, Y_SCALE, CAPTURE_POINT } from './arena.js';
import { buildVisionPolygon, isActorVisibleToPlayer } from './vision.js';

export function worldToScreen(wx, wy, wz, cam, canvasW, canvasH) {
  return {
    x: (wx - cam.x) + canvasW / 2,
    y: (wy - cam.y) * Y_SCALE - wz + canvasH / 2,
  };
}

export function screenToWorld(sx, sy, cam, canvasW, canvasH) {
  return {
    x: (sx - canvasW / 2) + cam.x,
    y: (sy - canvasH / 2) / Y_SCALE + cam.y,
  };
}

function shadeColor(hex, factor) {
  const c = hex.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function renderGame(ctx, state, width, height) {
  const cam = state.camera;

  // Deep atmospheric background
  ctx.fillStyle = state.theme === 'fantasy' ? '#120d1a' : '#060a14';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate(
      (Math.random() - 0.5) * state.shake,
      (Math.random() - 0.5) * state.shake
    );
  }

  // 1. Arena Floor Plate
  drawArenaFloor(ctx, state, cam, width, height);

  // 2. Ground Zones (Solar Sanctuary, Blizzard, Magma, Gravity Vortex)
  for (const z of state.zones) {
    drawZone(ctx, z, cam, width, height, state.time);
  }

  // 2b. Brawl Stars-style Ground Aim & Range Telegraph for Player
  if (state.modeState === 'playing') {
    const player = state.actors.find(a => a.isPlayer && a.alive);
    if (player) drawAimTelegraph(ctx, player, state, cam, width, height);
  }

  // 2c. Ground Landing Rings for Lobbed Thrower Bombs
  for (const l of state.lobs) {
    const land = worldToScreen(l.tx, l.ty, 0, cam, width, height);
    ctx.save();
    ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(land.x, land.y, l.splash, l.splash * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Shrinking fill ring showing detonation progress
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.ellipse(land.x, land.y, l.splash * l.t, l.splash * l.t * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Collect all Y-sorted 2.5D renderables
  const renderList = [];

  for (const ob of state.obstacles) {
    renderList.push({
      sortY: ob.y + ob.h,
      draw: () => drawExtrudedBlock(ctx, ob, cam, width, height, state.theme),
    });
  }

  for (const hp of state.healthPacks) {
    renderList.push({
      sortY: hp.y,
      draw: () => drawHealthPack(ctx, hp, cam, width, height, state.time, state.theme),
    });
  }

  for (const d of state.deployables) {
    renderList.push({
      sortY: d.y,
      draw: () => drawDeployable(ctx, d, cam, width, height, state.time),
    });
  }

  const player = state.modeState === 'playing' ? state.actors.find(a => a.isPlayer) : null;

  for (const actor of state.actors) {
    if (!actor.alive) continue;
    if (player && !isActorVisibleToPlayer(actor, player, state)) continue;
    renderList.push({
      sortY: actor.y,
      draw: () => drawHero25D(ctx, actor, cam, width, height, state.time),
    });
  }

  renderList.sort((a, b) => a.sortY - b.sortY);
  for (const item of renderList) {
    item.draw();
  }

  // 4. Projectiles & Lobbed Bombs & Slash/Wave/Beam Effects
  for (const p of state.projectiles) {
    drawProjectile(ctx, p, cam, width, height);
  }
  for (const l of state.lobs) {
    drawLob(ctx, l, cam, width, height);
  }
  for (const ef of state.effects) {
    drawEffect(ctx, ef, cam, width, height);
  }

  // 5. Particles & Effects
  for (const pt of state.particles) {
    drawParticle(ctx, pt, cam, width, height);
  }

  // 6. Floating Damage / Heal Numbers
  for (const ft of state.floatingTexts) {
    const pos = worldToScreen(ft.x, ft.y, ft.z, cam, width, height);
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = `900 ${ft.size || 15}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(ft.text, pos.x + 1, pos.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pos.x, pos.y);
    ctx.restore();
  }

  // 6b. 2.5D Smoke Clouds (rendered over actors so they obscure vision visually too)
  for (const z of state.zones) {
    if (z.kind === 'smoke') drawSmokeCloud(ctx, z, cam, width, height, state.time);
  }

  // 6c. Tactical Fog of War & Raycasted Vision Cone
  if (state.modeState === 'playing' && state.fogEnabled && player && player.alive) {
    drawFogOfWar(ctx, player, state, cam, width, height);
  }

  // 6d. Sound Ripples (Footsteps & Gunshots pulsing through Fog of War!)
  if (state.modeState === 'playing') {
    for (const sr of state.soundRipples) {
      const p = worldToScreen(sr.x, sr.y, 2, cam, width, height);
      const prog = 1 - sr.life / sr.maxLife;
      const r = 10 + sr.maxR * prog;
      ctx.save();
      ctx.globalAlpha = (sr.life / sr.maxLife) * 0.85;
      ctx.strokeStyle = sr.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * Y_SCALE, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6e. Recon-Revealed Enemy Indicators (visible through Fog & Walls!)
    for (const a of state.actors) {
      if (!a.alive || !player || a.team === player.team || a.revealedTimer <= 0) continue;
      const pos = worldToScreen(a.x, a.y, a.z + 24, cam, width, height);
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y - 18);
      ctx.lineTo(pos.x + 14, pos.y);
      ctx.lineTo(pos.x, pos.y + 18);
      ctx.lineTo(pos.x - 14, pos.y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();

  // 6f. Flashbang Blind Overlay if player is flashed
  if (state.modeState === 'playing' && player && player.alive && player.blindTimer > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 245, ${Math.min(0.88, player.blindTimer * 0.48)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 7. Custom Crosshair when actively playing on desktop
  if (state.modeState === 'playing' && !state.paused && !state.touch.enabled && state.mouse) {
    drawCrosshair(ctx, state.mouse.sx, state.mouse.sy, state.hitmarkerTimer);
  }
}

function drawArenaFloor(ctx, state, cam, width, height) {
  const tl = worldToScreen(0, 0, 0, cam, width, height);
  const br = worldToScreen(ARENA_WIDTH, ARENA_HEIGHT, 0, cam, width, height);
  const fw = br.x - tl.x;
  const fh = br.y - tl.y;
  const isFantasy = state.theme === 'fantasy';

  // Outer drop rim (2.5D floating citadel / platform thickness)
  ctx.fillStyle = isFantasy ? '#1c1526' : '#0b1224';
  ctx.fillRect(tl.x, tl.y + 24, fw, fh);

  // Main deck gradient
  const grad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
  if (isFantasy) {
    grad.addColorStop(0, '#1e2420');
    grad.addColorStop(0.5, '#26232d');
    grad.addColorStop(1, '#2b1e24');
  } else {
    grad.addColorStop(0, '#0f1a2e');
    grad.addColorStop(0.5, '#131d33');
    grad.addColorStop(1, '#1a1428');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(tl.x, tl.y, fw, fh);

  // Perspective tactical grid / stone courtyard flagstones
  ctx.strokeStyle = isFantasy ? 'rgba(245, 198, 108, 0.09)' : 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = isFantasy ? 1.5 : 1;
  const step = 110;
  ctx.beginPath();
  for (let x = 0; x <= ARENA_WIDTH; x += step) {
    const p1 = worldToScreen(x, 0, 0, cam, width, height);
    const p2 = worldToScreen(x, ARENA_HEIGHT, 0, cam, width, height);
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  }
  for (let y = 0; y <= ARENA_HEIGHT; y += step) {
    const p1 = worldToScreen(0, y, 0, cam, width, height);
    const p2 = worldToScreen(ARENA_WIDTH, y, 0, cam, width, height);
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  }
  ctx.stroke();

  // Team Spawn Pads
  const bluePad = worldToScreen(185, ARENA_HEIGHT / 2, 0, cam, width, height);
  ctx.fillStyle = isFantasy ? 'rgba(56, 189, 248, 0.14)' : 'rgba(59, 130, 246, 0.12)';
  ctx.strokeStyle = isFantasy ? '#f59e0b' : 'rgba(59, 130, 246, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(bluePad.x, bluePad.y, 115, 220 * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const redPad = worldToScreen(ARENA_WIDTH - 185, ARENA_HEIGHT / 2, 0, cam, width, height);
  ctx.fillStyle = isFantasy ? 'rgba(220, 38, 38, 0.15)' : 'rgba(239, 68, 68, 0.12)';
  ctx.strokeStyle = isFantasy ? '#f59e0b' : 'rgba(239, 68, 68, 0.45)';
  ctx.beginPath();
  ctx.ellipse(redPad.x, redPad.y, 115, 220 * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Central Aether Core / Arcane Rune Sanctuary Capture Point
  const cp = worldToScreen(CAPTURE_POINT.x, CAPTURE_POINT.y, 0, cam, width, height);
  let ringColor = isFantasy ? '#fbbf24' : '#94a3b8';
  let fillCol = isFantasy ? 'rgba(245, 158, 11, 0.10)' : 'rgba(148, 163, 184, 0.08)';
  if (state.pointOwner === 'blue') {
    ringColor = '#38bdf8';
    fillCol = 'rgba(56, 189, 248, 0.16)';
  } else if (state.pointOwner === 'red') {
    ringColor = '#ef4444';
    fillCol = 'rgba(239, 68, 68, 0.16)';
  }
  if (state.pointContested) {
    ringColor = '#f59e0b';
    fillCol = 'rgba(245, 158, 11, 0.18)';
  }

  ctx.save();
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, CAPTURE_POINT.radius, CAPTURE_POINT.radius * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fantasy rotating arcane rune hexagram inside the central circle
  if (isFantasy) {
    ctx.strokeStyle = ringColor;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    const rot = state.time * 0.35;
    for (let tri = 0; tri < 2; tri++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = rot + tri * Math.PI + (i * Math.PI * 2) / 3;
        const rx = cp.x + Math.cos(a) * CAPTURE_POINT.radius * 0.78;
        const ry = cp.y + Math.sin(a) * CAPTURE_POINT.radius * 0.78 * Y_SCALE;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
  }

  // Pulsing inner core ring
  const pulse = 0.55 + 0.15 * Math.sin(state.time * 3.5);
  ctx.strokeStyle = ringColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, CAPTURE_POINT.radius * pulse, CAPTURE_POINT.radius * pulse * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Arena Perimeter Border (Golden stone trim vs Neon cyan)
  ctx.strokeStyle = isFantasy ? 'rgba(245, 158, 11, 0.5)' : 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 3;
  ctx.strokeRect(tl.x, tl.y, fw, fh);
}

function drawExtrudedBlock(ctx, ob, cam, width, height, theme = 'scifi') {
  const tl = worldToScreen(ob.x, ob.y, 0, cam, width, height);
  const br = worldToScreen(ob.x + ob.w, ob.y + ob.h, 0, cam, width, height);
  const bw = br.x - tl.x;
  const bh = br.y - tl.y;
  const h = ob.height;
  const isFantasy = theme === 'fantasy';

  // Ground cast shadow
  ctx.fillStyle = 'rgba(2, 6, 16, 0.48)';
  ctx.beginPath();
  ctx.moveTo(tl.x, br.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(br.x + h * 0.45, br.y + h * 0.28);
  ctx.lineTo(tl.x + h * 0.45, br.y + h * 0.28);
  ctx.closePath();
  ctx.fill();

  // Front vertical wall facade
  ctx.fillStyle = ob.isIce
    ? '#0891b2'
    : isFantasy
      ? '#3f3848'
      : shadeColor(ob.color, 0.72);
  ctx.fillRect(tl.x, br.y - h, bw, h);

  // Architectural stone brick / tech ribs on front face
  ctx.strokeStyle = isFantasy ? 'rgba(245, 198, 108, 0.16)' : 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.strokeRect(tl.x, br.y - h, bw, h);

  // Elevated roof face
  const roofY = tl.y - h;
  ctx.fillStyle = ob.isIce
    ? '#22d3ee'
    : isFantasy
      ? (ob.height <= 42 ? '#57534e' : '#4a4453')
      : shadeColor(ob.color, 1.15);
  ctx.fillRect(tl.x, roofY, bw, bh);

  // Glowing neon trim (Sci-Fi) or enchanted gold rune trim (Fantasy)
  ctx.fillStyle = ob.isIce ? '#cffafe' : (isFantasy ? '#f59e0b' : (ob.trim || '#38bdf8'));
  ctx.fillRect(tl.x, br.y - h, bw, 3.5);

  // Crisp roof outline
  ctx.strokeStyle = isFantasy ? 'rgba(251, 191, 36, 0.28)' : 'rgba(226, 232, 240, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(tl.x, roofY, bw, bh);
}

function drawHealthPack(ctx, hp, cam, width, height, time, theme = 'scifi') {
  const bob = Math.sin(time * 4 + hp.x) * 4;
  const base = worldToScreen(hp.x, hp.y, 0, cam, width, height);
  const isFantasy = theme === 'fantasy';

  // Pad
  ctx.fillStyle = isFantasy ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.16)';
  ctx.strokeStyle = hp.cooldown > 0 ? 'rgba(148,163,184,0.3)' : (isFantasy ? '#fbbf24' : '#10b981');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 20, 20 * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (hp.cooldown > 0) return;

  const top = worldToScreen(hp.x, hp.y, 14 + bob, cam, width, height);
  if (isFantasy) {
    // Glowing Emerald Mana/Healing Potion Flask
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(top.x, top.y + 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(top.x - 3.5, top.y - 11, 7, 5);
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.arc(top.x - 3, top.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 2.5D glowing sci-fi medkit cube
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(top.x - 11, top.y - 9, 22, 18);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(top.x - 3, top.y - 6, 6, 12);
    ctx.fillRect(top.x - 6, top.y - 3, 12, 6);
  }
}

function drawZone(ctx, z, cam, width, height, time) {
  if (z.kind === 'smoke') return; // Drawn in 2.5D smoke pass above actors
  const pos = worldToScreen(z.x, z.y, 0, cam, width, height);
  const pulse = 1 + 0.04 * Math.sin(time * 7);
  ctx.save();
  ctx.globalAlpha = Math.min(0.42, (z.life / z.maxLife) * 0.5 + 0.12);
  ctx.fillStyle = z.color;
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, z.radius * pulse, z.radius * pulse * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = z.color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawDeployable(ctx, d, cam, width, height, time) {
  const base = worldToScreen(d.x, d.y, 0, cam, width, height);
  const teamCol = d.team === 'blue' ? '#38bdf8' : '#ef4444';

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 3, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (d.kind === 'turret') {
    // 2.5D tripod & gun barrel
    ctx.fillStyle = '#334155';
    ctx.fillRect(base.x - 12, base.y - 16, 24, 16);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(base.x, base.y - 20, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = teamCol;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Barrel
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - 20);
    ctx.lineTo(base.x + Math.cos(d.angle) * 20, base.y - 20 + Math.sin(d.angle) * 14);
    ctx.stroke();

    // Mini HP bar
    const pct = Math.max(0, d.hp / d.maxHp);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(base.x - 18, base.y - 40, 36, 5);
    ctx.fillStyle = teamCol;
    ctx.fillRect(base.x - 18, base.y - 40, 36 * pct, 5);
  } else if (d.kind === 'mine') {
    const pulse = 0.6 + 0.4 * Math.sin(time * 9);
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(base.x, base.y - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHero25D(ctx, actor, cam, width, height, time) {
  const hero = actor.hero;
  const ground = worldToScreen(actor.x, actor.y, 0, cam, width, height);
  const bodyPos = worldToScreen(actor.x, actor.y, actor.z, cam, width, height);
  const r = actor.radius;
  const teamCol = actor.team === 'blue' ? '#38bdf8' : '#ef4444';

  // 1. Ground Shadow (shrinks slightly with altitude Z for authentic 2.5D feel)
  const zScale = Math.max(0.45, 1 - actor.z / 260);
  ctx.fillStyle = 'rgba(2, 6, 18, 0.55)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 4, r * 1.15 * zScale, r * 0.72 * zScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Ground Team Indicator Ring
  ctx.strokeStyle = actor.isPlayer ? '#f8fafc' : teamCol;
  ctx.lineWidth = actor.isPlayer ? 2.8 : 2;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 2, r * 1.25, r * 0.85, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Draw 2.5D Hero Silhouette
  const bob = actor.z > 4 ? 0 : Math.sin(time * 9 + actor.x * 0.05) * (actor.isMoving ? 2.5 : 0.8);
  drawHeroModel(ctx, bodyPos.x, bodyPos.y - bob, hero, actor.angle, r, actor, time);

  // 4. Directional Hardlight Barrier (Aegis)
  if (actor.barrierHp > 0 && actor.barrierTimer > 0) {
    ctx.save();
    ctx.translate(bodyPos.x, bodyPos.y - 16);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, r + 24, actor.angle - 0.85, actor.angle + 0.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Deflect Stance Aura (Kinetic)
  if (actor.deflectTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 16, r + 14, time * 12, time * 12 + Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Cryo Stasis Ice Block (Frostbyte)
  if (actor.stasisTimer > 0) {
    ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 18, r + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 7. Overhead Health & Nameplate
  const barW = 48;
  const barX = bodyPos.x - barW / 2;
  const barY = bodyPos.y - 54 - (hero.visual === 'mech' ? 8 : 0);

  ctx.font = '700 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = actor.isPlayer ? '#fde047' : (actor.team === 'blue' ? '#bae6fd' : '#fecaca');
  ctx.fillText(actor.isPlayer ? `★ ${hero.name}` : hero.name, bodyPos.x, barY - 4);

  ctx.fillStyle = 'rgba(6, 10, 20, 0.85)';
  ctx.fillRect(barX, barY, barW, 6);
  const hpPct = Math.max(0, actor.hp / actor.maxHp);
  ctx.fillStyle = actor.team === 'blue' ? '#10b981' : '#ef4444';
  ctx.fillRect(barX, barY, barW * hpPct, 6);

  if (actor.shield > 0) {
    const shPct = Math.min(1, actor.shield / actor.maxHp);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(barX, barY - 3, barW * shPct, 2.5);
  }
}

export function drawHeroModel(ctx, cx, cy, hero, angle, r, actor, time) {
  ctx.save();
  ctx.translate(cx, cy);

  const height = hero.visual === 'mech' ? 32 : hero.visual === 'heavy' ? 28 : 24;

  // Ult active golden aura
  if (actor && actor.ultActiveTimer > 0) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.beginPath();
    ctx.arc(0, -height * 0.5, r + 14 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Winged silhouette (Valkyrie)
  if (hero.visual === 'winged') {
    ctx.fillStyle = hero.accent;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -height * 0.7);
    ctx.lineTo(-r * 1.9, -height * 1.25);
    ctx.lineTo(-r * 1.4, -height * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.6, -height * 0.7);
    ctx.lineTo(r * 1.9, -height * 1.25);
    ctx.lineTo(r * 1.4, -height * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  // Extruded 2.5D torso cylinder
  const torsoGrad = ctx.createLinearGradient(-r, -height, r, 0);
  torsoGrad.addColorStop(0, hero.color);
  torsoGrad.addColorStop(1, hero.secondary);
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-r * 0.85, -height, r * 1.7, height, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Shoulder pauldrons for Heavy / Mech
  if (hero.visual === 'heavy' || hero.visual === 'mech') {
    ctx.fillStyle = hero.accent;
    ctx.fillRect(-r * 1.15, -height + 2, r * 0.5, 11);
    ctx.fillRect(r * 0.65, -height + 2, r * 0.5, 11);
  }

  // Head / Helmet
  const headY = -height - 7;
  ctx.fillStyle = hero.secondary;
  ctx.beginPath();
  ctx.arc(0, headY, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hero.color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Halo ring for Supports
  if (hero.visual === 'halo') {
    ctx.strokeStyle = hero.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, headY - 12, r * 0.75, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Directional Glowing Visor
  const vx = Math.cos(angle) * (r * 0.34);
  const vy = Math.sin(angle) * (r * 0.24);
  ctx.fillStyle = hero.accent;
  ctx.beginPath();
  ctx.arc(vx, headY + vy, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Directional 2.5D Held Weapon (unique per archetype!)
  const wm = hero.weaponModel || 'rifle';
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const handX = cos * 8;
  const handY = -height * 0.55 + sin * 5;
  const tipX = cos * (r + 14);
  const tipY = -height * 0.55 + sin * (r + 14) * 0.72;

  ctx.lineCap = 'round';
  if (wm === 'hammer') {
    // Heavy Energy Great-Hammer
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(angle);
    ctx.fillStyle = hero.accent;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-5, -13, 12, 26);
    ctx.strokeRect(-5, -13, 12, 26);
    ctx.restore();
  } else if (wm === 'katana') {
    // Glowing Cyber Katana Blade
    const bladeX = cos * (r + 22);
    const bladeY = -height * 0.55 + sin * (r + 22) * 0.72;
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(bladeX, bladeY);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (wm === 'staff') {
    // Radiant Sun Staff with floating orb
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (wm === 'guitar') {
    // Sonic Synthesizer / Bass
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (wm === 'mortar') {
    // Wide Artillery Lobber Tube
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rifle / Sniper / SMG / Rocket / Mech / Sprayer
    const len = wm === 'sniper' ? r + 20 : r + 12;
    const wx = cos * len;
    const wy = sin * len * 0.72;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = (hero.visual === 'heavy' || hero.visual === 'mech' || wm === 'rocket') ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(wx, -height * 0.55 + wy);
    ctx.stroke();
    ctx.fillStyle = hero.accent;
    ctx.beginPath();
    ctx.arc(wx, -height * 0.55 + wy, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawAimTelegraph(ctx, player, state, cam, width, height) {
  const w = player.hero.primary;
  const origin = worldToScreen(player.x, player.y, 0, cam, width, height);
  const ang = player.angle;

  ctx.save();
  ctx.globalAlpha = state.touch.aimActive ? 0.32 : 0.16;
  ctx.fillStyle = w.projColor || '#38bdf8';
  ctx.strokeStyle = w.projColor || '#38bdf8';
  ctx.lineWidth = 2;

  if (w.type === 'melee' || w.type === 'cone' || w.type === 'wave') {
    // Translucent Brawl Stars fan/cone arc on the ground
    const arc = w.arc || 0.5;
    const steps = 16;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    for (let i = 0; i <= steps; i++) {
      const a = ang - arc + (arc * 2 * i) / steps;
      const p = worldToScreen(player.x + Math.cos(a) * w.range, player.y + Math.sin(a) * w.range, 0, cam, width, height);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha *= 1.8;
    ctx.stroke();
  } else if (w.type === 'lob') {
    const dist = state.touch.enabled
      ? w.range * 0.78
      : Math.min(w.range, Math.max(90, Math.hypot(state.mouse.wx - player.x, state.mouse.wy - player.y)));
    const land = worldToScreen(player.x + Math.cos(ang) * dist, player.y + Math.sin(ang) * dist, 0, cam, width, height);
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(land.x, land.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.ellipse(land.x, land.y, w.splash || 80, (w.splash || 80) * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Sleek directional aim lane up to hero range
    const end = worldToScreen(player.x + Math.cos(ang) * w.range, player.y + Math.sin(ang) * w.range, 0, cam, width, height);
    ctx.lineWidth = w.type === 'beam' ? 14 : 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLob(ctx, l, cam, width, height) {
  const ground = worldToScreen(l.x, l.y, 0, cam, width, height);
  const pos = worldToScreen(l.x, l.y, l.z, cam, width, height);
  // Shadow shrinks as bomb rises high in Z over walls
  const zScale = Math.max(0.4, 1 - l.z / 240);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, 11 * zScale, 7 * zScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing lava bomb sphere
  ctx.fillStyle = l.color;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(pos.x - 2, pos.y - 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSmokeCloud(ctx, z, cam, width, height, time) {
  const base = worldToScreen(z.x, z.y, 18, cam, width, height);
  const fade = Math.min(1, z.life / 1.2);
  ctx.save();
  ctx.globalAlpha = 0.86 * fade;
  const puffs = [
    { ox: 0, oy: 0, r: z.radius * 0.85, c: '#334155' },
    { ox: -z.radius * 0.38, oy: -10, r: z.radius * 0.56, c: '#475569' },
    { ox: z.radius * 0.36, oy: -6, r: z.radius * 0.54, c: '#475569' },
    { ox: 0, oy: -22 + Math.sin(time * 2.5) * 4, r: z.radius * 0.62, c: '#64748b' },
  ];
  for (const pf of puffs) {
    ctx.fillStyle = pf.c;
    ctx.beginPath();
    ctx.ellipse(base.x + pf.ox, base.y + pf.oy, pf.r, pf.r * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFogOfWar(ctx, player, state, cam, width, height) {
  const poly = buildVisionPolygon(player, state);
  if (poly.length < 3) return;

  ctx.save();
  // Even-odd fill: dark fog everywhere EXCEPT inside the raycasted Vision Cone
  ctx.beginPath();
  ctx.rect(-40, -40, width + 80, height + 80);
  for (let i = 0; i < poly.length; i++) {
    const sp = worldToScreen(poly[i].x, poly[i].y, 0, cam, width, height);
    if (i === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fill('evenodd');

  // Subtle tactical vision-cone perimeter edge
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const sp = worldToScreen(poly[i].x, poly[i].y, 0, cam, width, height);
    if (i === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawEffect(ctx, ef, cam, width, height) {
  const prog = 1 - ef.life / ef.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.max(0, ef.life / ef.maxLife);

  if (ef.kind === 'recon') {
    const p = worldToScreen(ef.x, ef.y, ef.z, cam, width, height);
    const r = ef.radius * prog;
    ctx.strokeStyle = ef.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fill();
  } else if (ef.kind === 'slash' || ef.kind === 'wave') {
    const r = ef.kind === 'wave' ? ef.radius * (0.25 + prog * 0.85) : ef.radius;
    const steps = 14;
    ctx.strokeStyle = ef.color;
    ctx.lineWidth = ef.kind === 'slash' ? 14 * (1 - prog * 0.5) : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = ef.angle - ef.arc + (ef.arc * 2 * i) / steps;
      const p = worldToScreen(ef.x + Math.cos(a) * r, ef.y + Math.sin(a) * r, ef.z, cam, width, height);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (ef.kind === 'beam') {
    const p1 = worldToScreen(ef.x1, ef.y1, ef.z, cam, width, height);
    const p2 = worldToScreen(ef.x2, ef.y2, ef.z, cam, width, height);
    ctx.strokeStyle = ef.color;
    ctx.lineWidth = 14 * (ef.life / ef.maxLife);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 * (ef.life / ef.maxLife);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx, p, cam, width, height) {
  const ground = worldToScreen(p.x, p.y, 0, cam, width, height);
  const pos = worldToScreen(p.x, p.y, p.z, cam, width, height);

  // Small ground shadow under projectile
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, p.size * 0.9, p.size * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trail
  const prev = worldToScreen(p.x - p.vx * 0.025, p.y - p.vy * 0.025, p.z, cam, width, height);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = p.size * 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(prev.x, prev.y);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();

  // Bright core
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, p.size * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticle(ctx, pt, cam, width, height) {
  const pos = worldToScreen(pt.x, pt.y, pt.z, cam, width, height);
  ctx.save();
  ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
  ctx.fillStyle = pt.color;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, pt.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrosshair(ctx, x, y, hitmarkerTimer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = 2;
  const g = 6;
  const len = 8;
  ctx.beginPath();
  ctx.moveTo(-g - len, 0); ctx.lineTo(-g, 0);
  ctx.moveTo(g, 0); ctx.lineTo(g + len, 0);
  ctx.moveTo(0, -g - len); ctx.lineTo(0, -g);
  ctx.moveTo(0, g); ctx.lineTo(0, g + len);
  ctx.stroke();

  if (hitmarkerTimer > 0) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9, -9); ctx.lineTo(-3, -3);
    ctx.moveTo(9, -9); ctx.lineTo(3, -3);
    ctx.moveTo(-9, 9); ctx.lineTo(-3, 3);
    ctx.moveTo(9, 9); ctx.lineTo(3, 3);
    ctx.stroke();
  }
  ctx.restore();
}

// Render minimap in top-right HUD
export function renderMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const sx = w / ARENA_WIDTH;
  const sy = h / ARENA_HEIGHT;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#080e1d';
  ctx.fillRect(0, 0, w, h);

  // Capture point
  ctx.strokeStyle = state.pointOwner === 'blue' ? '#38bdf8' : state.pointOwner === 'red' ? '#ef4444' : '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(CAPTURE_POINT.x * sx, CAPTURE_POINT.y * sy, CAPTURE_POINT.radius * sx, 0, Math.PI * 2);
  ctx.stroke();

  // Obstacles
  ctx.fillStyle = '#334155';
  for (const ob of state.obstacles) {
    ctx.fillRect(ob.x * sx, ob.y * sy, ob.w * sx, ob.h * sy);
  }

  // Actors (respect Fog of War on minimap!)
  const player = state.actors.find(a => a.isPlayer);
  for (const a of state.actors) {
    if (!a.alive) continue;
    if (player && !isActorVisibleToPlayer(a, player, state)) continue;
    ctx.fillStyle = a.isPlayer ? '#fde047' : (a.team === 'blue' ? '#38bdf8' : '#ef4444');
    ctx.beginPath();
    ctx.arc(a.x * sx, a.y * sy, a.isPlayer ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Animated 2.5D hero portrait for Main Menu & Hero Select cards
export function drawHeroPortrait(canvas, hero, time = 0) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const scale = w / 120;
  ctx.save();
  ctx.translate(w / 2, h * 0.68);
  ctx.scale(scale, scale);

  // Pedestal ring
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.strokeStyle = hero.color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 6, 30, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const angle = Math.sin(time * 1.4) * 0.55 + 0.35;
  const hover = Math.sin(time * 3) * 2.5;
  drawHeroModel(ctx, 0, -hover, hero, angle, hero.radius * 0.95, null, time);
  ctx.restore();
}
