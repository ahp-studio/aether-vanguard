// 2.5D Oblique Depth-Sorted Renderer & Procedural Hero Portraits
// Elevated stylized visuals: atmospheric lighting, beveled 2.5D architecture, additive energy VFX, and crisp tactical readability.

import { ARENA_WIDTH, ARENA_HEIGHT, Y_SCALE, CAPTURE_POINT } from './arena.js';
import { buildVisionPolygon, isActorVisibleToPlayer } from './vision.js';
import { drawHeroCharacterArt } from './characterArt.js';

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
  if (!hex || hex[0] !== '#') return hex || '#ffffff';
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map(ch => ch + ch).join('') : c;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

// Deterministic ambient starfield / floating motes for atmospheric depth
const AMBIENT_MOTES = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 389 + 137) % ARENA_WIDTH),
  y: ((i * 271 + 89) % ARENA_HEIGHT),
  z: 18 + ((i * 53) % 72),
  size: 1.2 + (i % 3) * 0.75,
  speed: 0.4 + (i % 5) * 0.18,
  phase: i * 1.37,
}));

// Cached Offscreen Procedural Surface Textures (zero per-frame generation cost!)
const _texCache = { scifiFloor: null, fantasyFloor: null };

function getFloorPattern(ctx, isFantasy) {
  const key = isFantasy ? 'fantasyFloor' : 'scifiFloor';
  if (_texCache[key]) return _texCache[key];
  if (typeof document === 'undefined') return null;

  const tw = 220;
  const th = Math.round(220 * Y_SCALE); // Aligned to 2x2 arena grid tiles
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const g = c.getContext('2d');

  // Subtle deterministic micro-grain (brushed gunmetal vs weathered slate)
  let seed = isFantasy ? 4219 : 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (isFantasy) {
    // Dressed stone courtyard micro-grain + subtle warm mineral speckles
    for (let i = 0; i < 420; i++) {
      const x = rand() * tw;
      const y = rand() * th;
      const w = 1 + rand() * 3.5;
      const h = 1 + rand() * 2.2;
      g.fillStyle = rand() > 0.5 ? 'rgba(255, 232, 185, 0.032)' : 'rgba(8, 5, 14, 0.065)';
      g.fillRect(x, y, w, h);
    }
    // Subtle flagstone bevel seams
    g.strokeStyle = 'rgba(255, 220, 155, 0.045)';
    g.lineWidth = 1;
    g.strokeRect(2, 2, tw / 2 - 4, th / 2 - 4);
    g.strokeRect(tw / 2 + 2, th / 2 + 2, tw / 2 - 4, th / 2 - 4);
  } else {
    // Brushed gunmetal / carbon-slate industrial deck plates
    for (let i = 0; i < 360; i++) {
      const x = rand() * tw;
      const y = rand() * th;
      const len = 8 + rand() * 28;
      g.fillStyle = rand() > 0.45 ? 'rgba(203, 213, 225, 0.026)' : 'rgba(2, 6, 18, 0.055)';
      g.fillRect(x, y, len, 1);
    }
    // Subtle recessed deck panel bevels & corner hex rivets
    const hw = tw / 2;
    const hh = th / 2;
    for (const ox of [0, hw]) {
      for (const oy of [0, hh]) {
        g.strokeStyle = 'rgba(226, 232, 240, 0.045)';
        g.lineWidth = 1;
        g.strokeRect(ox + 3, oy + 3, hw - 6, hh - 6);
        // Corner recessed bolts
        g.fillStyle = 'rgba(148, 163, 184, 0.14)';
        g.fillRect(ox + 7, oy + 7, 2.2, 2.2);
        g.fillRect(ox + hw - 9.2, oy + 7, 2.2, 2.2);
        g.fillRect(ox + 7, oy + hh - 9.2, 2.2, 2.2);
        g.fillRect(ox + hw - 9.2, oy + hh - 9.2, 2.2, 2.2);
      }
    }
  }

  _texCache[key] = ctx.createPattern(c, 'repeat');
  return _texCache[key];
}

