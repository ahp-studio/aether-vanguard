// Fast 2.5D Vision Cone, Line-of-Sight & Smoke Occlusion Raycaster

import { pointInRect } from './arena.js';

// Returns true if segment (x1,y1)->(x2,y2) is clear of tall 3D obstacles and active smoke clouds
export function hasLineOfSight(x1, y1, x2, y2, obstacles, smokes = [], ignoreSmoke = false) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return true;

  const steps = Math.max(4, Math.ceil(dist / 22));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const py = y1 + dy * t;

    for (const ob of obstacles) {
      if (ob.height >= 46 && pointInRect(px, py, ob)) {
        return false;
      }
    }
    if (!ignoreSmoke) {
      for (const s of smokes) {
        if (Math.hypot(px - s.x, py - s.y) <= s.radius * 0.92) {
          return false;
        }
      }
    }
  }
  return true;
}

// Cast a single ray from (ox, oy) at angle up to maxDist, stopping at tall obstacles or smoke
export function castVisionRay(ox, oy, angle, maxDist, obstacles, smokes = []) {
  const step = 18;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let d = step;

  while (d < maxDist) {
    const px = ox + cos * d;
    const py = oy + sin * d;

    for (const ob of obstacles) {
      if (ob.height >= 46 && pointInRect(px, py, ob)) {
        return { x: px, y: py, dist: d };
      }
    }
    for (const s of smokes) {
      // Allow seeing slightly into smoke edge, then block vision through it
      if (Math.hypot(px - s.x, py - s.y) <= s.radius * 0.85) {
        return { x: px, y: py, dist: d };
      }
    }
    d += step;
  }
  return { x: ox + cos * maxDist, y: oy + sin * maxDist, dist: maxDist };
}

// Build a smooth polygon combining forward tactical vision cone + close 360 peripheral sense
export function buildVisionPolygon(player, state) {
  const coneRange = player.hero.id === 'spectre' ? 860 : 660;
  const coneHalfFov = 0.84; // ~96 deg forward cone
  const peripheralRange = 165;
  const smokes = state.zones.filter(z => z.kind === 'smoke');

  const points = [];
  const totalRays = 72;
  for (let i = 0; i < totalRays; i++) {
    const a = (i / totalRays) * Math.PI * 2;
    const diff = Math.abs(Math.atan2(Math.sin(a - player.angle), Math.cos(a - player.angle)));
    let maxDist = peripheralRange;
    if (diff <= coneHalfFov) {
      // Smoothly taper cone edges
      const edgeT = Math.min(1, (coneHalfFov - diff) / 0.16);
      maxDist = peripheralRange + (coneRange - peripheralRange) * edgeT;
    }
    const hit = castVisionRay(player.x, player.y, a, maxDist, state.obstacles, smokes);
    points.push(hit);
  }
  return points;
}

// Check if an enemy actor is currently visible to the player
export function isActorVisibleToPlayer(actor, player, state) {
  if (!state.fogEnabled || !player || !player.alive) return true;
  if (actor.team === player.team) return true;
  if (actor.revealedTimer > 0) return true;

  // If player is blinded by flashbang, vision is drastically reduced
  const blindMult = player.blindTimer > 0 ? 0.25 : 1.0;

  const dx = actor.x - player.x;
  const dy = actor.y - player.y;
  const dist = Math.hypot(dx, dy);
  const coneRange = (player.hero.id === 'spectre' ? 860 : 660) * blindMult;
  const peripheralRange = 165 * blindMult;
  const coneHalfFov = 0.86;

  const ang = Math.atan2(dy, dx);
  const diff = Math.abs(Math.atan2(Math.sin(ang - player.angle), Math.cos(ang - player.angle)));

  const inRange = dist <= peripheralRange || (dist <= coneRange && diff <= coneHalfFov);
  if (!inRange) return false;

  const smokes = state.zones.filter(z => z.kind === 'smoke');
  // Hidden if inside smoke unless very close (< 90px)
  if (dist > 90) {
    for (const s of smokes) {
      if (Math.hypot(actor.x - s.x, actor.y - s.y) <= s.radius * 0.88) return false;
    }
  }

  return hasLineOfSight(player.x, player.y, actor.x, actor.y, state.obstacles, smokes);
}
