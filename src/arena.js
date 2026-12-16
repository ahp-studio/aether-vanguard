// 2.5D Symmetrical Sci-Fi Arena Layout ("Aether Core Facility")

export const ARENA_WIDTH = 2200;
export const ARENA_HEIGHT = 1480;
export const Y_SCALE = 0.78; // 2.5D oblique foreshortening factor

export const CAPTURE_POINT = {
  x: ARENA_WIDTH / 2,
  y: ARENA_HEIGHT / 2,
  radius: 175,
};

export const SPAWN_POINTS = {
  blue: [
    { x: 185, y: ARENA_HEIGHT / 2 - 140 },
    { x: 185, y: ARENA_HEIGHT / 2 - 45 },
    { x: 185, y: ARENA_HEIGHT / 2 + 45 },
    { x: 185, y: ARENA_HEIGHT / 2 + 140 },
  ],
  red: [
    { x: ARENA_WIDTH - 185, y: ARENA_HEIGHT / 2 - 140 },
    { x: ARENA_WIDTH - 185, y: ARENA_HEIGHT / 2 - 45 },
    { x: ARENA_WIDTH - 185, y: ARENA_HEIGHT / 2 + 45 },
    { x: ARENA_WIDTH - 185, y: ARENA_HEIGHT / 2 + 140 },
  ],
};

// Extruded 3D structures (x, y, w, h, height, style)
// Low cover (height <= 42) can be shot over by airborne heroes (z > 40)!
export function createBaseObstacles() {
  const cx = ARENA_WIDTH / 2;
  const cy = ARENA_HEIGHT / 2;
  return [
    // Outer spawn bastion walls (blue side)
    { x: 350, y: cy - 300, w: 68, h: 170, height: 76, color: '#1e293b', trim: '#38bdf8' },
    { x: 350, y: cy + 130, w: 68, h: 170, height: 76, color: '#1e293b', trim: '#38bdf8' },
    // Outer spawn bastion walls (red side)
    { x: ARENA_WIDTH - 418, y: cy - 300, w: 68, h: 170, height: 76, color: '#1e293b', trim: '#ef4444' },
    { x: ARENA_WIDTH - 418, y: cy + 130, w: 68, h: 170, height: 76, color: '#1e293b', trim: '#ef4444' },

    // Mid-lane tactical pillars framing the central Aether Core
    { x: cx - 340, y: cy - 230, w: 86, h: 86, height: 84, color: '#1e293b', trim: '#38bdf8' },
    { x: cx - 340, y: cy + 144, w: 86, h: 86, height: 84, color: '#1e293b', trim: '#38bdf8' },
    { x: cx + 254, y: cy - 230, w: 86, h: 86, height: 84, color: '#1e293b', trim: '#ef4444' },
    { x: cx + 254, y: cy + 144, w: 86, h: 86, height: 84, color: '#1e293b', trim: '#ef4444' },

    // Low 2.5D cover bunkers near the capture point (fly over with Valkyrie/Spectre!)
    { x: cx - 220, y: cy - 38, w: 54, h: 76, height: 38, color: '#334155', trim: '#f59e0b' },
    { x: cx + 166, y: cy - 38, w: 54, h: 76, height: 38, color: '#334155', trim: '#f59e0b' },

    // North & South flank monoliths
    { x: cx - 125, y: 185, w: 250, h: 64, height: 72, color: '#1e293b', trim: '#6366f1' },
    { x: cx - 125, y: ARENA_HEIGHT - 249, w: 250, h: 64, height: 72, color: '#1e293b', trim: '#6366f1' },

    // Diagonal flank crates (low cover)
    { x: 610, y: 270, w: 120, h: 52, height: 40, color: '#334155', trim: '#38bdf8' },
    { x: 610, y: ARENA_HEIGHT - 322, w: 120, h: 52, height: 40, color: '#334155', trim: '#38bdf8' },
    { x: ARENA_WIDTH - 730, y: 270, w: 120, h: 52, height: 40, color: '#334155', trim: '#ef4444' },
    { x: ARENA_WIDTH - 730, y: ARENA_HEIGHT - 322, w: 120, h: 52, height: 40, color: '#334155', trim: '#ef4444' },
  ];
}

export function createHealthPacks() {
  const cx = ARENA_WIDTH / 2;
  const cy = ARENA_HEIGHT / 2;
  return [
    { x: cx, y: 120, cooldown: 0, heal: 130 },
    { x: cx, y: ARENA_HEIGHT - 120, cooldown: 0, heal: 130 },
    { x: 540, y: cy, cooldown: 0, heal: 110 },
    { x: ARENA_WIDTH - 540, y: cy, cooldown: 0, heal: 110 },
  ];
}

export function circleRectResolve(entity, rect) {
  const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
  const dx = entity.x - closestX;
  const dy = entity.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq < entity.radius * entity.radius) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = entity.radius - dist;
    entity.x += (dx / dist) * overlap;
    entity.y += (dy / dist) * overlap;
    return true;
  }
  return false;
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