export function renderGame(ctx, state, width, height) {
  const cam = state.camera;
  const isFantasy = state.theme === 'fantasy';

  // 0. Deep Atmospheric Void Backdrop with subtle radial nebula
  const bgGrad = ctx.createRadialGradient(
    width * 0.5, height * 0.45, Math.min(width, height) * 0.1,
    width * 0.5, height * 0.5, Math.max(width, height) * 0.85
  );
  if (isFantasy) {
    bgGrad.addColorStop(0, '#1d1429');
    bgGrad.addColorStop(0.55, '#120c1b');
    bgGrad.addColorStop(1, '#09060f');
  } else {
    bgGrad.addColorStop(0, '#0c162b');
    bgGrad.addColorStop(0.55, '#070c18');
    bgGrad.addColorStop(1, '#03060d');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate(
      (Math.random() - 0.5) * state.shake,
      (Math.random() - 0.5) * state.shake
    );
  }

  // 1. Arena Floor Plate, Undercarriage & Environmental Lighting
  drawArenaFloor(ctx, state, cam, width, height);

  // 1b. Persistent Fading Ground Decals (blast scorch marks, cryo frost patches, dash scuffs)
  if (state.decals && state.decals.length > 0) {
    drawDecals(ctx, state.decals, cam, width, height);
  }

  // 1c. Dynamic Real-Time Floor Bounce Lighting from Projectiles, Lobs & Explosions!
  drawDynamicFloorLights(ctx, state, cam, width, height);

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
    ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(land.x, land.y, l.splash, l.splash * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Expanding detonation progress ring
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.ellipse(land.x, land.y, l.splash * l.t, l.splash * l.t * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    // Center reticle dot
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(land.x, land.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Collect all Y-sorted 2.5D renderables
  const renderList = [];

  for (const ob of state.obstacles) {
    renderList.push({
      sortY: ob.y + ob.h,
      draw: () => drawExtrudedBlock(ctx, ob, cam, width, height, state.theme, state.time),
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

  // 5. Particles & Ambient Floating Arena Motes
  for (const pt of state.particles) {
    drawParticle(ctx, pt, cam, width, height);
  }
  drawAmbientMotes(ctx, cam, width, height, state.time, isFantasy);

  // 6. Floating Damage / Heal Numbers (bold outlined style)
  for (const ft of state.floatingTexts) {
    const pos = worldToScreen(ft.x, ft.y, ft.z, cam, width, height);
    const lifeRatio = Math.max(0, ft.life / ft.maxLife);
    const popScale = lifeRatio > 0.82 ? 1 + (lifeRatio - 0.82) * 1.4 : 1;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = Math.min(1, lifeRatio * 1.35);
    ctx.font = `900 ${ft.size || 15}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(4, 8, 18, 0.92)';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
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
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * Y_SCALE, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6e. Recon-Revealed Enemy Indicators (visible through Fog & Walls!)
    for (const a of state.actors) {
      if (!a.alive || !player || a.team === player.team || a.revealedTimer <= 0) continue;
      const pos = worldToScreen(a.x, a.y, a.z + 24, cam, width, height);
      const pulse = 1 + Math.sin(state.time * 10) * 0.1;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();

  // 6f. Subtle Cinematic Screen Vignette (+ soft crimson danger pulse when player HP < 30%)
  const vig = ctx.createRadialGradient(
    width * 0.5, height * 0.5, Math.min(width, height) * 0.36,
    width * 0.5, height * 0.5, Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 5, 14, 0.44)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  if (state.modeState === 'playing' && player && player.alive && player.hp / player.maxHp < 0.32) {
    const lowPulse = 0.16 + 0.1 * Math.sin(state.time * 7);
    const lowVig = ctx.createRadialGradient(
      width * 0.5, height * 0.5, Math.min(width, height) * 0.3,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.72
    );
    lowVig.addColorStop(0, 'rgba(239, 68, 68, 0)');
    lowVig.addColorStop(1, `rgba(220, 38, 38, ${lowPulse})`);
    ctx.fillStyle = lowVig;
    ctx.fillRect(0, 0, width, height);
  }

  // 6g. Flashbang Blind Overlay if player is flashed
  if (state.modeState === 'playing' && player && player.alive && player.blindTimer > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 245, ${Math.min(0.88, player.blindTimer * 0.48)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 7. Custom Crosshair when actively playing on desktop
  if (state.modeState === 'playing' && !state.paused && !state.touch.enabled && state.mouse) {
    drawCrosshair(ctx, state.mouse.sx, state.mouse.sy, state.hitmarkerTimer, state.hitmarkerKill, player);
  }
}

function drawAmbientMotes(ctx, cam, width, height, time, isFantasy) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of AMBIENT_MOTES) {
    const wx = (m.x + Math.sin(time * m.speed + m.phase) * 24 + ARENA_WIDTH) % ARENA_WIDTH;
    const wy = (m.y + Math.cos(time * m.speed * 0.8 + m.phase) * 18 + ARENA_HEIGHT) % ARENA_HEIGHT;
    const wz = m.z + Math.sin(time * 1.4 + m.phase) * 10;
    const p = worldToScreen(wx, wy, wz, cam, width, height);
    if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) continue;
    const twinkle = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.5 + m.phase));
    ctx.fillStyle = isFantasy
      ? `rgba(251, 191, 36, ${twinkle})`
      : `rgba(125, 211, 252, ${twinkle})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawArenaFloor(ctx, state, cam, width, height) {
  const tl = worldToScreen(0, 0, 0, cam, width, height);
  const br = worldToScreen(ARENA_WIDTH, ARENA_HEIGHT, 0, cam, width, height);
  const fw = br.x - tl.x;
  const fh = br.y - tl.y;
  const isFantasy = state.theme === 'fantasy';

  // 1. 2.5D Floating Citadel / Platform Cliff Undercarriage
  const cliffH = 38;
  const cliffGrad = ctx.createLinearGradient(tl.x, br.y, tl.x, br.y + cliffH);
  if (isFantasy) {
    cliffGrad.addColorStop(0, '#271e35');
    cliffGrad.addColorStop(1, '#110c19');
  } else {
    cliffGrad.addColorStop(0, '#0f1b33');
    cliffGrad.addColorStop(1, '#050a14');
  }
  ctx.fillStyle = cliffGrad;
  ctx.fillRect(tl.x, br.y, fw, cliffH);

  // Structural ribs along platform edge
  ctx.strokeStyle = isFantasy ? 'rgba(245, 158, 11, 0.16)' : 'rgba(56, 189, 248, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 110; x < ARENA_WIDTH; x += 110) {
    const p = worldToScreen(x, ARENA_HEIGHT, 0, cam, width, height);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y + cliffH - 4);
  }
  ctx.stroke();

  // Glowing energy conduit strip beneath the deck lip
  ctx.fillStyle = isFantasy ? 'rgba(245, 158, 11, 0.32)' : 'rgba(56, 189, 248, 0.32)';
  ctx.fillRect(tl.x + 8, br.y + 8, fw - 16, 3);

  // 2. Main Deck Gradient
  const grad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
  if (isFantasy) {
    grad.addColorStop(0, '#1e2524');
    grad.addColorStop(0.5, '#272230');
    grad.addColorStop(1, '#2e1e26');
  } else {
    grad.addColorStop(0, '#0e1a30');
    grad.addColorStop(0.5, '#131f38');
    grad.addColorStop(1, '#1b152c');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(tl.x, tl.y, fw, fh);

  // 2b. World-Anchored Procedural Brushed Metal / Dressed Stone Surface Texture!
  const floorPat = getFloorPattern(ctx, isFantasy);
  if (floorPat) {
    ctx.save();
    ctx.translate(tl.x, tl.y);
    ctx.fillStyle = floorPat;
    ctx.fillRect(0, 0, fw, fh);
    ctx.restore();
  }

  // Soft team-territory atmospheric floor wash (blue left, red right)
  const blueWash = ctx.createRadialGradient(
    tl.x + fw * 0.12, tl.y + fh * 0.5, 20,
    tl.x + fw * 0.12, tl.y + fh * 0.5, fw * 0.34
  );
  blueWash.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
  blueWash.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = blueWash;
  ctx.fillRect(tl.x, tl.y, fw, fh);

  const redWash = ctx.createRadialGradient(
    tl.x + fw * 0.88, tl.y + fh * 0.5, 20,
    tl.x + fw * 0.88, tl.y + fh * 0.5, fw * 0.34
  );
  redWash.addColorStop(0, 'rgba(239, 68, 68, 0.12)');
  redWash.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = redWash;
  ctx.fillRect(tl.x, tl.y, fw, fh);

  // 3. Perspective Tactical Grid / Courtyard Flagstones with subtle alternating panel tones
  const step = 110;
  const startCol = Math.max(0, Math.floor((cam.x - width / 2 - step) / step));
  const endCol = Math.min(Math.ceil(ARENA_WIDTH / step) - 1, Math.ceil((cam.x + width / 2 + step) / step));
  const startRow = Math.max(0, Math.floor((cam.y - height / (2 * Y_SCALE) - step) / step));
  const endRow = Math.min(Math.ceil(ARENA_HEIGHT / step) - 1, Math.ceil((cam.y + height / (2 * Y_SCALE) + step) / step));

  // Subtle checkerboard micro-tonal deck plates for tactile stylized realism
  ctx.fillStyle = isFantasy ? 'rgba(255, 224, 150, 0.025)' : 'rgba(148, 163, 184, 0.028)';
  for (let c = startCol; c <= endCol; c++) {
    for (let r = startRow; r <= endRow; r++) {
      if ((c + r) % 2 !== 0) continue;
      const p1 = worldToScreen(c * step, r * step, 0, cam, width, height);
      const p2 = worldToScreen((c + 1) * step, (r + 1) * step, 0, cam, width, height);
      ctx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    }
  }

  // Soft overhead arena stadium light pools
  const centerPool = worldToScreen(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 0, cam, width, height);
  const poolGrad = ctx.createRadialGradient(centerPool.x, centerPool.y, 40, centerPool.x, centerPool.y, 460);
  poolGrad.addColorStop(0, isFantasy ? 'rgba(251, 191, 36, 0.075)' : 'rgba(186, 230, 253, 0.065)');
  poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = poolGrad;
  ctx.fillRect(tl.x, tl.y, fw, fh);

  ctx.strokeStyle = isFantasy ? 'rgba(245, 198, 108, 0.095)' : 'rgba(148, 163, 184, 0.085)';
  ctx.lineWidth = isFantasy ? 1.5 : 1;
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

  // Subtle tile-intersection accent nodes (crosshairs in Sci-Fi, gold studs in Fantasy)
  ctx.fillStyle = isFantasy ? 'rgba(251, 191, 36, 0.16)' : 'rgba(56, 189, 248, 0.18)';
  for (let x = step; x < ARENA_WIDTH; x += step * 2) {
    for (let y = step; y < ARENA_HEIGHT; y += step * 2) {
      const p = worldToScreen(x, y, 0, cam, width, height);
      if (p.x < -10 || p.x > width + 10 || p.y < -10 || p.y > height + 10) continue;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
  }

  // Centerline & Tactical Lane Markings leading to the Core
  const midTop = worldToScreen(ARENA_WIDTH / 2, 0, 0, cam, width, height);
  const midBot = worldToScreen(ARENA_WIDTH / 2, ARENA_HEIGHT, 0, cam, width, height);
  ctx.save();
  ctx.setLineDash([12, 12]);
  ctx.strokeStyle = isFantasy ? 'rgba(251, 191, 36, 0.14)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(midTop.x, midTop.y);
  ctx.lineTo(midBot.x, midBot.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Lane directional chevrons on left & right approaches
  for (const dir of [-1, 1]) {
    const col = dir < 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(239, 68, 68, 0.14)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      const wx = ARENA_WIDTH / 2 + dir * (360 + k * 70);
      const p = worldToScreen(wx, ARENA_HEIGHT / 2, 0, cam, width, height);
      ctx.beginPath();
      ctx.moveTo(p.x + dir * 14, p.y - 24);
      ctx.lineTo(p.x - dir * 10, p.y);
      ctx.lineTo(p.x + dir * 14, p.y + 24);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 4. Team Spawn Pads (Layered Concentric Pads)
  drawSpawnPad(ctx, 185, ARENA_HEIGHT / 2, 'blue', isFantasy, cam, width, height, state.time);
  drawSpawnPad(ctx, ARENA_WIDTH - 185, ARENA_HEIGHT / 2, 'red', isFantasy, cam, width, height, state.time);

  // 5. Central Aether Core / Arcane Rune Sanctuary Capture Point
  drawCapturePoint(ctx, state, cam, width, height, isFantasy);

  // 6. Arena Perimeter Border with corner brackets
  ctx.strokeStyle = isFantasy ? 'rgba(245, 158, 11, 0.55)' : 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(tl.x, tl.y, fw, fh);

  // Inner subtle rim line
  ctx.strokeStyle = isFantasy ? 'rgba(253, 224, 71, 0.15)' : 'rgba(224, 242, 254, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(tl.x + 6, tl.y + 6, fw - 12, fh - 12);
}

function drawDecals(ctx, decals, cam, width, height) {
  ctx.save();
  for (const dc of decals) {
    const p = worldToScreen(dc.x, dc.y, 0, cam, width, height);
    if (p.x < -dc.radius * 2 || p.x > width + dc.radius * 2 || p.y < -dc.radius * 2 || p.y > height + dc.radius * 2) continue;
    const alpha = Math.min(1, dc.life / Math.min(2.5, dc.maxLife * 0.45));
    const rx = dc.radius;
    const ry = dc.radius * Y_SCALE;

    if (dc.kind === 'scorch') {
      // Stylized cartoon blast scorch crater with radial char & ember ring
      const grad = ctx.createRadialGradient(p.x, p.y, rx * 0.1, p.x, p.y, rx);
      grad.addColorStop(0, `rgba(4, 7, 14, ${0.72 * alpha})`);
      grad.addColorStop(0.55, `rgba(15, 20, 32, ${0.46 * alpha})`);
      grad.addColorStop(1, 'rgba(15, 20, 32, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glowing ember cracks when fresh
      if (dc.life > dc.maxLife * 0.65) {
        const emberA = ((dc.life - dc.maxLife * 0.65) / (dc.maxLife * 0.35)) * 0.6;
        ctx.strokeStyle = dc.color || '#f97316';
        ctx.globalAlpha = emberA;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else if (dc.kind === 'frost') {
      // Translucent icy frost patch
      const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, rx);
      grad.addColorStop(0, `rgba(165, 243, 252, ${0.32 * alpha})`);
      grad.addColorStop(0.65, `rgba(56, 189, 248, ${0.18 * alpha})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Subtle scuff / landing dust mark
      ctx.fillStyle = `rgba(148, 163, 184, ${0.22 * alpha})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDynamicFloorLights(ctx, state, cam, width, height) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Projectiles cast soft colored light pools onto the floor below them
  for (const p of state.projectiles) {
    const g = worldToScreen(p.x, p.y, 0, cam, width, height);
    if (g.x < -80 || g.x > width + 80 || g.y < -80 || g.y > height + 80) continue;
    const rad = p.size * 7.5;
    const lg = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, rad);
    lg.addColorStop(0, p.color);
    lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, rad, rad * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Explosion rings & beams cast bright dramatic floor illumination
  for (const ef of state.effects) {
    if (ef.kind !== 'ring' && ef.kind !== 'flash') continue;
    const g = worldToScreen(ef.x, ef.y, 0, cam, width, height);
    if (g.x < -160 || g.x > width + 160 || g.y < -160 || g.y > height + 160) continue;
    const alpha = Math.max(0, ef.life / ef.maxLife);
    const rad = Math.max(45, (ef.radius || 32) * 1.35);
    const lg = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, rad);
    lg.addColorStop(0, ef.color || '#fde047');
    lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = alpha * 0.28;
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, rad, rad * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpawnPad(ctx, wx, wy, team, isFantasy, cam, width, height, time) {
  const pad = worldToScreen(wx, wy, 0, cam, width, height);
  const isBlue = team === 'blue';
  const mainCol = isBlue ? '#38bdf8' : '#ef4444';
  const fillRgba = isBlue ? 'rgba(56, 189, 248, 0.13)' : 'rgba(239, 68, 68, 0.13)';

  ctx.save();
  // Outer ellipse
  ctx.fillStyle = fillRgba;
  ctx.strokeStyle = isFantasy ? 'rgba(245, 158, 11, 0.65)' : (isBlue ? 'rgba(56, 189, 248, 0.5)' : 'rgba(239, 68, 68, 0.5)');
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(pad.x, pad.y, 116, 222 * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner dashed ring
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = mainCol;
  ctx.globalAlpha = 0.35 + 0.12 * Math.sin(time * 3);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(pad.x, pad.y, 88, 178 * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawCapturePoint(ctx, state, cam, width, height, isFantasy) {
  const cp = worldToScreen(CAPTURE_POINT.x, CAPTURE_POINT.y, 0, cam, width, height);
  const rx = CAPTURE_POINT.radius;
  const ry = CAPTURE_POINT.radius * Y_SCALE;

  let ringColor = isFantasy ? '#fbbf24' : '#94a3b8';
  let fillCol = isFantasy ? 'rgba(245, 158, 11, 0.11)' : 'rgba(148, 163, 184, 0.08)';
  let glowRgb = isFantasy ? '251, 191, 36' : '148, 163, 184';
  if (state.pointOwner === 'blue') {
    ringColor = '#38bdf8';
    fillCol = 'rgba(56, 189, 248, 0.15)';
    glowRgb = '56, 189, 248';
  } else if (state.pointOwner === 'red') {
    ringColor = '#ef4444';
    fillCol = 'rgba(239, 68, 68, 0.15)';
    glowRgb = '239, 68, 68';
  }
  if (state.pointContested) {
    ringColor = '#f59e0b';
    fillCol = 'rgba(245, 158, 11, 0.18)';
    glowRgb = '245, 158, 11';
  }

  ctx.save();
  // Soft radial floor bloom
  const bloom = ctx.createRadialGradient(cp.x, cp.y, 10, cp.x, cp.y, rx * 1.25);
  bloom.addColorStop(0, `rgba(${glowRgb}, 0.24)`);
  bloom.addColorStop(0.65, `rgba(${glowRgb}, 0.08)`);
  bloom.addColorStop(1, `rgba(${glowRgb}, 0)`);
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, rx * 1.25, ry * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main sanctuary disk
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Live Capture Progress Arc directly on the arena floor!
  const progPct = Math.min(1, Math.abs(state.captureProgress || 0) / 100);
  if (progPct > 0.01) {
    const progCol = state.captureProgress > 0 ? '#38bdf8' : '#ef4444';
    ctx.strokeStyle = progCol;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cp.x, cp.y, rx - 7, ry - 7 * Y_SCALE, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progPct);
    ctx.stroke();
  }

  // Rotating inner tech segments (Sci-Fi) or Arcane Rune Hexagram (Fantasy)
  const rot = state.time * 0.38;
  ctx.strokeStyle = ringColor;
  if (isFantasy) {
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 2;
    for (let tri = 0; tri < 2; tri++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = rot + tri * Math.PI + (i * Math.PI * 2) / 3;
        const px = cp.x + Math.cos(a) * rx * 0.78;
        const py = cp.y + Math.sin(a) * ry * 0.78;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else {
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 2.4;
    for (let seg = 0; seg < 4; seg++) {
      const start = rot + seg * (Math.PI / 2) + 0.18;
      const end = start + Math.PI / 2 - 0.36;
      ctx.beginPath();
      ctx.ellipse(cp.x, cp.y, rx * 0.78, ry * 0.78, 0, start, end);
      ctx.stroke();
    }
  }

  // Pulsing inner core ring + center Aether crystal emblem
  const pulse = 0.48 + 0.1 * Math.sin(state.time * 3.5);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.7;
  ctx.fillStyle = ringColor;
  ctx.beginPath();
  ctx.moveTo(cp.x, cp.y - 12);
  ctx.lineTo(cp.x + 11, cp.y);
  ctx.lineTo(cp.x, cp.y + 12);
  ctx.lineTo(cp.x - 11, cp.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExtrudedBlock(ctx, ob, cam, width, height, theme = 'scifi', time = 0) {
  const tl = worldToScreen(ob.x, ob.y, 0, cam, width, height);
  const br = worldToScreen(ob.x + ob.w, ob.y + ob.h, 0, cam, width, height);
  const bw = br.x - tl.x;
  const bh = br.y - tl.y;
  const h = ob.height;
  const isFantasy = theme === 'fantasy';

  // 1. Soft Ambient Occlusion + Directional Ground Cast Shadow
  ctx.fillStyle = 'rgba(2, 5, 14, 0.38)';
  ctx.beginPath();
  ctx.moveTo(tl.x - 4, br.y + 2);
  ctx.lineTo(br.x + 4, br.y + 2);
  ctx.lineTo(br.x + h * 0.48 + 4, br.y + h * 0.3 + 4);
  ctx.lineTo(tl.x + h * 0.42, br.y + h * 0.3 + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(2, 6, 16, 0.45)';
  ctx.beginPath();
  ctx.moveTo(tl.x, br.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(br.x + h * 0.4, br.y + h * 0.24);
  ctx.lineTo(tl.x + h * 0.4, br.y + h * 0.24);
  ctx.closePath();
  ctx.fill();

  // 2. Front Vertical Wall Facade (with vertical lighting gradient)
  const frontTopY = br.y - h;
  const wallGrad = ctx.createLinearGradient(tl.x, frontTopY, tl.x, br.y);
  if (ob.isIce) {
    wallGrad.addColorStop(0, '#22d3ee');
    wallGrad.addColorStop(1, '#0e7490');
  } else if (isFantasy) {
    wallGrad.addColorStop(0, '#493f56');
    wallGrad.addColorStop(1, '#262030');
  } else {
    wallGrad.addColorStop(0, shadeColor(ob.color, 0.92));
    wallGrad.addColorStop(1, shadeColor(ob.color, 0.45));
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(tl.x, frontTopY, bw, h);

  // Architectural wall detail (recessed panels, ribs, or stone masonry)
  if (ob.isIce) {
    ctx.fillStyle = 'rgba(207, 250, 254, 0.22)';
    ctx.beginPath();
    ctx.moveTo(tl.x + bw * 0.15, frontTopY);
    ctx.lineTo(tl.x + bw * 0.45, frontTopY);
    ctx.lineTo(tl.x + bw * 0.25, br.y);
    ctx.lineTo(tl.x + bw * 0.05, br.y);
    ctx.closePath();
    ctx.fill();
  } else if (isFantasy) {
    // Stone courses on front facade
    ctx.strokeStyle = 'rgba(15, 10, 24, 0.38)';
    ctx.lineWidth = 1.2;
    const rows = Math.max(2, Math.floor(h / 20));
    for (let r = 1; r < rows; r++) {
      const ry = frontTopY + (h * r) / rows;
      ctx.beginPath();
      ctx.moveTo(tl.x, ry);
      ctx.lineTo(br.x, ry);
      ctx.stroke();
    }
    // Golden rune pillar accent on tall walls
    if (h >= 60 && bw >= 60) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.fillRect(tl.x + bw / 2 - 2, frontTopY + 12, 4, h - 22);
    }
  } else {
    // Sci-fi recessed armored wall ribs
    ctx.fillStyle = 'rgba(2, 6, 18, 0.28)';
    ctx.fillRect(tl.x + 6, frontTopY + 10, bw - 12, h - 16);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    const ribStep = 36;
    ctx.beginPath();
    for (let rx = tl.x + ribStep; rx < br.x - 8; rx += ribStep) {
      ctx.moveTo(rx, frontTopY + 6);
      ctx.lineTo(rx, br.y - 4);
    }
    ctx.stroke();

    // Subtle vertical energy slit on tall monoliths
    if (h >= 65 && bw >= 64) {
      const pulse = 0.5 + 0.3 * Math.sin(time * 2.5 + ob.x);
      ctx.fillStyle = ob.trim || '#38bdf8';
      ctx.globalAlpha = pulse;
      ctx.fillRect(tl.x + bw / 2 - 2, frontTopY + 14, 4, h - 24);
      ctx.globalAlpha = 1;
    }

    // Subtle warning chevron strip on low cover bunkers (height <= 42) so airborne cover is readable
    if (h <= 42 && bw >= 44) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(tl.x + 4, br.y - 9, bw - 8, 5);
      ctx.clip();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.42)';
      for (let sx = tl.x - 8; sx < br.x + 8; sx += 12) {
        ctx.beginPath();
        ctx.moveTo(sx, br.y - 4);
        ctx.lineTo(sx + 6, br.y - 9);
        ctx.lineTo(sx + 10, br.y - 9);
        ctx.lineTo(sx + 4, br.y - 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Grounded Ambient Occlusion strip along wall base
  const aoGrad = ctx.createLinearGradient(tl.x, br.y - 10, tl.x, br.y);
  aoGrad.addColorStop(0, 'rgba(2, 5, 12, 0)');
  aoGrad.addColorStop(1, 'rgba(2, 5, 12, 0.52)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(tl.x, br.y - 10, bw, 10);

  // Dark outline around front wall
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(tl.x, frontTopY, bw, h);

  // 3. Elevated Roof Face (directional top-left light)
  const roofY = tl.y - h;
  const roofGrad = ctx.createLinearGradient(tl.x, roofY, br.x, roofY + bh);
  if (ob.isIce) {
    roofGrad.addColorStop(0, '#a5f3fc');
    roofGrad.addColorStop(1, '#22d3ee');
  } else if (isFantasy) {
    const base = ob.height <= 42 ? '#5e5663' : '#50475c';
    roofGrad.addColorStop(0, shadeColor(base, 1.2));
    roofGrad.addColorStop(1, shadeColor(base, 0.8));
  } else {
    roofGrad.addColorStop(0, shadeColor(ob.color, 1.42));
    roofGrad.addColorStop(1, shadeColor(ob.color, 0.95));
  }
  ctx.fillStyle = roofGrad;
  ctx.fillRect(tl.x, roofY, bw, bh);

  // Inner beveled roof panel
  if (bw > 24 && bh > 20) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(tl.x + 6, roofY + 5, bw - 12, bh - 10);
    ctx.strokeStyle = isFantasy ? 'rgba(251, 191, 36, 0.16)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tl.x + 6, roofY + 5, bw - 12, bh - 10);
  }

  // Top-left bright specular bevel edge
  ctx.strokeStyle = ob.isIce ? 'rgba(255,255,255,0.75)' : 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tl.x + 1, roofY + bh - 1);
  ctx.lineTo(tl.x + 1, roofY + 1);
  ctx.lineTo(br.x - 1, roofY + 1);
  ctx.stroke();

  // 4. Glowing Neon Trim (Sci-Fi) or Enchanted Gold Trim (Fantasy) along front lip
  const trimCol = ob.isIce ? '#cffafe' : (isFantasy ? '#f59e0b' : (ob.trim || '#38bdf8'));
  ctx.fillStyle = trimCol;
  ctx.fillRect(tl.x, frontTopY - 1.5, bw, 4);

  // Soft emissive light spill under the trim & onto the floor directly in front of the wall!
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = trimCol;
  ctx.fillRect(tl.x, frontTopY + 2.5, bw, 7);
  ctx.globalCompositeOperation = 'lighter';
  const spillGrad = ctx.createLinearGradient(tl.x, br.y, tl.x, br.y + 18);
  spillGrad.addColorStop(0, trimCol);
  spillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = spillGrad;
  ctx.fillRect(tl.x - 4, br.y, bw + 8, 18);
  ctx.restore();

  // Crisp roof outline + corner metallic rivets on solid blocks
  if (!ob.isIce && !isFantasy && bw > 30 && bh > 24) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.fillRect(tl.x + 8, roofY + 7, 2.5, 2.5);
    ctx.fillRect(br.x - 10.5, roofY + 7, 2.5, 2.5);
    ctx.fillRect(tl.x + 8, roofY + bh - 9.5, 2.5, 2.5);
    ctx.fillRect(br.x - 10.5, roofY + bh - 9.5, 2.5, 2.5);
  }
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(tl.x, roofY, bw, bh);
}

function drawHealthPack(ctx, hp, cam, width, height, time, theme = 'scifi') {
  const bob = Math.sin(time * 4 + hp.x) * 4.5;
  const base = worldToScreen(hp.x, hp.y, 0, cam, width, height);
  const isFantasy = theme === 'fantasy';
  const ready = hp.cooldown <= 0;

  // Soft floor glow when ready
  if (ready) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(base.x, base.y, 2, base.x, base.y, 30);
    glow.addColorStop(0, isFantasy ? 'rgba(251, 191, 36, 0.28)' : 'rgba(16, 185, 129, 0.32)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 30, 30 * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pad
  ctx.fillStyle = isFantasy ? 'rgba(245, 158, 11, 0.14)' : 'rgba(16, 185, 129, 0.16)';
  ctx.strokeStyle = !ready ? 'rgba(148,163,184,0.3)' : (isFantasy ? '#fbbf24' : '#10b981');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 21, 21 * Y_SCALE, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!ready) return;

  // Ground shadow under floating pack
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 1, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const top = worldToScreen(hp.x, hp.y, 16 + bob, cam, width, height);
  if (isFantasy) {
    // Glowing Emerald Mana/Healing Potion Flask with specular highlight
    const flaskGrad = ctx.createRadialGradient(top.x - 3, top.y - 1, 1, top.x, top.y + 2, 10);
    flaskGrad.addColorStop(0, '#6ee7b7');
    flaskGrad.addColorStop(0.6, '#10b981');
    flaskGrad.addColorStop(1, '#065f46');
    ctx.fillStyle = flaskGrad;
    ctx.beginPath();
    ctx.arc(top.x, top.y + 2, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Cork & neck
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(top.x - 3.5, top.y - 12, 7, 5.5);
    ctx.strokeRect(top.x - 3.5, top.y - 12, 7, 5.5);

    ctx.fillStyle = '#d1fae5';
    ctx.beginPath();
    ctx.arc(top.x - 3.2, top.y - 0.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 2.5D beveled sci-fi medkit
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(top.x - 11.5, top.y - 9.5, 23, 19, 4);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(top.x - 11.5, top.y - 9.5, 23, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(top.x - 11.5, top.y - 9.5, 23, 19, 4);
    ctx.stroke();

    // Emerald cross
    ctx.fillStyle = '#10b981';
    ctx.fillRect(top.x - 3, top.y - 6.5, 6, 13);
    ctx.fillRect(top.x - 6.5, top.y - 3, 13, 6);
  }
}

function drawZone(ctx, z, cam, width, height, time) {
  if (z.kind === 'smoke') return; // Drawn in 2.5D smoke pass above actors
  const pos = worldToScreen(z.x, z.y, 0, cam, width, height);
  const pulse = 1 + 0.035 * Math.sin(time * 7);
  const rx = z.radius * pulse;
  const ry = rx * Y_SCALE;

  ctx.save();
  const fade = Math.min(1, (z.life / z.maxLife) * 1.6);
  const grad = ctx.createRadialGradient(pos.x, pos.y, rx * 0.1, pos.x, pos.y, rx);
  grad.addColorStop(0, z.color);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.34 * fade;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated dashed inner ring
  ctx.globalAlpha = 0.55 * fade;
  ctx.strokeStyle = z.color;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, rx * 0.72, ry * 0.72, 0, time * 1.2, time * 1.2 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer crisp perimeter
  ctx.globalAlpha = 0.85 * fade;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawDeployable(ctx, d, cam, width, height, time) {
  const base = worldToScreen(d.x, d.y, 0, cam, width, height);
  const teamCol = d.team === 'blue' ? '#38bdf8' : '#ef4444';

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 3, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (d.kind === 'turret') {
    // Tripod legs
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x - 14, base.y + 2); ctx.lineTo(base.x - 4, base.y - 12);
    ctx.moveTo(base.x + 14, base.y + 2); ctx.lineTo(base.x + 4, base.y - 12);
    ctx.stroke();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Base chassis
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(base.x - 12, base.y - 17, 24, 15, 4);
    ctx.fill();
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Turret dome
    const domeGrad = ctx.createRadialGradient(base.x - 4, base.y - 24, 2, base.x, base.y - 20, 13);
    domeGrad.addColorStop(0, '#fdba74');
    domeGrad.addColorStop(0.55, '#f97316');
    domeGrad.addColorStop(1, '#9a3412');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 20, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = teamCol;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Dual-tone gun barrel
    const bx = base.x + Math.cos(d.angle) * 21;
    const by = base.y - 20 + Math.sin(d.angle) * 15;

    // Subtle targeting laser sight
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lx = base.x + Math.cos(d.angle) * 145;
    const ly = base.y - 20 + Math.sin(d.angle) * 145 * Y_SCALE;
    const lGrad = ctx.createLinearGradient(bx, by, lx, ly);
    lGrad.addColorStop(0, d.team === 'blue' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.45)');
    lGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.strokeStyle = lGrad;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - 20);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Blinking top status beacon
    ctx.fillStyle = Math.sin(time * 9) > 0 ? '#fef08a' : '#f97316';
    ctx.beginPath();
    ctx.arc(base.x, base.y - 31, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Styled Mini HP bar
    const pct = Math.max(0, d.hp / d.maxHp);
    ctx.fillStyle = 'rgba(6, 10, 20, 0.9)';
    ctx.beginPath();
    ctx.roundRect(base.x - 19, base.y - 42, 38, 6, 2);
    ctx.fill();
    ctx.fillStyle = teamCol;
    ctx.beginPath();
    ctx.roundRect(base.x - 18, base.y - 41, 36 * pct, 4, 1.5);
    ctx.fill();
  } else if (d.kind === 'mine') {
    const pulse = 0.55 + 0.45 * Math.sin(time * 10);
    // Faint warning trigger ring
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.22 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 26, 26 * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(base.x, base.y - 4, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 4, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHero25D(ctx, actor, cam, width, height, time) {
  const hero = actor.hero;
  const ground = worldToScreen(actor.x, actor.y, 0, cam, width, height);
  const bodyPos = worldToScreen(actor.x, actor.y, actor.z, cam, width, height);
  const r = actor.radius;
  const teamCol = actor.team === 'blue' ? '#38bdf8' : '#ef4444';

  // 1. Multi-layered Soft Feathered Ground Shadow (shrinks & softens with altitude Z)
  const zScale = Math.max(0.45, 1 - actor.z / 260);
  const shAlpha = Math.max(0.22, 0.56 - actor.z / 420);
  ctx.fillStyle = `rgba(2, 6, 18, ${shAlpha * 0.55})`;
  ctx.beginPath();
  ctx.ellipse(ground.x + 2, ground.y + 5, r * 1.38 * zScale, r * 0.84 * zScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(2, 6, 18, ${shAlpha})`;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 3.5, r * 1.08 * zScale, r * 0.64 * zScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1b. Dynamic Muzzle-Flash Floor Light Bounce!
  if (actor.muzzleFlashTimer > 0 && actor.hero.primary.type !== 'melee') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fx = ground.x + Math.cos(actor.angle) * (r * 1.1);
    const fy = ground.y + Math.sin(actor.angle) * (r * 0.8);
    const fAlpha = (actor.muzzleFlashTimer / 0.085) * 0.34;
    const fGrad = ctx.createRadialGradient(fx, fy, 2, fx, fy, r * 2.4);
    fGrad.addColorStop(0, actor.hero.primary.projColor || '#fde047');
    fGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = fAlpha;
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.ellipse(fx, fy, r * 2.4, r * 2.4 * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1b. Hero-specific In-World Mastery Cues (Lyra Beat Ring, Aegis Vengeance, Spectre Focus Sight)
  if (actor.hero.id === 'lyra') {
    const bp = actor.beatPhase || 0;
    const onBeat = bp >= 0.78 || bp <= 0.16;
    const beatR = r * (1.2 + bp * 1.15);
    ctx.save();
    ctx.strokeStyle = onBeat ? '#fde047' : 'rgba(52, 211, 153, 0.38)';
    ctx.lineWidth = onBeat ? 3.2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y + 2, beatR, beatR * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (actor.hero.id === 'aegis' && actor.masteryValue >= 60) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y + 2, r * 1.55, r * 1.55 * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (actor.hero.id === 'spectre' && actor.isPlayer && actor.masteryValue > 15) {
    const fPct = actor.masteryValue / 100;
    const lx = bodyPos.x + Math.cos(actor.angle) * (120 + fPct * 260);
    const ly = bodyPos.y - 16 + Math.sin(actor.angle) * (120 + fPct * 260) * Y_SCALE;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = fPct >= 0.95 ? 'rgba(253, 224, 71, 0.65)' : `rgba(244, 63, 94, ${0.15 + fPct * 0.32})`;
    ctx.lineWidth = fPct >= 0.95 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(bodyPos.x, bodyPos.y - 16);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Crisp Ground Team Indicator Ring (+ subtle facing arrow for Player)
  ctx.save();
  ctx.strokeStyle = actor.isPlayer ? '#f8fafc' : teamCol;
  ctx.lineWidth = actor.isPlayer ? 2.8 : 2;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 2, r * 1.28, r * 0.86, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (actor.isPlayer) {
    // Soft cyan/white player halo ring
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Directional aim chevron on ground ring
    const tipX = ground.x + Math.cos(actor.angle) * (r * 1.65);
    const tipY = ground.y + 2 + Math.sin(actor.angle) * (r * 1.12);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Draw 2.5D Hero Silhouette
  const bob = actor.z > 4 ? 0 : Math.sin(time * 9 + actor.x * 0.05) * (actor.isMoving ? 2.5 : 0.8);
  drawHeroModel(ctx, bodyPos.x, bodyPos.y - bob, hero, actor.angle, r, actor, time);

  // 4. Directional Hardlight Barrier (Aegis) with additive glow
  if (actor.barrierHp > 0 && actor.barrierTimer > 0) {
    ctx.save();
    ctx.translate(bodyPos.x, bodyPos.y - 16);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r + 24, actor.angle - 0.86, actor.angle + 0.86);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Deflect Stance Aura (Kinetic)
  if (actor.deflectTimer > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 16, r + 15, time * 13, time * 13 + Math.PI * 1.35);
    ctx.stroke();
    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bodyPos.x, bodyPos.y - 16, r + 11, -time * 10, -time * 10 + Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Cryo Stasis Faceted Ice Crystal (Frostbyte)
  if (actor.stasisTimer > 0) {
    const cx = bodyPos.x;
    const cy = bodyPos.y - 18;
    const cr = r + 12;
    ctx.save();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.52)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = cx + Math.cos(a) * cr;
      const py = cy + Math.sin(a) * cr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 7. Styled Overhead Health Bar (Segmented 100-HP ticks + Outlined Nameplate)
  const barW = 52;
  const barH = 7;
  const barX = bodyPos.x - barW / 2;
  const barY = bodyPos.y - 56 - (hero.visual === 'mech' ? 9 : 0);

  ctx.save();
  ctx.font = '800 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.9)';
  const label = actor.isPlayer ? `★ ${hero.name}` : hero.name;
  ctx.strokeText(label, bodyPos.x, barY - 4.5);
  ctx.fillStyle = actor.isPlayer ? '#fde047' : (actor.team === 'blue' ? '#bae6fd' : '#fecaca');
  ctx.fillText(label, bodyPos.x, barY - 4.5);

  // Dark rounded frame
  ctx.fillStyle = 'rgba(5, 9, 18, 0.9)';
  ctx.beginPath();
  ctx.roundRect(barX - 1.5, barY - 1.5, barW + 3, barH + 3, 3);
  ctx.fill();

  // HP Fill
  const hpPct = Math.max(0, actor.hp / actor.maxHp);
  const fillW = barW * hpPct;
  if (fillW > 0) {
    ctx.fillStyle = actor.team === 'blue' ? '#10b981' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(barX, barY, fillW, barH, 2);
    ctx.fill();

    // Top glossy strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(barX, barY, fillW, 2.2);
  }

  // 100-HP segment tick marks for instant tank vs squishy readability
  if (actor.maxHp > 150) {
    ctx.strokeStyle = 'rgba(5, 9, 18, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let hpMark = 100; hpMark < actor.maxHp; hpMark += 100) {
      const tx = barX + (hpMark / actor.maxHp) * barW;
      ctx.moveTo(tx, barY);
      ctx.lineTo(tx, barY + barH);
    }
    ctx.stroke();
  }

  // Shield bar above HP
  if (actor.shield > 0) {
    const shPct = Math.min(1, actor.shield / actor.maxHp);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(barX, barY - 3.5, barW * shPct, 2.5, 1);
    ctx.fill();
  }

  // Viper Venom Bite stack pips (1-4 glowing emerald/lime pips under HP bar!)
  if (actor.venomStacks > 0) {
    const pipW = 8.5;
    const gap = 3;
    const totalW = 4 * pipW + 3 * gap;
    const startX = bodyPos.x - totalW / 2;
    const py = barY + barH + 3;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < actor.venomStacks ? '#a3e635' : 'rgba(15, 23, 42, 0.75)';
      ctx.strokeStyle = '#070b14';
      ctx.lineWidth = 1;
      ctx.fillRect(startX + i * (pipW + gap), py, pipW, 3.5);
      ctx.strokeRect(startX + i * (pipW + gap), py, pipW, 3.5);
    }
  }

  // Frostbyte Chill meter under HP bar (fills toward 100% Deep Freeze!)
  if (actor.chillPct > 4) {
    const py = barY + barH + (actor.venomStacks > 0 ? 8 : 3);
    ctx.fillStyle = 'rgba(8, 47, 73, 0.85)';
    ctx.fillRect(barX, py, barW, 3);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(barX, py, barW * Math.min(1, actor.chillPct / 100), 3);
  }

  // Forge Turret Crossfire Mark indicator
  if (actor.turretMarkTimer > 0) {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(barX + barW + 6, barY + barH / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHeroModel(ctx, cx, cy, hero, angle, r, actor, time) {
  drawHeroCharacterArt(ctx, cx, cy, hero, angle, r, actor, time);
}

function drawAimTelegraph(ctx, player, state, cam, width, height) {
  const w = player.hero.primary;
  const origin = worldToScreen(player.x, player.y, 0, cam, width, height);
  const ang = player.angle;

  ctx.save();
  ctx.globalAlpha = state.touch.aimActive ? 0.34 : 0.17;
  ctx.fillStyle = w.projColor || '#38bdf8';
  ctx.strokeStyle = w.projColor || '#38bdf8';
  ctx.lineWidth = 2;

  if (w.type === 'melee' || w.type === 'cone' || w.type === 'wave') {
    const arc = w.arc || 0.5;
    const steps = 18;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    for (let i = 0; i <= steps; i++) {
      const a = ang - arc + (arc * 2 * i) / steps;
      const p = worldToScreen(player.x + Math.cos(a) * w.range, player.y + Math.sin(a) * w.range, 0, cam, width, height);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha *= 1.85;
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
    const end = worldToScreen(player.x + Math.cos(ang) * w.range, player.y + Math.sin(ang) * w.range, 0, cam, width, height);
    const laneGrad = ctx.createLinearGradient(origin.x, origin.y, end.x, end.y);
    laneGrad.addColorStop(0, w.projColor || '#38bdf8');
    laneGrad.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    ctx.strokeStyle = laneGrad;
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
  const zScale = Math.max(0.4, 1 - l.z / 240);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, 12 * zScale, 7.5 * zScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Additive outer glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 20);
  glow.addColorStop(0, l.color);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glowing bomb sphere
  ctx.fillStyle = l.color;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(pos.x - 2.5, pos.y - 2.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawSmokeCloud(ctx, z, cam, width, height, time) {
  const base = worldToScreen(z.x, z.y, 18, cam, width, height);
  const fade = Math.min(1, z.life / 1.2);
  ctx.save();
  ctx.globalAlpha = 0.9 * fade;
  const puffs = [
    { ox: 0, oy: 4, r: z.radius * 0.9, c1: '#475569', c2: '#1e293b' },
    { ox: -z.radius * 0.4, oy: -8 + Math.cos(time * 2) * 3, r: z.radius * 0.6, c1: '#64748b', c2: '#334155' },
    { ox: z.radius * 0.38, oy: -5 + Math.sin(time * 2.2) * 3, r: z.radius * 0.58, c1: '#64748b', c2: '#334155' },
    { ox: 0, oy: -22 + Math.sin(time * 2.6) * 4, r: z.radius * 0.64, c1: '#94a3b8', c2: '#475569' },
  ];
  for (const pf of puffs) {
    const px = base.x + pf.ox;
    const py = base.y + pf.oy;
    const pGrad = ctx.createRadialGradient(px - pf.r * 0.25, py - pf.r * 0.25, pf.r * 0.1, px, py, pf.r);
    pGrad.addColorStop(0, pf.c1);
    pGrad.addColorStop(1, pf.c2);
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(px, py, pf.r, pf.r * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFogOfWar(ctx, player, state, cam, width, height) {
  const poly = buildVisionPolygon(player, state);
  if (poly.length < 3) return;

  ctx.save();
  // Even-odd fill: dark atmospheric fog everywhere EXCEPT inside the raycasted Vision Cone
  ctx.beginPath();
  ctx.rect(-40, -40, width + 80, height + 80);
  for (let i = 0; i < poly.length; i++) {
    const sp = worldToScreen(poly[i].x, poly[i].y, 0, cam, width, height);
    if (i === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.closePath();
  ctx.fillStyle = state.theme === 'fantasy' ? 'rgba(9, 5, 16, 0.72)' : 'rgba(3, 7, 16, 0.72)';
  ctx.fill('evenodd');

  // Soft glowing tactical vision-cone perimeter edge
  ctx.beginPath();
  for (let i = 0; i < poly.length; i++) {
    const sp = worldToScreen(poly[i].x, poly[i].y, 0, cam, width, height);
    if (i === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.closePath();
  ctx.strokeStyle = state.theme === 'fantasy' ? 'rgba(251, 191, 36, 0.24)' : 'rgba(56, 189, 248, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawEffect(ctx, ef, cam, width, height) {
  const prog = 1 - ef.life / ef.maxLife;
  const alpha = Math.max(0, ef.life / ef.maxLife);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;

  if (ef.kind === 'recon') {
    const p = worldToScreen(ef.x, ef.y, ef.z, cam, width, height);
    const r = ef.radius * prog;
    ctx.strokeStyle = ef.color;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.fill();
  } else if (ef.kind === 'slash' || ef.kind === 'wave') {
    const r = ef.kind === 'wave' ? ef.radius * (0.25 + prog * 0.85) : ef.radius;
    const steps = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = ef.angle - ef.arc + (ef.arc * 2 * i) / steps;
      const p = worldToScreen(ef.x + Math.cos(a) * r, ef.y + Math.sin(a) * r, ef.z, cam, width, height);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    // Outer soft bloom
    ctx.strokeStyle = ef.color;
    ctx.globalAlpha = alpha * 0.4;
    ctx.lineWidth = ef.kind === 'slash' ? 24 * (1 - prog * 0.4) : 18;
    ctx.stroke();

    // Saturated energy arc
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = ef.kind === 'slash' ? 12 * (1 - prog * 0.5) : 9;
    ctx.stroke();

    // White hot core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (ef.kind === 'beam') {
    const p1 = worldToScreen(ef.x1, ef.y1, ef.z, cam, width, height);
    const p2 = worldToScreen(ef.x2, ef.y2, ef.z, cam, width, height);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);

    // Outer laser bloom
    ctx.strokeStyle = ef.color;
    ctx.globalAlpha = alpha * 0.35;
    ctx.lineWidth = 24 * alpha;
    ctx.stroke();

    // Main beam
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 11 * alpha;
    ctx.stroke();

    // Hot white core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 * alpha;
    ctx.stroke();

    // Impact endpoint flare
    const flare = ctx.createRadialGradient(p2.x, p2.y, 1, p2.x, p2.y, 18 * alpha);
    flare.addColorStop(0, '#ffffff');
    flare.addColorStop(0.5, ef.color);
    flare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, 18 * alpha, 0, Math.PI * 2);
    ctx.fill();
  } else if (ef.kind === 'ring') {
    const p = worldToScreen(ef.x, ef.y, ef.z || 2, cam, width, height);
    const r = ef.radius * (0.18 + prog * 0.92);
    // Outer soft bloom ring
    ctx.strokeStyle = ef.color;
    ctx.globalAlpha = alpha * 0.35;
    ctx.lineWidth = Math.max(3, 14 * alpha);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp shockwave rim
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = Math.max(1.5, 5.5 * alpha);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * Y_SCALE, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Hot white inner flash ring on early frames
    if (prog < 0.45) {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = (1 - prog / 0.45) * 0.85;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.72, r * 0.72 * Y_SCALE, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (ef.kind === 'flash') {
    // Crisp 4-point cartoon-realistic impact starburst!
    const p = worldToScreen(ef.x, ef.y, ef.z || 14, cam, width, height);
    const r = (ef.radius || 22) * (0.45 + prog * 0.85);
    const rot = ef.angle || 0;
    ctx.translate(p.x, p.y);
    ctx.rotate(rot);

    // Outer colored glow
    const fGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.25);
    fGrad.addColorStop(0, '#ffffff');
    fGrad.addColorStop(0.45, ef.color || '#fde047');
    fGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fGrad;
    ctx.globalAlpha = alpha * 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // 4-point sharp comic starburst
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : r * 0.24;
      const sx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
  } else if (ef.kind === 'railtrail') {
    // Lingering ionized railgun beam + supersonic shock rings!
    const p1 = worldToScreen(ef.x1, ef.y1, ef.z, cam, width, height);
    const p2 = worldToScreen(ef.x2, ef.y2, ef.z, cam, width, height);
    ctx.lineCap = 'round';
    ctx.strokeStyle = ef.color;
    ctx.globalAlpha = alpha * 0.32;
    ctx.lineWidth = 14 * alpha;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 3 * alpha;
    ctx.stroke();

    // Supersonic shock rings along the rail path
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    for (let k = 1; k <= 3; k++) {
      const t = k * 0.25;
      const rx = p1.x + (p2.x - p1.x) * t;
      const ry = p1.y + (p2.y - p1.y) * t;
      const rr = (6 + prog * 14);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang);
      ctx.strokeStyle = ef.color;
      ctx.globalAlpha = alpha * 0.65;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * 0.35, rr, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawProjectile(ctx, p, cam, width, height) {
  const ground = worldToScreen(p.x, p.y, 0, cam, width, height);
  const pos = worldToScreen(p.x, p.y, p.z, cam, width, height);
  const ang = Math.atan2(p.vy * Y_SCALE, p.vx);

  // Small ground shadow under projectile
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, p.size * 0.95, p.size * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  const trailScale = p.pierce ? 0.048 : p.splash ? 0.036 : 0.032;
  const prev = worldToScreen(p.x - p.vx * trailScale, p.y - p.vy * trailScale, p.z, cam, width, height);

  // VALKYRIE: Spinning Double-Bladed Throwing Battle Axe!
  if (p.shape === 'axe') {
    const spin = (p.rangeLeft || 0) * 0.085;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 20);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(spin);
    // Spinning golden motion blur ring
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 1.45);
    ctx.stroke();
    // Double axe blades
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.6;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-3, dir * 2);
      ctx.quadraticCurveTo(-6, dir * 11, 0, dir * 13);
      ctx.quadraticCurveTo(7, dir * 10, 4, dir * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // VALKYRIE: Flying Golden Lightning Spear!
  if (p.shape === 'spear') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tGrad = ctx.createLinearGradient(prev.x, prev.y, pos.x, pos.y);
    tGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    tGrad.addColorStop(1, p.color || '#facc15');
    ctx.strokeStyle = tGrad;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(ang);
    // Spear shaft
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // Glowing diamond spearhead
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(8, -4.5);
    ctx.lineTo(17, 0);
    ctx.lineTo(8, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // PHANTOM: Flying Spectral Crescent Soul-Blade!
  if (p.shape === 'blade') {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = p.color || '#22d3ee';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4, 0, 10, -0.95, 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Stylized cartoon rocket / missile warhead with glowing thruster tail
  if (p.splash && p.size >= 6) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, p.size * 2.8);
    halo.addColorStop(0, p.color);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size * 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(ang);
    // Thruster flame tail
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-p.size * 0.9, -p.size * 0.5);
    ctx.lineTo(-p.size * 2.6, 0);
    ctx.lineTo(-p.size * 0.9, p.size * 0.5);
    ctx.closePath();
    ctx.fill();
    // Chunky warhead body with dark cartoon outline
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-p.size * 1.1, -p.size * 0.58, p.size * 2.1, p.size * 1.16, p.size * 0.55);
    ctx.fill();
    ctx.stroke();
    // Colored nose cone
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.size * 0.65, 0, p.size * 0.52, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft outer glow halo
  const haloR = p.size * 2.5;
  const halo = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, haloR);
  halo.addColorStop(0, p.color);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.globalAlpha = 0.58;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Gradient energy trail
  ctx.globalAlpha = 0.95;
  const tGrad = ctx.createLinearGradient(prev.x, prev.y, pos.x, pos.y);
  tGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  tGrad.addColorStop(1, p.color);
  ctx.strokeStyle = tGrad;
  ctx.lineWidth = p.size * 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(prev.x, prev.y);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();

  // Tapered hot white core bolt
  ctx.translate(pos.x, pos.y);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, p.size * (p.pierce ? 1.55 : 0.95), p.size * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticle(ctx, pt, cam, width, height) {
  const pos = worldToScreen(pt.x, pt.y, pt.z, cam, width, height);
  if (pos.x < -40 || pos.x > width + 40 || pos.y < -40 || pos.y > height + 40) return;
  const ratio = Math.max(0, pt.life / pt.maxLife);
  const kind = pt.kind || 'glow';

  ctx.save();
  if (kind === 'smoke') {
    // Stylized 3D-shaded cartoon smoke puff (expands as it fades!)
    const r = pt.size * (1.65 - 0.75 * ratio);
    ctx.globalAlpha = ratio * (pt.alpha || 0.72);
    const sGrad = ctx.createRadialGradient(pos.x - r * 0.28, pos.y - r * 0.28, r * 0.1, pos.x, pos.y, r);
    sGrad.addColorStop(0, pt.color || '#cbd5e1');
    sGrad.addColorStop(0.65, pt.shade || '#64748b');
    sGrad.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'spark') {
    // Velocity-stretched glowing spark streak
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    const prev = worldToScreen(pt.x - pt.vx * 0.024, pt.y - pt.vy * 0.024, Math.max(0, pt.z - pt.vz * 0.024), cam, width, height);
    ctx.strokeStyle = pt.color;
    ctx.lineWidth = Math.max(1.2, pt.size * ratio);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(0.8, pt.size * 0.45 * ratio);
    ctx.stroke();
  } else if (kind === 'debris') {
    // Rotating angular cartoon chunk with tiny ground shadow
    const gPos = worldToScreen(pt.x, pt.y, 0, cam, width, height);
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.fillStyle = 'rgba(2, 6, 16, 0.35)';
    ctx.beginPath();
    ctx.ellipse(gPos.x, gPos.y, pt.size * 0.7, pt.size * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(pos.x, pos.y);
    ctx.rotate((pt.rot || 0) + (1 - ratio) * (pt.spin || 7));
    const s = pt.size * (0.55 + 0.45 * ratio);
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.6);
    ctx.lineTo(s * 0.8, -s * 0.8);
    ctx.lineTo(s, s * 0.7);
    ctx.lineTo(-s * 0.6, s * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'shell') {
    // Spinning ejected metallic shell casing
    ctx.globalAlpha = Math.min(1, ratio * 1.5);
    ctx.translate(pos.x, pos.y);
    ctx.rotate((pt.rot || 0) + (1 - ratio) * 14);
    ctx.fillStyle = pt.color || '#fbbf24';
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1;
    ctx.fillRect(-2.8, -1.3, 5.6, 2.6);
    ctx.strokeRect(-2.8, -1.3, 5.6, 2.6);
  } else {
    // Additive luminous glow orb / ember with bright core
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ratio;
    const rad = pt.size * (0.45 + 0.55 * ratio);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
    ctx.fill();
    if (rad > 2.4) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = ratio * 0.65;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, rad * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCrosshair(ctx, x, y, hitmarkerTimer, hitmarkerKill, player) {
  ctx.save();
  ctx.translate(x, y);

  // Dynamic spread expansion on fire
  const recoilGap = player && player.muzzleFlashTimer > 0 ? (player.muzzleFlashTimer / 0.085) * 5.5 : 0;
  const g = 6 + recoilGap;
  const len = 8.5;

  // Subtle dark outer halo for contrast on bright VFX
  ctx.strokeStyle = 'rgba(4, 8, 18, 0.75)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-g - len, 0); ctx.lineTo(-g, 0);
  ctx.moveTo(g, 0); ctx.lineTo(g + len, 0);
  ctx.moveTo(0, -g - len); ctx.lineTo(0, -g);
  ctx.moveTo(0, g); ctx.lineTo(0, g + len);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.96)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Circular reload progress arc right around crosshair!
  if (player && player.reloadTimer > 0 && player.hero.reloadTime > 0) {
    const pct = 1 - player.reloadTimer / player.hero.reloadTime;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
  }

  // Center precision dot
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 0, 1.9, 0, Math.PI * 2);
  ctx.fill();

  if (hitmarkerTimer > 0) {
    const hmScale = 1 + (hitmarkerTimer / 0.16) * 0.28;
    ctx.scale(hmScale, hmScale);
    ctx.strokeStyle = hitmarkerKill ? '#fde047' : '#ef4444';
    ctx.lineWidth = hitmarkerKill ? 3.2 : 2.6;
    const hOut = hitmarkerKill ? 12 : 10;
    ctx.beginPath();
    ctx.moveTo(-hOut, -hOut); ctx.lineTo(-3.5, -3.5);
    ctx.moveTo(hOut, -hOut); ctx.lineTo(3.5, -3.5);
    ctx.moveTo(-hOut, hOut); ctx.lineTo(-3.5, 3.5);
    ctx.moveTo(hOut, hOut); ctx.lineTo(3.5, 3.5);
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
  ctx.fillStyle = state.theme === 'fantasy' ? '#130d1e' : '#070d1c';
  ctx.fillRect(0, 0, w, h);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
  ctx.stroke();

  // Capture point
  const cpCol = state.pointOwner === 'blue' ? '#38bdf8' : state.pointOwner === 'red' ? '#ef4444' : '#94a3b8';
  ctx.fillStyle = state.pointOwner === 'blue'
    ? 'rgba(56, 189, 248, 0.16)'
    : state.pointOwner === 'red'
      ? 'rgba(239, 68, 68, 0.16)'
      : 'rgba(148, 163, 184, 0.1)';
  ctx.strokeStyle = cpCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(CAPTURE_POINT.x * sx, CAPTURE_POINT.y * sy, CAPTURE_POINT.radius * sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Obstacles
  ctx.fillStyle = state.theme === 'fantasy' ? '#4a4059' : '#334155';
  for (const ob of state.obstacles) {
    ctx.fillRect(ob.x * sx, ob.y * sy, ob.w * sx, ob.h * sy);
  }

  // Actors (respect Fog of War on minimap!)
  const player = state.actors.find(a => a.isPlayer);
  if (player && player.alive) {
    // Player vision direction wedge on minimap
    ctx.save();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.beginPath();
    ctx.moveTo(player.x * sx, player.y * sy);
    ctx.arc(player.x * sx, player.y * sy, 26, player.angle - 0.55, player.angle + 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const a of state.actors) {
    if (!a.alive) continue;
    if (player && !isActorVisibleToPlayer(a, player, state)) continue;
    ctx.fillStyle = a.isPlayer ? '#fde047' : (a.team === 'blue' ? '#38bdf8' : '#ef4444');
    ctx.beginPath();
    ctx.arc(a.x * sx, a.y * sy, a.isPlayer ? 4.2 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (a.isPlayer) {
      ctx.strokeStyle = '#070b14';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

// Animated 2.5D hero portrait for Main Menu & Hero Select cards
export function drawHeroPortrait(canvas, hero, time = 0) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const scale = w / 108;
  ctx.save();
  ctx.translate(w / 2, h * 0.78);
  ctx.scale(scale, scale);

  // Hero-colored radial spotlight backdrop
  const spot = ctx.createRadialGradient(0, -26, 4, 0, -24, 58);
  spot.addColorStop(0, hero.color);
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.arc(0, -24, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layered glowing holo-pedestal ring
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.strokeStyle = hero.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 33, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = hero.accent;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, 6, 24, 10.5, 0, time * 1.4, time * 1.4 + Math.PI * 1.4);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 18, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const angle = Math.sin(time * 1.4) * 0.55 + 0.35;
  const hover = Math.sin(time * 3) * 2.5;
  drawHeroModel(ctx, 0, -hover, hero, angle, hero.radius * 0.96, null, time);
  ctx.restore();
}
