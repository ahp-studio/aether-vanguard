// Core 2.5D Hero Shooter Engine: Combat, 12-Hero Abilities, Z-Physics, and Squad AI

import { HEROES, getHeroById, getHeroTactical } from './heroes.js';
import {
  ARENA_WIDTH,
  ARENA_HEIGHT,
  CAPTURE_POINT,
  SPAWN_POINTS,
  createBaseObstacles,
  createHealthPacks,
  circleRectResolve,
  pointInRect,
} from './arena.js';
import { sfx } from './audio.js';

let nextActorId = 1;

export function createGameState() {
  return {
    modeState: 'menu', // 'menu' | 'playing' | 'gameover'
    gameMode: 'control', // 'control' | 'tdm' | 'practice'
    difficulty: 'normal', // 'easy' | 'normal' | 'hard'
    paused: false,
    time: 0,
    matchTimer: 180,
    scoreBlue: 0,
    scoreRed: 0,
    pointOwner: null,
    pointContested: false,
    captureProgress: 0, // -100 (red) to +100 (blue)
    obstacles: createBaseObstacles(),
    healthPacks: createHealthPacks(),
    actors: [],
    projectiles: [],
    lobs: [],
    effects: [],
    decals: [],
    soundRipples: [],
    particles: [],
    zones: [],
    deployables: [],
    floatingTexts: [],
    killFeed: [],
    camera: { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 },
    shake: 0,
    fogEnabled: true,
    theme: 'scifi', // 'scifi' | 'fantasy'
    hitmarkerTimer: 0,
    hitmarkerKill: false,
    bannerText: '',
    bannerTimer: 0,
    mouse: { sx: 0, sy: 0, wx: ARENA_WIDTH / 2, wy: ARENA_HEIGHT / 2, down: false },
    touch: { enabled: false, moveX: 0, moveY: 0, aimActive: false, aimAngle: 0, firing: false },
    keys: {},
    selectedHeroId: 'viper',
    winner: null,
    onMatchEnd: null,
  };
}

export function createActor(heroId, team, isPlayer, spawnIdx) {
  const hero = getHeroById(heroId);
  const spList = SPAWN_POINTS[team];
  const sp = spList[spawnIdx % spList.length];
  return {
    id: nextActorId++,
    hero,
    team,
    isPlayer,
    spawnIdx,
    x: sp.x,
    y: sp.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: hero.radius,
    angle: team === 'blue' ? 0 : Math.PI,
    hp: hero.maxHp,
    maxHp: hero.maxHp,
    shield: 0,
    alive: true,
    respawnTimer: 0,
    lastKillerName: '',
    ammo: hero.ammo,
    reloadTimer: 0,
    fireCooldown: 0,
    ab1Cd: 0,
    ab2Cd: 0,
    tacCd: 0,
    ultCharge: 0, // 0..100
    ultActiveTimer: 0,
    revealedTimer: 0,
    blindTimer: 0,
    hitFlashTimer: 0,
    muzzleFlashTimer: 0,
    landSquashTimer: 0,
    footstepTick: 0,
    barrierHp: 0,
    barrierTimer: 0,
    deflectTimer: 0,
    stasisTimer: 0,
    fortifyTimer: 0,
    overloadTimer: 0,
    speedBoostTimer: 0,
    slowTimer: 0,
    burnTimer: 0,
    burnSource: null,
    stunTimer: 0,
    // Hero Mastery & Target Status Mechanics
    masteryValue: 0, // Aegis Vengeance, Spectre Focus, Titan Heat, Kinetic Combo (0..2), Solaris Eclipse (0/1/2)
    overheatTimer: 0, // Titan Overheat lockout
    parryEmpowered: false, // Kinetic Deflect parry empowerment
    beatPhase: 0, // Lyra 0..1 rhythmic groove cycle
    venomStacks: 0, // Viper Venom Bite stacks (0..5)
    venomTimer: 0,
    venomSource: null,
    chillPct: 0, // Frostbyte Chill meter (0..100 -> Freeze + Shatter)
    chillTimer: 0,
    turretMarkTimer: 0, // Forge Turret crossfire mark
    slamOnLand: null,
    barrageTimer: 0,
    barrageTick: 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    dashDamage: 0,
    dashTrailFire: false,
    dashHitSet: new Set(),
    history: [], // for Phantom Chrono Recall
    historyTick: 0,
    isMoving: false,
    // Stats
    elims: 0,
    deaths: 0,
    damageDealt: 0,
    healingDone: 0,
    // AI fields
    aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
    aiStrafeTimer: 1 + Math.random() * 1.5,
  };
}

function pickUniqueHeroes(count, excludeId = null) {
  const pool = HEROES.filter(h => h.id !== excludeId);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map(h => h.id);
}

export function startMenuDemo(state) {
  state.modeState = 'menu';
  state.paused = false;
  state.obstacles = createBaseObstacles();
  state.healthPacks = createHealthPacks();
  state.projectiles = [];
  state.lobs = [];
  state.effects = [];
  state.decals = [];
  state.soundRipples = [];
  state.particles = [];
  state.zones = [];
  state.deployables = [];
  state.floatingTexts = [];
  state.actors = [];
  const blueIds = pickUniqueHeroes(4);
  const redIds = pickUniqueHeroes(4);
  blueIds.forEach((id, i) => state.actors.push(createActor(id, 'blue', false, i)));
  redIds.forEach((id, i) => state.actors.push(createActor(id, 'red', false, i)));
  state.camera.x = ARENA_WIDTH / 2;
  state.camera.y = ARENA_HEIGHT / 2;
}

export function startMatch(state, heroId, gameMode, difficulty) {
  state.modeState = 'playing';
  state.gameMode = gameMode;
  state.difficulty = difficulty;
  state.selectedHeroId = heroId;
  state.paused = false;
  state.winner = null;
  state.matchTimer = gameMode === 'practice' ? 300 : 180;
  state.scoreBlue = 0;
  state.scoreRed = 0;
  state.pointOwner = null;
  state.pointContested = false;
  state.captureProgress = 0;
  state.obstacles = createBaseObstacles();
  state.healthPacks = createHealthPacks();
  state.projectiles = [];
  state.lobs = [];
  state.effects = [];
  state.decals = [];
  state.soundRipples = [];
  state.particles = [];
  state.zones = [];
  state.deployables = [];
  state.floatingTexts = [];
  state.killFeed = [];
  state.actors = [];

  const player = createActor(heroId, 'blue', true, 1);
  if (gameMode === 'practice') player.ultCharge = 100;
  state.actors.push(player);

  if (gameMode === 'practice') {
    const enemyIds = pickUniqueHeroes(3, heroId);
    enemyIds.forEach((id, i) => state.actors.push(createActor(id, 'red', false, i)));
  } else {
    const allyIds = pickUniqueHeroes(3, heroId);
    allyIds.forEach((id, i) => state.actors.push(createActor(id, 'blue', false, i === 1 ? 3 : i)));
    const enemyIds = pickUniqueHeroes(4);
    enemyIds.forEach((id, i) => state.actors.push(createActor(id, 'red', false, i)));
  }

  state.camera.x = player.x;
  state.camera.y = player.y;
  showBanner(state, gameMode === 'control' ? 'CAPTURE THE AETHER CORE' : gameMode === 'tdm' ? 'FIRST TO 25 ELIMINATIONS' : 'TRAINING ARENA — FAST ULT');
}

export function swapPlayerHero(state, newHeroId) {
  state.selectedHeroId = newHeroId;
  const player = getPlayer(state);
  if (!player) return;
  const hero = getHeroById(newHeroId);
  player.hero = hero;
  player.maxHp = hero.maxHp;
  player.hp = hero.maxHp;
  player.radius = hero.radius;
  player.ammo = hero.ammo;
  player.reloadTimer = 0;
  player.ab1Cd = 0;
  player.ab2Cd = 0;
  player.ultCharge = Math.min(player.ultCharge, 35);
  player.shield = 0;
  player.z = 0;
  player.vz = 0;
  player.masteryValue = 0;
  player.overheatTimer = 0;
  player.parryEmpowered = false;
  player.beatPhase = 0;
  showBanner(state, `SWAPPED TO ${hero.name}`);
}

export function isLyraOnBeat(actor) {
  return actor && actor.hero.id === 'lyra' && (actor.beatPhase >= 0.78 || actor.beatPhase <= 0.16);
}

export function getHeroMasteryUI(actor) {
  if (!actor) return null;
  const id = actor.hero.id;
  switch (id) {
    case 'viper':
      return { label: 'VENOM BITE (4x OR HELIX)', pct: 100, color: '#22c55e', active: false, staticHint: true };
    case 'aegis':
      return {
        label: actor.masteryValue >= 60 ? '★ VENGEANCE SLAM READY!' : `VENGEANCE ${Math.round(actor.masteryValue)}%`,
        pct: actor.masteryValue,
        color: actor.masteryValue >= 60 ? '#fde047' : '#38bdf8',
        active: actor.masteryValue >= 60,
      };
    case 'phantom':
      return { label: 'SHADOW BACKSTAB (+65% REAR)', pct: 100, color: '#c084fc', active: false, staticHint: true };
    case 'valkyrie':
      return {
        label: actor.masteryValue >= 3 ? '★ BLAZING WHIRLWIND READY!' : `BATTLE FURY ${Math.round(actor.masteryValue)}/3`,
        pct: Math.min(100, (actor.masteryValue / 3) * 100),
        color: actor.masteryValue >= 3 ? '#fde047' : '#f97316',
        active: actor.masteryValue >= 3,
      };
    case 'solaris':
      return {
        label: actor.masteryValue === 1 ? '★ SOLAR CHARGE (+55% DMG)' : actor.masteryValue === 2 ? '★ LUNAR GRACE (+50% HEAL)' : 'ECLIPSE: WEAVE HEAL ↔ DMG',
        pct: actor.masteryValue > 0 ? 100 : 0,
        color: actor.masteryValue === 1 ? '#fde047' : '#34d399',
        active: actor.masteryValue > 0,
      };
    case 'frostbyte':
      return { label: 'CHILL 100% → FREEZE + SHATTER', pct: 100, color: '#67e8f9', active: false, staticHint: true };
    case 'spectre':
      return {
        label: actor.masteryValue >= 95 ? '★ FOCUS 100% (138 CRIT)' : `RAIL FOCUS ${Math.round(actor.masteryValue)}%`,
        pct: actor.masteryValue,
        color: actor.masteryValue >= 95 ? '#f43f5e' : '#818cf8',
        active: actor.masteryValue >= 95,
      };
    case 'forge':
      return { label: 'MOLTEN BULLSEYE / TURRET CRIT', pct: 100, color: '#fb923c', active: false, staticHint: true };
    case 'kinetic':
      return {
        label: actor.parryEmpowered ? '★ PARRY BLADE READY!' : actor.masteryValue >= 2 ? '★ 3RD HIT: CROSS-SLASH!' : `BLADE COMBO ${Math.round(actor.masteryValue)}/3`,
        pct: actor.parryEmpowered ? 100 : (actor.masteryValue / 2) * 100,
        color: actor.parryEmpowered || actor.masteryValue >= 2 ? '#bef264' : '#22c55e',
        active: actor.parryEmpowered || actor.masteryValue >= 2,
      };
    case 'lyra': {
      const onBeat = isLyraOnBeat(actor);
      return {
        label: onBeat ? '★ PERFECT BEAT! (+45%)' : 'GROOVE RHYTHM',
        pct: actor.beatPhase * 100,
        color: onBeat ? '#fde047' : '#34d399',
        active: onBeat,
      };
    }
    case 'titan': {
      const over = actor.overheatTimer > 0;
      const redline = !over && actor.masteryValue >= 55 && actor.masteryValue <= 92;
      return {
        label: over ? 'OVERHEATED! COOLING...' : redline ? `★ REDLINE (+45% DMG) ${Math.round(actor.masteryValue)}%` : `BARREL HEAT ${Math.round(actor.masteryValue)}%`,
        pct: actor.masteryValue,
        color: over ? '#ef4444' : redline ? '#f97316' : '#fbbf24',
        active: redline,
      };
    }
    case 'nova':
      return { label: 'IGNITE → FIREBALL/JET COMBUSTION', pct: 100, color: '#f97316', active: false, staticHint: true };
    default:
      return null;
  }
}

export function getPlayer(state) {
  return state.actors.find(a => a.isPlayer) || null;
}

export function showBanner(state, text, duration = 2.6) {
  state.bannerText = text;
  state.bannerTimer = duration;
}

function spatialFor(state, x, y, maxDist = 920) {
  if (state.modeState !== 'playing') return null;
  const p = getPlayer(state);
  const rx = p ? p.x : state.camera.x;
  const ry = p ? p.y : state.camera.y;
  return sfx.spatial(x, y, rx, ry, maxDist);
}

function addDecal(state, x, y, radius, kind = 'scorch', color = '#f97316', life = 8.5) {
  if (!state.decals) state.decals = [];
  if (state.decals.length >= 42) state.decals.shift();
  state.decals.push({ x, y, radius, kind, color, life, maxLife: life });
}

function addParticle(state, x, y, z, vx, vy, vz, color, size, life, extra = null) {
  if (state.particles.length > 380) return;
  state.particles.push({
    x, y, z, vx, vy, vz, color, size, life, maxLife: life,
    kind: extra?.kind || 'glow',
    gravity: extra?.gravity ?? 360,
    drag: extra?.drag ?? 1.0,
    bounce: extra?.bounce ?? 0,
    shade: extra?.shade || null,
    alpha: extra?.alpha ?? 0.72,
    rot: extra?.rot ?? Math.random() * Math.PI * 2,
    spin: extra?.spin ?? (Math.random() - 0.5) * 14,
  });
}

function spawnImpactFlash(state, x, y, z, color = '#fde047', radius = 20, life = 0.14) {
  state.effects.push({
    kind: 'flash',
    x, y, z,
    radius,
    color,
    angle: Math.random() * Math.PI,
    life,
    maxLife: life,
  });
}

function ejectShell(state, actor) {
  const ejectAng = actor.angle + (Math.cos(actor.angle) >= 0 ? -Math.PI * 0.55 : Math.PI * 0.55) + (Math.random() - 0.5) * 0.4;
  const sp = 75 + Math.random() * 55;
  addParticle(
    state,
    actor.x + Math.cos(actor.angle) * 10,
    actor.y + Math.sin(actor.angle) * 10,
    actor.z + 20,
    Math.cos(ejectAng) * sp,
    Math.sin(ejectAng) * sp,
    95 + Math.random() * 45,
    actor.hero.id === 'phantom' ? '#e879f9' : '#fbbf24',
    3,
    0.58 + Math.random() * 0.25,
    { kind: 'shell', gravity: 480, bounce: 0.45, drag: 0.96 }
  );
}

function spawnDust(state, x, y, z = 2, count = 4, color = '#cbd5e1', speed = 55) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.65);
    addParticle(
      state,
      x + (Math.random() - 0.5) * 10,
      y + (Math.random() - 0.5) * 8,
      z,
      Math.cos(a) * sp,
      Math.sin(a) * sp,
      14 + Math.random() * 26,
      color,
      6 + Math.random() * 5,
      0.34 + Math.random() * 0.2,
      { kind: 'smoke', gravity: -18, drag: 0.9, shade: '#64748b', alpha: 0.42 }
    );
  }
}

function spawnBurst(state, x, y, z, color, count = 12, speed = 200) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.78);
    const isSpark = i % 2 === 0;
    addParticle(
      state,
      x,
      y,
      z + Math.random() * 14,
      Math.cos(a) * sp,
      Math.sin(a) * sp,
      45 + Math.random() * 140,
      color,
      isSpark ? (2.2 + Math.random() * 2.2) : (2.6 + Math.random() * 3.4),
      0.24 + Math.random() * 0.34,
      { kind: isSpark ? 'spark' : 'glow', gravity: isSpark ? 420 : 320, bounce: isSpark ? 0.35 : 0 }
    );
  }
}

function addFloatingText(state, x, y, z, text, color, size = 14) {
  if (state.modeState !== 'playing') return;
  state.floatingTexts.push({ x, y, z: z + 38, text, color, size, life: 0.75, maxLife: 0.75 });
}

function addKillFeed(state, killer, victim) {
  if (state.modeState !== 'playing') return;
  state.killFeed.unshift({
    killerName: killer ? killer.hero.name : 'ARENA',
    killerTeam: killer ? killer.team : 'red',
    victimName: victim.hero.name,
    victimTeam: victim.team,
    life: 5.5,
  });
  if (state.killFeed.length > 5) state.killFeed.pop();
}

export function damageActor(state, target, amount, source, isCrit = false) {
  if (!target.alive || target.stasisTimer > 0) return 0;

  let dmg = amount;
  if (target.fortifyTimer > 0) dmg *= 0.5;
  dmg = Math.round(dmg);
  if (dmg <= 0) return 0;

  // Absorb shield first
  let hitShield = false;
  if (target.shield > 0) {
    hitShield = true;
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
  }

  target.hp -= dmg;
  target.hitFlashTimer = 0.11;

  if (source && source.team !== target.team) {
    source.damageDealt += amount;
    const ultGain = (amount / 11) * (state.gameMode === 'practice' ? 2.5 : 1);
    source.ultCharge = Math.min(100, source.ultCharge + ultGain);
    if (source.isPlayer) {
      state.hitmarkerTimer = 0.16;
      state.hitmarkerKill = target.hp <= 0;
      sfx.playHit(isCrit || amount >= 75, hitShield);
    }
  }

  addFloatingText(state, target.x + (Math.random() - 0.5) * 16, target.y, target.z, `-${Math.round(amount)}`, isCrit ? '#fde047' : '#f87171', isCrit ? 17 : 14);
  spawnBurst(state, target.x, target.y, target.z + 18, hitShield ? '#38bdf8' : target.hero.color, 6, 155);
  spawnImpactFlash(state, target.x, target.y, target.z + 18, hitShield ? '#7dd3fc' : (isCrit ? '#fde047' : '#ffffff'), isCrit ? 24 : 15, 0.11);

  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    target.respawnTimer = state.gameMode === 'practice' ? 2.5 : 4.2;
    target.deaths += 1;
    target.lastKillerName = source ? source.hero.name : 'ARENA';
    spawnBurst(state, target.x, target.y, target.z + 20, target.hero.accent, 24, 280);
    spawnImpactFlash(state, target.x, target.y, target.z + 22, target.hero.color, 44, 0.22);
    state.effects.push({
      kind: 'ring',
      x: target.x,
      y: target.y,
      z: 6,
      radius: 72,
      color: target.hero.color,
      life: 0.34,
      maxLife: 0.34,
    });
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 90 + Math.random() * 140;
      addParticle(state, target.x, target.y, target.z + 18, Math.cos(a) * sp, Math.sin(a) * sp, 110 + Math.random() * 120, target.hero.color, 4.5 + Math.random() * 2.5, 0.52, { kind: 'debris', gravity: 480, bounce: 0.4 });
    }
    if (state.modeState === 'playing') {
      state.shake = Math.max(state.shake, target.isPlayer ? 13 : 6);
    }

    if (source && source.team !== target.team) {
      source.elims += 1;
      source.ultCharge = Math.min(100, source.ultCharge + 14);
      // Kinetic Swift Strike reset on elimination!
      if (source.hero.id === 'kinetic') {
        source.ab2Cd = 0;
      }
      if (source.isPlayer) {
        sfx.playElim();
        showBanner(state, `ELIMINATED ${target.hero.name}!`, 1.4);
      }
      if (state.gameMode === 'tdm' && state.modeState === 'playing') {
        if (source.team === 'blue') state.scoreBlue += 1;
        else state.scoreRed += 1;
      }
    }
    addKillFeed(state, source, target);
  }
  return amount;
}

export function healActor(state, target, amount, source) {
  if (!target.alive) return 0;
  const missing = target.maxHp - target.hp;
  if (missing <= 0) return 0;
  const healed = Math.min(missing, Math.round(amount));
  target.hp += healed;
  if (source) {
    source.healingDone += healed;
    source.ultCharge = Math.min(100, source.ultCharge + healed / 14);
  }
  addFloatingText(state, target.x, target.y, target.z, `+${healed}`, '#34d399', 14);
  spawnBurst(state, target.x, target.y, target.z + 16, '#34d399', 6, 85);
  if (target.isPlayer && state.modeState === 'playing' && healed >= 15) {
    sfx.playHeal(healed >= 60 ? 0.95 : 0.55);
  }
  return healed;
}

function applyVenom(state, target, source, stacks = 1) {
  if (!target.alive) return;
  target.venomStacks = Math.min(4, (target.venomStacks || 0) + stacks);
  target.venomTimer = 4.2;
  target.venomSource = source;
  if (target.venomStacks >= 4) {
    detonateVenom(state, target, source);
  }
}

function detonateVenom(state, target, source) {
  if (!target.alive || !target.venomStacks || target.venomStacks <= 0) return false;
  const stacks = target.venomStacks;
  target.venomStacks = 0;
  target.venomTimer = 0;
  const burstDmg = 24 * stacks; // Up to 96 burst toxic damage at 4 stacks!
  target.slowTimer = Math.max(target.slowTimer, 1.3);
  spawnBurst(state, target.x, target.y, target.z + 20, '#22c55e', 16, 210);
  spawnImpactFlash(state, target.x, target.y, target.z + 22, '#a3e635', 32, 0.18);
  state.effects.push({ kind: 'ring', x: target.x, y: target.y, z: 6, radius: 56, color: '#22c55e', life: 0.28, maxLife: 0.28 });
  addFloatingText(state, target.x, target.y, target.z + 18, `VENOM BITE!`, '#a3e635', 15);
  damageActor(state, target, burstDmg, source, true);
  return true;
}

function applyChill(state, target, source, amount) {
  if (!target.alive) return;
  target.chillPct = Math.min(100, (target.chillPct || 0) + amount);
  target.chillTimer = 2.6;
  if (target.chillPct >= 100) {
    target.chillPct = 0;
    target.chillTimer = 0;
    target.stunTimer = Math.max(target.stunTimer, 1.1);
    spawnBurst(state, target.x, target.y, target.z + 20, '#67e8f9', 18, 220);
    spawnImpactFlash(state, target.x, target.y, target.z + 22, '#ecfeff', 36, 0.2);
    addDecal(state, target.x, target.y, 48, 'frost', '#67e8f9', 6.0);
    addFloatingText(state, target.x, target.y, target.z + 18, 'SHATTER!', '#67e8f9', 16);
    damageActor(state, target, 95, source, true);
    if (source && source.isPlayer) sfx.playAbility('icewall', 0, 0.9);
  }
}

function triggerCombustion(state, target, source) {
  if (!target.alive || target.burnTimer <= 0) return false;
  target.burnTimer = 0;
  addFloatingText(state, target.x, target.y, target.z + 18, 'COMBUSTION!', '#fde047', 16);
  explodeAt(state, target.x, target.y, target.z + 16, 110, 90, source, '#f97316', 240);
  return true;
}

function explodeAt(state, x, y, z, radius, damage, source, color = '#f97316', knockback = 0) {
  // Persistent fading blast scorch crater
  addDecal(state, x, y, Math.min(95, radius * 0.65), 'scorch', color, 9.5);
  // Comic-realistic starburst impact flash
  spawnImpactFlash(state, x, y, Math.max(14, z), color, Math.min(72, radius * 0.52), 0.18);
  // Hot sparks & glow embers
  spawnBurst(state, x, y, z, color, 20, 285);
  // Billowing stylized cartoon smoke puffs
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
    const sp = 45 + Math.random() * 75;
    addParticle(
      state,
      x + Math.cos(a) * 10,
      y + Math.sin(a) * 8,
      Math.max(8, z),
      Math.cos(a) * sp,
      Math.sin(a) * sp,
      40 + Math.random() * 55,
      i % 2 === 0 ? '#94a3b8' : '#cbd5e1',
      10 + Math.random() * 8,
      0.52 + Math.random() * 0.3,
      { kind: 'smoke', gravity: -25, drag: 0.92, shade: '#334155', alpha: 0.68 }
    );
  }
  // Bouncing angular blast debris chunks
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 110 + Math.random() * 170;
    addParticle(
      state, x, y, Math.max(10, z),
      Math.cos(a) * sp, Math.sin(a) * sp, 120 + Math.random() * 140,
      i % 2 === 0 ? '#475569' : color,
      3.8 + Math.random() * 2.4,
      0.55 + Math.random() * 0.25,
      { kind: 'debris', gravity: 520, bounce: 0.42 }
    );
  }
  state.effects.push({
    kind: 'ring',
    x,
    y,
    z: Math.max(4, z * 0.2),
    radius,
    color,
    life: 0.32,
    maxLife: 0.32,
  });
  if (state.modeState === 'playing') {
    const sp = spatialFor(state, x, y, 1050);
    if (source && source.isPlayer) {
      sfx.playExplosion(radius >= 150 ? 1.15 : 0.95, 0, 1.0);
      state.shake = Math.max(state.shake, radius >= 180 ? 11 : 7.5);
    } else if (sp) {
      sfx.playExplosion(radius >= 150 ? 1.0 : 0.85, sp.pan, sp.gain * 0.72);
      if (sp.gain > 0.45) state.shake = Math.max(state.shake, 4.5 * sp.gain);
    }
  }
  for (const a of state.actors) {
    if (!a.alive || a.team === source.team) continue;
    const dx = a.x - x;
    const dy = a.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist <= radius + a.radius) {
      const falloff = 1 - Math.max(0, (dist - a.radius) / (radius * 1.35));
      damageActor(state, a, damage * Math.max(0.35, falloff), source);
      if (knockback > 0 && dist > 1) {
        a.vx += (dx / dist) * knockback;
        a.vy += (dy / dist) * knockback;
      }
    }
  }
}

export function firePrimary(state, actor) {
  if (!actor.alive || actor.stasisTimer > 0 || actor.stunTimer > 0) return;
  if (actor.fireCooldown > 0 || actor.reloadTimer > 0 || actor.overheatTimer > 0) return;

  const w = actor.hero.primary;
  const isOverdrive = actor.hero.id === 'spectre' && actor.ultActiveTimer > 0;
  const isOverload = actor.overloadTimer > 0;
  const isBlade = actor.hero.id === 'kinetic' && actor.ultActiveTimer > 0;
  const unlimitedAmmo = actor.hero.ammo === 0 || isOverdrive || isBlade;

  if (!unlimitedAmmo && actor.ammo <= 0) {
    actor.reloadTimer = actor.hero.reloadTime;
    if (actor.isPlayer && state.modeState === 'playing') sfx.playReloadStart();
    return;
  }

  // TITAN Redline Heat mastery!
  let titanRedline = false;
  if (actor.hero.id === 'titan') {
    titanRedline = actor.masteryValue >= 55 && actor.masteryValue <= 92;
    actor.masteryValue = Math.min(100, actor.masteryValue + 12);
    if (actor.masteryValue >= 100) {
      actor.overheatTimer = 1.8;
      spawnDust(state, actor.x, actor.y, 22, 7, '#ef4444', 90);
      addFloatingText(state, actor.x, actor.y, actor.z + 18, 'OVERHEAT!', '#ef4444', 15);
      if (actor.isPlayer && state.modeState === 'playing') sfx.playAbility('smoke', 0, 0.9);
    }
  }

  let fireRate = w.fireRate;
  if (isOverdrive) fireRate *= 0.48;
  if (isOverload) fireRate *= 0.65;
  if (isBlade) fireRate = 0.28;
  actor.fireCooldown = fireRate;
  actor.muzzleFlashTimer = 0.085;

  if (!unlimitedAmmo) {
    actor.ammo -= 1;
    if (actor.ammo <= 0) {
      actor.reloadTimer = actor.hero.reloadTime;
      if (actor.isPlayer && state.modeState === 'playing') sfx.playReloadStart();
    }
  }

  if (state.modeState === 'playing') {
    if (actor.isPlayer) {
      sfx.playShoot(w.sound, 1.0, 0);
      // Tactile micro screen-shake on punchy weapons
      if (w.sound === 'railgun' || w.sound === 'rocket') state.shake = Math.max(state.shake, 3.6);
      else if (w.sound === 'hammer' || w.sound === 'autocannon') state.shake = Math.max(state.shake, 1.6);
    } else {
      const sp = spatialFor(state, actor.x, actor.y, 760);
      if (sp) sfx.playShoot(w.sound, sp.gain * 0.24, sp.pan);
    }
  }

  // Eject spinning metallic/energy shell casings on ballistic weapons
  if (w.sound === 'rifle' || w.sound === 'smg' || w.sound === 'autocannon') {
    if (actor.isPlayer || Math.random() < 0.45) ejectShell(state, actor);
  }
  // Firing emits a sound ripple visible through Fog of War!
  if (state.modeState === 'playing' && !actor.isPlayer) {
    state.soundRipples.push({
      x: actor.x,
      y: actor.y,
      maxR: 62,
      color: actor.team === 'red' ? '#ef4444' : '#38bdf8',
      life: 0.55,
      maxLife: 0.55,
      team: actor.team,
    });
  }

  // Cyber Blade wide emerald slash wave (Kinetic Ult)
  if (isBlade) {
    state.projectiles.push({
      x: actor.x + Math.cos(actor.angle) * 20,
      y: actor.y + Math.sin(actor.angle) * 20,
      z: actor.z + 18,
      vx: Math.cos(actor.angle) * 760,
      vy: Math.sin(actor.angle) * 760,
      radius: 26,
      size: 13,
      color: '#4ade80',
      damage: 88,
      pierce: true,
      hitIds: new Set(),
      rangeLeft: 195,
      team: actor.team,
      owner: actor,
    });
    return;
  }

  // 1. MELEE CLEAVE (AEGIS Great-Hammer Vengeance, KINETIC 3-Hit Combo & Parry)
  if (w.type === 'melee') {
    let dmg = w.damage;
    let range = w.range;
    let slashColor = w.projColor;
    let isCrit = false;
    let stunAmt = 0;

    if (actor.hero.id === 'aegis' && actor.masteryValue >= 60) {
      // AEGIS VENGEANCE GOLDEN SHOCK-CLEAVE!
      dmg = Math.round(w.damage * 1.6);
      range = w.range + 30;
      slashColor = '#fde047';
      isCrit = true;
      stunAmt = 0.65;
      actor.masteryValue = 0;
      addFloatingText(state, actor.x, actor.y, actor.z + 18, 'VENGEANCE SLAM!', '#fde047', 15);
      if (actor.isPlayer) state.shake = Math.max(state.shake, 5.5);
    } else if (actor.hero.id === 'valkyrie') {
      // VALKYRIE 360° WHIRLWIND + BATTLE FURY MASTERY!
      if (actor.masteryValue >= 3) {
        dmg = Math.round(w.damage * 1.55);
        range = w.range + 28;
        slashColor = '#f97316';
        isCrit = true;
        actor.masteryValue = 0;
        addFloatingText(state, actor.x, actor.y, actor.z + 18, 'BLAZING WHIRLWIND!', '#fde047', 15);
        state.effects.push({ kind: 'ring', x: actor.x, y: actor.y, z: 8, radius: range, color: '#f97316', life: 0.28, maxLife: 0.28 });
        if (actor.isPlayer) state.shake = Math.max(state.shake, 4.5);
      } else {
        actor.masteryValue = Math.min(3, (actor.masteryValue || 0) + 1);
      }
    } else if (actor.hero.id === 'kinetic') {
      // KINETIC 3-HIT BLADE TEMPO + DEFLECT PARRY EMPOWERMENT!
      if (actor.parryEmpowered || actor.masteryValue >= 2) {
        dmg = Math.round(w.damage * 1.65);
        range = w.range + 22;
        slashColor = '#bef264';
        isCrit = true;
        actor.vx += Math.cos(actor.angle) * 240;
        actor.vy += Math.sin(actor.angle) * 240;
        addFloatingText(state, actor.x, actor.y, actor.z + 18, actor.parryEmpowered ? 'PARRY SLASH!' : 'CROSS-SLASH!', '#bef264', 14);
        actor.parryEmpowered = false;
        actor.masteryValue = 0;
      } else {
        actor.masteryValue = (actor.masteryValue || 0) + 1;
      }
    }

    state.effects.push({
      kind: 'slash',
      x: actor.x,
      y: actor.y,
      z: actor.z + 18,
      angle: actor.angle,
      radius: range,
      arc: w.arc,
      color: slashColor,
      life: 0.24,
      maxLife: 0.24,
    });
    for (const e of state.actors) {
      if (!e.alive || e.team === actor.team) continue;
      const dx = e.x - actor.x;
      const dy = e.y - actor.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= range + e.radius) {
        const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - actor.angle), Math.cos(Math.atan2(dy, dx) - actor.angle)));
        if (diff <= w.arc) {
          damageActor(state, e, dmg, actor, isCrit);
          if (stunAmt > 0) e.stunTimer = Math.max(e.stunTimer, stunAmt);
          if (w.knockback) {
            e.vx += (dx / (dist || 1)) * w.knockback;
            e.vy += (dy / (dist || 1)) * w.knockback;
          }
        }
      }
    }
    for (const d of state.deployables) {
      if (d.team === actor.team) continue;
      if (Math.hypot(d.x - actor.x, d.y - actor.y) <= range + 18) d.hp -= dmg;
    }
    return;
  }

  // 2. THROWER / LOBBER (FORGE Magma Bombs — arcs high over 3D walls!)
  if (w.type === 'lob') {
    let targetDist = w.range * 0.78;
    if (actor.isPlayer && !state.touch.enabled) {
      targetDist = Math.min(w.range, Math.max(90, Math.hypot(state.mouse.wx - actor.x, state.mouse.wy - actor.y)));
    } else if (!actor.isPlayer) {
      let best = null;
      let bd = w.range;
      for (const e of state.actors) {
        if (!e.alive || e.team === actor.team) continue;
        const d = Math.hypot(e.x - actor.x, e.y - actor.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) targetDist = Math.min(w.range, Math.max(90, bd));
    }
    const tx = Math.max(50, Math.min(ARENA_WIDTH - 50, actor.x + Math.cos(actor.angle) * targetDist));
    const ty = Math.max(50, Math.min(ARENA_HEIGHT - 50, actor.y + Math.sin(actor.angle) * targetDist));
    state.lobs.push({
      sx: actor.x,
      sy: actor.y,
      tx,
      ty,
      x: actor.x,
      y: actor.y,
      z: actor.z + 24,
      t: 0,
      duration: w.flightTime || 0.55,
      peakZ: 155,
      damage: w.damage,
      splash: w.splash || 85,
      color: w.projColor,
      team: actor.team,
      owner: actor,
    });
    return;
  }

  // 3. CONTINUOUS CONE (NOVA Flamethrower, FROSTBYTE Cryo Breath)
  if (w.type === 'cone') {
    const isCryo = !!w.slow;
    for (let i = 0; i < 4; i++) {
      const a = actor.angle + (Math.random() - 0.5) * w.arc * 2;
      const sp = 340 + Math.random() * 240;
      const isPuff = i === 0;
      addParticle(
        state,
        actor.x + Math.cos(a) * 18,
        actor.y + Math.sin(a) * 18,
        actor.z + 18,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        20 + Math.random() * 45,
        isPuff ? (isCryo ? '#cffafe' : '#fde047') : w.projColor,
        isPuff ? (7 + Math.random() * 5) : (4.5 + Math.random() * 3.5),
        isPuff ? 0.42 : 0.32,
        isPuff
          ? { kind: 'smoke', gravity: -15, drag: 0.9, shade: isCryo ? '#0891b2' : '#dc2626', alpha: 0.55 }
          : { kind: i === 1 ? 'spark' : 'glow', gravity: 40 }
      );
    }
    for (const e of state.actors) {
      if (!e.alive || e.team === actor.team) continue;
      const dx = e.x - actor.x;
      const dy = e.y - actor.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= w.range + e.radius) {
        const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - actor.angle), Math.cos(Math.atan2(dy, dx) - actor.angle)));
        if (diff <= w.arc) {
          damageActor(state, e, w.damage, actor);
          if (w.slow) {
            e.slowTimer = Math.max(e.slowTimer, w.slow);
            if (actor.hero.id === 'frostbyte') applyChill(state, e, actor, 28);
          }
          if (w.burn) { e.burnTimer = Math.max(e.burnTimer, w.burn); e.burnSource = actor; }
        }
      }
    }
    return;
  }

  // 4. PIERCING SONIC WAVE (LYRA Harmonic Shockwave — Perfect Groove rhythm timing!)
  if (w.type === 'wave') {
    const onBeat = isLyraOnBeat(actor);
    const mult = onBeat ? 1.45 : 1.0;
    if (onBeat) {
      addFloatingText(state, actor.x, actor.y, actor.z + 18, 'PERFECT BEAT!', '#fde047', 14);
    }
    state.effects.push({
      kind: 'wave',
      x: actor.x,
      y: actor.y,
      z: actor.z + 14,
      angle: actor.angle,
      radius: w.range,
      arc: w.arc,
      color: onBeat ? '#fde047' : w.projColor,
      life: 0.34,
      maxLife: 0.34,
    });
    for (const a of state.actors) {
      if (!a.alive || a === actor) continue;
      const dx = a.x - actor.x;
      const dy = a.y - actor.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= w.range + a.radius) {
        const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - actor.angle), Math.cos(Math.atan2(dy, dx) - actor.angle)));
        if (diff <= w.arc) {
          if (a.team === actor.team && w.healAlly) {
            healActor(state, a, Math.round(w.healAlly * mult), actor);
            if (onBeat) a.speedBoostTimer = Math.max(a.speedBoostTimer, 1.5);
          } else if (a.team !== actor.team) {
            damageActor(state, a, Math.round(w.damage * mult), actor, onBeat);
          }
        }
      }
    }
    return;
  }

  // 5. INSTANT LIGHT BEAM (SOLARIS Sun Staff — Eclipse Weave!)
  if (w.type === 'beam') {
    let endX = actor.x + Math.cos(actor.angle) * w.range;
    let endY = actor.y + Math.sin(actor.angle) * w.range;
    const steps = 28;
    for (let s = 1; s <= steps; s++) {
      const rx = actor.x + Math.cos(actor.angle) * (w.range * (s / steps));
      const ry = actor.y + Math.sin(actor.angle) * (w.range * (s / steps));
      let blocked = false;
      for (const ob of state.obstacles) {
        if (actor.z + 18 < ob.height && pointInRect(rx, ry, ob)) {
          endX = rx; endY = ry; blocked = true; break;
        }
      }
      if (blocked) break;
    }
    const hasSolar = actor.hero.id === 'solaris' && actor.masteryValue === 1;
    const hasLunar = actor.hero.id === 'solaris' && actor.masteryValue === 2;
    state.effects.push({
      kind: 'beam',
      x1: actor.x + Math.cos(actor.angle) * 20,
      y1: actor.y + Math.sin(actor.angle) * 20,
      x2: endX,
      y2: endY,
      z: actor.z + 18,
      color: hasSolar ? '#facc15' : hasLunar ? '#34d399' : w.projColor,
      life: 0.22,
      maxLife: 0.22,
    });
    const beamLen = Math.hypot(endX - actor.x, endY - actor.y) || 1;
    const ux = (endX - actor.x) / beamLen;
    const uy = (endY - actor.y) / beamLen;
    let hitAlly = false;
    let hitEnemy = false;
    for (const a of state.actors) {
      if (!a.alive || a === actor) continue;
      const px = a.x - actor.x;
      const py = a.y - actor.y;
      const proj = px * ux + py * uy;
      if (proj > 0 && proj <= beamLen) {
        const perp = Math.abs(px * uy - py * ux);
        if (perp <= a.radius + 14) {
          if (a.team === actor.team && w.healAlly) {
            const healAmt = hasLunar ? Math.round(w.healAlly * 1.5) : w.healAlly;
            healActor(state, a, healAmt, actor);
            hitAlly = true;
          } else if (a.team !== actor.team) {
            const dmgAmt = hasSolar ? Math.round(w.damage * 1.55) : w.damage;
            damageActor(state, a, dmgAmt, actor, hasSolar);
            hitEnemy = true;
          }
        }
      }
    }
    if (actor.hero.id === 'solaris') {
      if (hitEnemy && hasSolar) {
        actor.ammo = Math.min(actor.hero.ammo, actor.ammo + 2);
        actor.masteryValue = 2; // Flip to Lunar Grace!
      } else if (hitAlly && hasLunar) {
        actor.masteryValue = 1; // Flip to Solar Charge!
      } else if (hitAlly) {
        actor.masteryValue = 1;
      } else if (hitEnemy) {
        actor.masteryValue = 2;
      }
    }
    return;
  }

  // 6. CLASSIC PROJECTILE WEAPONS (Viper, Phantom, Valkyrie, Spectre, Titan)

  // Viper Overclock Visor auto-aim lock (close-mid tactical range!)
  let aimAngle = actor.angle;
  if (actor.hero.id === 'viper' && actor.ultActiveTimer > 0) {
    let best = null;
    let bestD = 290;
    for (const enemy of state.actors) {
      if (!enemy.alive || enemy.team === actor.team) continue;
      const d = Math.hypot(enemy.x - actor.x, enemy.y - actor.y);
      if (d < bestD) {
        bestD = d;
        best = enemy;
      }
    }
    if (best) aimAngle = Math.atan2(best.y - actor.y, best.x - actor.x);
  }

  // SPECTRE Focus Scope charge calculation (46 base -> 138 lethal crit at 100% Focus!)
  let projDamage = w.damage;
  let projSpeed = w.speed;
  let projColor = w.projColor;
  let projCrit = false;
  let isAirSuper = false;

  if (actor.hero.id === 'spectre') {
    const focusFrac = Math.min(1, (actor.masteryValue || 0) / 100);
    projDamage = Math.round(w.damage + 92 * focusFrac);
    projCrit = focusFrac >= 0.92;
    if (projCrit) projColor = '#fde047';
    actor.masteryValue = 0; // Reset Focus on every shot (anti-spam!)
  } else if (actor.hero.id === 'valkyrie' && actor.z > 22) {
    // VALKYRIE Air Superiority!
    projDamage = Math.round(w.damage * 1.4);
    projSpeed = Math.round(w.speed * 1.3);
    projColor = '#facc15';
    projCrit = true;
    isAirSuper = true;
  } else if (actor.hero.id === 'titan' && titanRedline) {
    // TITAN Redline Heat incandescent rounds!
    projDamage = Math.round(w.damage * 1.45);
    projColor = '#f97316';
    projCrit = true;
  }

  const pellets = w.pellets || 1;
  for (let i = 0; i < pellets; i++) {
    const spreadOffset = pellets > 1
      ? ((i / (pellets - 1)) - 0.5) * w.spread * 2
      : (Math.random() - 0.5) * w.spread;
    const a = aimAngle + spreadOffset;
    const sx = actor.x + Math.cos(a) * (actor.radius + 10);
    const sy = actor.y + Math.sin(a) * (actor.radius + 10);
    if (w.sound === 'railgun') {
      state.effects.push({
        kind: 'railtrail',
        x1: sx,
        y1: sy,
        x2: sx + Math.cos(a) * Math.min(w.range, 560),
        y2: sy + Math.sin(a) * Math.min(w.range, 560),
        z: actor.z + 18,
        color: projColor,
        life: 0.24,
        maxLife: 0.24,
      });
    }
    state.projectiles.push({
      x: sx,
      y: sy,
      z: actor.z + 18,
      vx: Math.cos(a) * projSpeed,
      vy: Math.sin(a) * projSpeed,
      radius: w.projSize + 2,
      size: w.projSize,
      color: projColor,
      shape: w.projShape || null,
      damage: projDamage,
      isCrit: projCrit,
      isAirSuper,
      venomStacks: actor.hero.id === 'viper' ? (actor.ultActiveTimer > 0 ? 2 : 1) : 0,
      canBackstab: actor.hero.id === 'phantom',
      healAlly: w.healAlly || 0,
      splash: w.splash || 0,
      pierce: !!w.pierce,
      slow: w.slow || 0,
      burn: w.burn || 0,
      hitIds: new Set(),
      rangeLeft: w.range,
      team: actor.team,
      owner: actor,
    });
  }
}

export function triggerAbility1(state, actor) {
  if (!actor.alive || actor.ab1Cd > 0 || actor.stasisTimer > 0 || actor.stunTimer > 0) return;
  const ab = actor.hero.ab1;
  actor.ab1Cd = ab.cd * (state.gameMode === 'practice' && actor.isPlayer ? 0.5 : 1);
  if (state.modeState === 'playing') {
    if (actor.isPlayer) sfx.playAbility(ab.id, 0, 1.0);
    else {
      const sp = spatialFor(state, actor.x, actor.y, 780);
      if (sp) sfx.playAbility(ab.id, sp.pan, sp.gain * 0.42);
    }
  }

  switch (ab.id) {
    case 'helix':
      for (const off of [-0.08, 0, 0.08]) {
        const a = actor.angle + off;
        state.projectiles.push({
          x: actor.x + Math.cos(a) * 20,
          y: actor.y + Math.sin(a) * 20,
          z: actor.z + 18,
          vx: Math.cos(a) * 760,
          vy: Math.sin(a) * 760,
          radius: 8,
          size: 7,
          color: '#f97316',
          damage: 28,
          splash: 60,
          detonateVenom: true,
          rangeLeft: 265,
          team: actor.team,
          owner: actor,
        });
      }
      break;

    case 'barrier':
      actor.barrierHp = 380;
      actor.barrierTimer = 5.0;
      break;

    case 'recall':
      if (actor.history.length > 0) {
        const snap = actor.history[0];
        spawnBurst(state, actor.x, actor.y, actor.z + 18, '#c084fc', 14, 180);
        actor.x = snap.x;
        actor.y = snap.y;
        actor.hp = Math.max(actor.hp, snap.hp);
        spawnBurst(state, actor.x, actor.y, actor.z + 18, '#22d3ee', 14, 180);
      }
      break;

    case 'concussive':
      // VALKYRIE: Spinning Double-Bladed Throwing Battle Axe (piercing!)
      state.projectiles.push({
        x: actor.x + Math.cos(actor.angle) * 20,
        y: actor.y + Math.sin(actor.angle) * 20,
        z: actor.z + 18,
        vx: Math.cos(actor.angle) * 740,
        vy: Math.sin(actor.angle) * 740,
        radius: 13,
        size: 10,
        color: '#facc15',
        shape: 'axe',
        damage: 58,
        pierce: true,
        hitIds: new Set(),
        knockback: 260,
        rangeLeft: 265,
        team: actor.team,
        owner: actor,
      });
      break;

    case 'solarorb':
      state.projectiles.push({
        x: actor.x + Math.cos(actor.angle) * 20,
        y: actor.y + Math.sin(actor.angle) * 20,
        z: actor.z + 18,
        vx: Math.cos(actor.angle) * 380,
        vy: Math.sin(actor.angle) * 380,
        radius: 16,
        size: 13,
        color: '#fde047',
        damage: 48,
        healAlly: 75,
        pierce: true,
        hitIds: new Set(),
        rangeLeft: 280,
        team: actor.team,
        owner: actor,
      });
      break;

    case 'icewall': {
      const dist = 140;
      const wx = Math.max(80, Math.min(ARENA_WIDTH - 160, actor.x + Math.cos(actor.angle) * dist - 55));
      const wy = Math.max(80, Math.min(ARENA_HEIGHT - 120, actor.y + Math.sin(actor.angle) * dist - 22));
      state.obstacles.push({
        x: wx,
        y: wy,
        w: 110,
        h: 44,
        height: 68,
        color: '#06b6d4',
        trim: '#cffafe',
        isIce: true,
        ttl: 5.5,
      });
      spawnBurst(state, wx + 55, wy + 22, 30, '#67e8f9', 16, 150);
      addDecal(state, wx + 55, wy + 22, 72, 'frost', '#67e8f9', 7.0);
      break;
    }

    case 'venommine':
      state.deployables.push({
        kind: 'mine',
        x: actor.x + Math.cos(actor.angle) * 48,
        y: actor.y + Math.sin(actor.angle) * 48,
        team: actor.team,
        owner: actor,
        hp: 40,
        maxHp: 40,
        life: 24,
      });
      break;

    case 'turret': {
      // Limit to 1 active turret per Forge
      state.deployables = state.deployables.filter(d => !(d.kind === 'turret' && d.owner === actor));
      state.deployables.push({
        kind: 'turret',
        x: actor.x + Math.cos(actor.angle) * 45,
        y: actor.y + Math.sin(actor.angle) * 45,
        angle: actor.angle,
        team: actor.team,
        owner: actor,
        hp: 180,
        maxHp: 180,
        fireCd: 0.3,
        life: 28,
      });
      break;
    }

    case 'deflect':
      actor.deflectTimer = 2.0;
      break;

    case 'boop': {
      const onBeat = isLyraOnBeat(actor);
      const mult = onBeat ? 1.45 : 1.0;
      if (onBeat) addFloatingText(state, actor.x, actor.y, actor.z + 18, 'GROOVE BOOP!', '#fde047', 14);
      spawnBurst(state, actor.x + Math.cos(actor.angle) * 35, actor.y + Math.sin(actor.angle) * 35, 18, onBeat ? '#fde047' : '#34d399', 14, 240);
      for (const e of state.actors) {
        if (!e.alive || e.team === actor.team) continue;
        const dx = e.x - actor.x;
        const dy = e.y - actor.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 190) {
          const angDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - actor.angle), Math.cos(Math.atan2(dy, dx) - actor.angle)));
          if (angDiff < 0.85) {
            damageActor(state, e, Math.round(45 * mult), actor, onBeat);
            e.vx += (dx / (dist || 1)) * (560 * mult);
            e.vy += (dy / (dist || 1)) * (560 * mult);
          }
        }
      }
      break;
    }

    case 'vortex': {
      const vx = actor.x + Math.cos(actor.angle) * 230;
      const vy = actor.y + Math.sin(actor.angle) * 230;
      state.zones.push({
        kind: 'vortex',
        x: Math.max(80, Math.min(ARENA_WIDTH - 80, vx)),
        y: Math.max(80, Math.min(ARENA_HEIGHT - 80, vy)),
        radius: 175,
        color: '#a855f7',
        team: actor.team,
        owner: actor,
        life: 3.4,
        maxLife: 3.4,
      });
      break;
    }

    case 'fireball':
      state.projectiles.push({
        x: actor.x + Math.cos(actor.angle) * 20,
        y: actor.y + Math.sin(actor.angle) * 20,
        z: actor.z + 18,
        vx: Math.cos(actor.angle) * 620,
        vy: Math.sin(actor.angle) * 620,
        radius: 12,
        size: 11,
        color: '#ef4444',
        damage: 55,
        splash: 85,
        burn: 3.0,
        combust: true,
        leaveFireZone: true,
        rangeLeft: 250,
        team: actor.team,
        owner: actor,
      });
      break;
  }
}

export function triggerAbility2(state, actor) {
  if (!actor.alive || actor.ab2Cd > 0 || actor.stasisTimer > 0 || actor.stunTimer > 0) return;
  const ab = actor.hero.ab2;
  actor.ab2Cd = ab.cd * (state.gameMode === 'practice' && actor.isPlayer ? 0.5 : 1);
  if (state.modeState === 'playing') {
    if (actor.isPlayer) sfx.playAbility(ab.id, 0, 1.0);
    else {
      const sp = spatialFor(state, actor.x, actor.y, 760);
      if (sp) sfx.playAbility(ab.id, sp.pan, sp.gain * 0.38);
    }
  }
  if (['sprint', 'charge', 'radiantdash', 'swiftstrike', 'flamejet', 'jumpjets', 'grapple'].includes(ab.id)) {
    spawnDust(state, actor.x, actor.y, 4, 6, '#cbd5e1', 85);
  }

  switch (ab.id) {
    case 'sprint':
      actor.dashTimer = 0.22;
      actor.dashVx = Math.cos(actor.angle) * 640;
      actor.dashVy = Math.sin(actor.angle) * 640;
      actor.speedBoostTimer = 1.8;
      actor.ammo = Math.min(actor.hero.ammo, actor.ammo + Math.ceil(actor.hero.ammo * 0.5));
      actor.reloadTimer = 0;
      break;

    case 'charge':
      actor.dashTimer = 0.42;
      actor.dashVx = Math.cos(actor.angle) * 690;
      actor.dashVy = Math.sin(actor.angle) * 690;
      actor.dashDamage = 75;
      actor.dashHitSet = new Set();
      break;

    case 'blink': {
      spawnBurst(state, actor.x, actor.y, actor.z + 16, '#c084fc', 10, 140);
      const dist = 175;
      const nx = actor.x + Math.cos(actor.angle) * dist;
      const ny = actor.y + Math.sin(actor.angle) * dist;
      actor.x = Math.max(40, Math.min(ARENA_WIDTH - 40, nx));
      actor.y = Math.max(40, Math.min(ARENA_HEIGHT - 40, ny));
      spawnBurst(state, actor.x, actor.y, actor.z + 16, '#22d3ee', 10, 140);
      break;
    }

    case 'jumpjets':
      // VALKYRIE LEAP: Soars high over 3D cover & slams down charging Max Battle Fury!
      actor.vz = 400;
      actor.dashTimer = 0.34;
      actor.dashVx = Math.cos(actor.angle) * 520;
      actor.dashVy = Math.sin(actor.angle) * 520;
      actor.speedBoostTimer = 2.0;
      actor.masteryValue = 3; // Instantly charges Blazing Whirlwind!
      actor.slamOnLand = { radius: 130, damage: 48, stun: 0.4, color: '#facc15' };
      spawnBurst(state, actor.x, actor.y, actor.z, '#facc15', 16, 170);
      break;

    case 'radiantdash':
      actor.dashTimer = 0.22;
      actor.dashVx = Math.cos(actor.angle) * 620;
      actor.dashVy = Math.sin(actor.angle) * 620;
      healActor(state, actor, 65, actor);
      break;

    case 'cryostasis':
      actor.stasisTimer = 2.2;
      healActor(state, actor, 140, actor);
      break;

    case 'grapple':
      actor.vz = 360;
      actor.dashTimer = 0.35;
      actor.dashVx = Math.cos(actor.angle) * 640;
      actor.dashVy = Math.sin(actor.angle) * 640;
      break;

    case 'overload':
      actor.overloadTimer = 4.0;
      actor.speedBoostTimer = 4.0;
      actor.shield = Math.min(actor.maxHp, actor.shield + 90);
      spawnBurst(state, actor.x, actor.y, 20, '#f97316', 14, 160);
      break;

    case 'swiftstrike':
      actor.dashTimer = 0.24;
      actor.dashVx = Math.cos(actor.angle) * 980;
      actor.dashVy = Math.sin(actor.angle) * 980;
      actor.dashDamage = 75;
      actor.dashHitSet = new Set();
      break;

    case 'ampitup':
      spawnBurst(state, actor.x, actor.y, 14, '#34d399', 18, 200);
      for (const ally of state.actors) {
        if (!ally.alive || ally.team !== actor.team) continue;
        if (Math.hypot(ally.x - actor.x, ally.y - actor.y) < 270) {
          healActor(state, ally, 75, actor);
          ally.speedBoostTimer = Math.max(ally.speedBoostTimer, 3.0);
        }
      }
      break;

    case 'fortify':
      actor.fortifyTimer = 3.5;
      actor.shield = Math.min(actor.maxHp, actor.shield + 140);
      actor.masteryValue = Math.max(0, (actor.masteryValue || 0) - 35);
      actor.overheatTimer = 0;
      spawnBurst(state, actor.x, actor.y, 20, '#fbbf24', 12, 130);
      break;

    case 'flamejet':
      actor.dashTimer = 0.3;
      actor.dashVx = Math.cos(actor.angle) * 740;
      actor.dashVy = Math.sin(actor.angle) * 740;
      actor.dashDamage = 55;
      actor.dashTrailFire = true;
      actor.dashHitSet = new Set();
      break;
  }
}

export function triggerTactical(state, actor) {
  if (!actor.alive || actor.tacCd > 0 || actor.stasisTimer > 0 || actor.stunTimer > 0) return;
  const tac = getHeroTactical(actor.hero);
  actor.tacCd = tac.cd * (state.gameMode === 'practice' && actor.isPlayer ? 0.5 : 1);
  if (actor.isPlayer && state.modeState === 'playing') sfx.playAbility(tac.id, 0, 1.0);

  if (tac.id === 'recon') {
    // Sweeping sonar scan ring revealing all enemies through walls, fog & smoke!
    state.effects.push({
      kind: 'recon',
      x: actor.x,
      y: actor.y,
      z: 10,
      radius: 380,
      color: '#38bdf8',
      life: 0.65,
      maxLife: 0.65,
    });
    let revealedCount = 0;
    for (const e of state.actors) {
      if (!e.alive || e.team === actor.team) continue;
      if (Math.hypot(e.x - actor.x, e.y - actor.y) <= 380) {
        e.revealedTimer = Math.max(e.revealedTimer, 4.2);
        revealedCount++;
      }
    }
    if (actor.isPlayer) {
      showBanner(state, revealedCount > 0 ? `RECON PULSE: ${revealedCount} HOSTILE${revealedCount > 1 ? 'S' : ''} DETECTED` : 'RECON PULSE: AREA CLEAR', 1.6);
    }
    return;
  }

  // Smoke Grenade or Flashbang — lobbed over cover to target location
  let throwDist = 210;
  if (actor.isPlayer && !state.touch.enabled) {
    throwDist = Math.min(260, Math.max(65, Math.hypot(state.mouse.wx - actor.x, state.mouse.wy - actor.y)));
  }
  const tx = Math.max(60, Math.min(ARENA_WIDTH - 60, actor.x + Math.cos(actor.angle) * throwDist));
  const ty = Math.max(60, Math.min(ARENA_HEIGHT - 60, actor.y + Math.sin(actor.angle) * throwDist));

  state.lobs.push({
    sx: actor.x,
    sy: actor.y,
    tx,
    ty,
    x: actor.x,
    y: actor.y,
    z: actor.z + 20,
    t: 0,
    duration: 0.42,
    peakZ: 125,
    tacKind: tac.id, // 'smoke' | 'flash'
    splash: tac.id === 'smoke' ? 145 : 185,
    damage: 0,
    color: tac.id === 'smoke' ? '#94a3b8' : '#fef08a',
    team: actor.team,
    owner: actor,
  });
}

export function triggerUltimate(state, actor) {
  if (!actor.alive || actor.ultCharge < 100 || actor.stasisTimer > 0 || actor.stunTimer > 0) return;
  actor.ultCharge = 0;
  const ult = actor.hero.ult;
  if (state.modeState === 'playing') {
    if (actor.isPlayer) {
      sfx.playUlt(0, 1.0);
      showBanner(state, `${actor.hero.name}: ${ult.name.toUpperCase()}!`, 2.0);
    } else {
      const sp = spatialFor(state, actor.x, actor.y, 1100);
      if (sp) sfx.playUlt(sp.pan, sp.gain * 0.55);
    }
  }
  state.effects.push({
    kind: 'ring',
    x: actor.x,
    y: actor.y,
    z: actor.z + 10,
    radius: 120,
    color: actor.hero.accent,
    life: 0.36,
    maxLife: 0.36,
  });

  switch (ult.id) {
    case 'visor':
      actor.ultActiveTimer = 5.5;
      actor.ammo = actor.hero.ammo;
      break;

    case 'shatter':
      actor.vz = 420;
      actor.slamOnLand = { radius: 220, damage: 155, stun: 1.6, color: '#38bdf8' };
      break;

    case 'pulsebomb':
      state.projectiles.push({
        x: actor.x + Math.cos(actor.angle) * 20,
        y: actor.y + Math.sin(actor.angle) * 20,
        z: actor.z + 20,
        vx: Math.cos(actor.angle) * 560,
        vy: Math.sin(actor.angle) * 560,
        radius: 13,
        size: 11,
        color: '#22d3ee',
        damage: 220,
        splash: 140,
        rangeLeft: 195,
        team: actor.team,
        owner: actor,
      });
      break;

    case 'barrage':
      // VALHALLA STORM: Unstoppable 3.2s golden axe whirlwind tornado!
      actor.barrageTimer = 3.2;
      actor.barrageTick = 0;
      actor.ultActiveTimer = 3.2;
      actor.speedBoostTimer = 3.2;
      break;

    case 'sanctuary':
      state.zones.push({
        kind: 'sanctuary',
        x: actor.x,
        y: actor.y,
        radius: 220,
        color: '#fde047',
        team: actor.team,
        owner: actor,
        life: 6.0,
        maxLife: 6.0,
      });
      break;

    case 'blizzard':
      state.zones.push({
        kind: 'blizzard',
        x: Math.max(100, Math.min(ARENA_WIDTH - 100, actor.x + Math.cos(actor.angle) * 180)),
        y: Math.max(100, Math.min(ARENA_HEIGHT - 100, actor.y + Math.sin(actor.angle) * 180)),
        radius: 230,
        color: '#38bdf8',
        team: actor.team,
        owner: actor,
        life: 5.5,
        maxLife: 5.5,
      });
      break;

    case 'infrasight':
      actor.ultActiveTimer = 6.0;
      actor.ammo = actor.hero.ammo;
      actor.reloadTimer = 0;
      break;

    case 'moltencore':
      for (let i = 0; i < 4; i++) {
        const a = actor.angle + (i - 1.5) * 0.45;
        state.zones.push({
          kind: 'magma',
          x: Math.max(70, Math.min(ARENA_WIDTH - 70, actor.x + Math.cos(a) * 165)),
          y: Math.max(70, Math.min(ARENA_HEIGHT - 70, actor.y + Math.sin(a) * 165)),
          radius: 105,
          color: '#f97316',
          team: actor.team,
          owner: actor,
          life: 6.0,
          maxLife: 6.0,
        });
      }
      break;

    case 'dragonblade':
      actor.ultActiveTimer = 5.5;
      actor.speedBoostTimer = 5.5;
      actor.ab2Cd = 0;
      break;

    case 'soundbarrier':
      actor.vz = 260;
      spawnBurst(state, actor.x, actor.y, 18, '#34d399', 26, 260);
      for (const ally of state.actors) {
        if (!ally.alive || ally.team !== actor.team) continue;
        if (Math.hypot(ally.x - actor.x, ally.y - actor.y) < 340) {
          ally.shield = Math.min(ally.maxHp + 220, ally.shield + 220);
        }
      }
      break;

    case 'orbital':
      actor.vz = 540;
      actor.slamOnLand = { radius: 260, damage: 210, stun: 1.2, color: '#f59e0b' };
      break;

    case 'inferno':
      explodeAt(state, actor.x, actor.y, 16, 250, 175, actor, '#ef4444', 520);
      state.zones.push({
        kind: 'magma',
        x: actor.x,
        y: actor.y,
        radius: 195,
        color: '#ef4444',
        team: actor.team,
        owner: actor,
        life: 4.5,
        maxLife: 4.5,
      });
      break;
  }
}

export function stepGame(state, dt) {
  if (state.paused) return;
  const clampedDt = Math.min(dt, 0.05);
  state.time += clampedDt;
  state.shake = Math.max(0, state.shake - clampedDt * 26);
  state.hitmarkerTimer = Math.max(0, state.hitmarkerTimer - clampedDt);
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - clampedDt);

  // Expire temporary 3D ice walls
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    if (state.obstacles[i].ttl !== undefined) {
      state.obstacles[i].ttl -= clampedDt;
      if (state.obstacles[i].ttl <= 0) state.obstacles.splice(i, 1);
    }
  }

  // Update Health Packs
  for (const hp of state.healthPacks) {
    if (hp.cooldown > 0) hp.cooldown = Math.max(0, hp.cooldown - clampedDt);
  }

  // Update Actors
  for (const actor of state.actors) {
    updateActor(state, actor, clampedDt);
  }

  // Update Deployables (Turrets & Mines)
  updateDeployables(state, clampedDt);

  // Update Zones
  updateZones(state, clampedDt);

  // Update Projectiles
  updateProjectiles(state, clampedDt);

  // Update Lobbed Thrower Bombs & Tactical Grenades (Smoke / Flashbang)
  for (let i = state.lobs.length - 1; i >= 0; i--) {
    const l = state.lobs[i];
    l.t += clampedDt / l.duration;
    if (l.t >= 1) {
      if (l.tacKind === 'smoke') {
        state.zones.push({
          kind: 'smoke',
          x: l.tx,
          y: l.ty,
          radius: l.splash,
          color: '#64748b',
          team: l.team,
          owner: l.owner,
          life: 6.5,
          maxLife: 6.5,
        });
        spawnBurst(state, l.tx, l.ty, 22, '#cbd5e1', 18, 120);
      } else if (l.tacKind === 'flash') {
        spawnBurst(state, l.tx, l.ty, 24, '#ffffff', 24, 240);
        if (l.owner && l.owner.isPlayer) sfx.playExplosion();
        for (const a of state.actors) {
          if (!a.alive || a.team === l.team) continue;
          if (Math.hypot(a.x - l.tx, a.y - l.ty) <= l.splash) {
            a.blindTimer = Math.max(a.blindTimer, 2.2);
            a.slowTimer = Math.max(a.slowTimer, 1.5);
            addFloatingText(state, a.x, a.y, a.z, 'BLINDED!', '#fef08a', 15);
          }
        }
      } else {
        // FORGE Molten Bullseye mastery: inner center hit or turret-marked target triggers +50% Crit + Burn!
        explodeAt(state, l.tx, l.ty, 10, l.splash, l.damage, l.owner, l.color, 150);
        if (l.owner && l.owner.hero.id === 'forge') {
          for (const a of state.actors) {
            if (!a.alive || a.team === l.team) continue;
            const d = Math.hypot(a.x - l.tx, a.y - l.ty);
            if (d <= l.splash + a.radius && (d <= l.splash * 0.44 || a.turretMarkTimer > 0)) {
              a.burnTimer = Math.max(a.burnTimer, 2.5);
              a.burnSource = l.owner;
              addFloatingText(state, a.x, a.y, a.z + 18, 'BULLSEYE!', '#fde047', 15);
              damageActor(state, a, Math.round(l.damage * 0.5), l.owner, true);
            }
          }
        }
      }
      state.lobs.splice(i, 1);
    } else {
      l.x = l.sx + (l.tx - l.sx) * l.t;
      l.y = l.sy + (l.ty - l.sy) * l.t;
      l.z = 22 + Math.sin(l.t * Math.PI) * l.peakZ;
      if (!l.tacKind && Math.random() < clampedDt * 24) {
        addParticle(state, l.x, l.y, l.z, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, 12, '#94a3b8', 5.5, 0.34, { kind: 'smoke', gravity: -15, drag: 0.92, shade: '#334155', alpha: 0.48 });
      }
    }
  }

  // Update Slash / Wave / Beam / Recon VFX, Decals & Sound Ripples
  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].life -= clampedDt;
    if (state.effects[i].life <= 0) state.effects.splice(i, 1);
  }
  if (state.decals) {
    for (let i = state.decals.length - 1; i >= 0; i--) {
      state.decals[i].life -= clampedDt;
      if (state.decals[i].life <= 0) state.decals.splice(i, 1);
    }
  }
  for (let i = state.soundRipples.length - 1; i >= 0; i--) {
    state.soundRipples[i].life -= clampedDt;
    if (state.soundRipples[i].life <= 0) state.soundRipples.splice(i, 1);
  }

  // Update Particles (with gravity, drag & floor bounce for sparks/shells/debris!) & Floating Text & Killfeed
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * clampedDt;
    pt.y += pt.vy * clampedDt;
    if (pt.drag && pt.drag < 1) {
      const dFactor = Math.pow(pt.drag, clampedDt * 60);
      pt.vx *= dFactor;
      pt.vy *= dFactor;
    }
    pt.z += pt.vz * clampedDt;
    pt.vz -= (pt.gravity ?? 360) * clampedDt;
    if (pt.z <= 0) {
      pt.z = 0;
      if (pt.bounce && Math.abs(pt.vz) > 35) {
        pt.vz = -pt.vz * pt.bounce;
        pt.vx *= 0.68;
        pt.vy *= 0.68;
      } else {
        pt.vz = 0;
        if (pt.kind === 'shell' || pt.kind === 'debris') {
          pt.vx *= 0.82;
          pt.vy *= 0.82;
        }
      }
    }
    pt.life -= clampedDt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.z += 38 * clampedDt;
    ft.life -= clampedDt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
  for (let i = state.killFeed.length - 1; i >= 0; i--) {
    state.killFeed[i].life -= clampedDt;
    if (state.killFeed[i].life <= 0) state.killFeed.splice(i, 1);
  }

  // Match Objective & Win Conditions
  if (state.modeState === 'playing') {
    updateMatchLogic(state, clampedDt);
  }

  // Smooth Camera Follow
  if (state.modeState === 'playing') {
    const player = getPlayer(state);
    if (player) {
      const lookX = player.alive
        ? (state.touch.enabled ? Math.cos(player.angle) * 55 : (state.mouse.wx - player.x) * 0.14)
        : 0;
      const lookY = player.alive
        ? (state.touch.enabled ? Math.sin(player.angle) * 45 : (state.mouse.wy - player.y) * 0.14)
        : 0;
      const tx = Math.max(360, Math.min(ARENA_WIDTH - 360, player.x + lookX));
      const ty = Math.max(260, Math.min(ARENA_HEIGHT - 260, player.y + lookY));
      state.camera.x += (tx - state.camera.x) * Math.min(1, clampedDt * 7.5);
      state.camera.y += (ty - state.camera.y) * Math.min(1, clampedDt * 7.5);
    }
  } else {
    // Gentle orbital camera pan during Main Menu demo
    state.camera.x = ARENA_WIDTH / 2 + Math.cos(state.time * 0.25) * 180;
    state.camera.y = ARENA_HEIGHT / 2 + Math.sin(state.time * 0.2) * 110;
  }
}

function updateActor(state, actor, dt) {
  if (!actor.alive) {
    actor.respawnTimer -= dt;
    if (actor.respawnTimer <= 0) {
      const sp = SPAWN_POINTS[actor.team][actor.spawnIdx % SPAWN_POINTS[actor.team].length];
      actor.x = sp.x;
      actor.y = sp.y;
      actor.z = 0;
      actor.vx = 0;
      actor.vy = 0;
      actor.vz = 0;
      actor.hp = actor.maxHp;
      actor.shield = 0;
      actor.ammo = actor.hero.ammo;
      actor.reloadTimer = 0;
      actor.alive = true;
      actor.stunTimer = 0;
      actor.burnTimer = 0;
      actor.slowTimer = 0;
    }
    return;
  }

  // Passive ult trickle + cooldowns
  actor.ultCharge = Math.min(100, actor.ultCharge + dt * (state.gameMode === 'practice' && actor.isPlayer ? 8 : 1.4));
  actor.fireCooldown = Math.max(0, actor.fireCooldown - dt);
  actor.ab1Cd = Math.max(0, actor.ab1Cd - dt);
  actor.ab2Cd = Math.max(0, actor.ab2Cd - dt);
  actor.tacCd = Math.max(0, actor.tacCd - dt);
  actor.ultActiveTimer = Math.max(0, actor.ultActiveTimer - dt);
  actor.revealedTimer = Math.max(0, actor.revealedTimer - dt);
  actor.blindTimer = Math.max(0, actor.blindTimer - dt);
  actor.hitFlashTimer = Math.max(0, (actor.hitFlashTimer || 0) - dt);
  actor.muzzleFlashTimer = Math.max(0, (actor.muzzleFlashTimer || 0) - dt);
  actor.landSquashTimer = Math.max(0, (actor.landSquashTimer || 0) - dt);
  actor.overheatTimer = Math.max(0, (actor.overheatTimer || 0) - dt);
  actor.turretMarkTimer = Math.max(0, (actor.turretMarkTimer || 0) - dt);

  // Decay Viper Venom stacks & Frostbyte Chill if not refreshed
  if (actor.venomTimer > 0) {
    actor.venomTimer -= dt;
    if (actor.venomTimer <= 0) actor.venomStacks = 0;
  }
  if (actor.chillTimer > 0) {
    actor.chillTimer -= dt;
    if (actor.chillTimer <= 0) actor.chillPct = Math.max(0, actor.chillPct - dt * 40);
  } else if (actor.chillPct > 0) {
    actor.chillPct = Math.max(0, actor.chillPct - dt * 35);
  }

  // Per-hero continuous Mastery Mechanics
  if (actor.hero.id === 'spectre') {
    const rate = actor.ultActiveTimer > 0 ? 175 : 72;
    actor.masteryValue = Math.min(100, (actor.masteryValue || 0) + dt * rate);
  } else if (actor.hero.id === 'titan') {
    if (actor.overheatTimer > 0) {
      actor.masteryValue = Math.max(0, (actor.masteryValue || 0) - dt * 56);
    } else if (actor.fireCooldown <= 0) {
      actor.masteryValue = Math.max(0, (actor.masteryValue || 0) - dt * 28);
    }
  } else if (actor.hero.id === 'lyra') {
    actor.beatPhase = ((actor.beatPhase || 0) + dt / 0.9) % 1;
  }

  // Subtle player footstep SFX + cartoony running dust puffs
  if (state.modeState === 'playing' && actor.isMoving && actor.z <= 2) {
    if (actor.isPlayer) {
      actor.footstepTick += dt;
      if (actor.footstepTick >= 0.32) {
        actor.footstepTick = 0;
        sfx.playFootstep(actor.hero.visual === 'mech' || actor.hero.visual === 'heavy');
        if (Math.random() < 0.65) {
          addParticle(state, actor.x, actor.y + 4, 2, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 18, 12, '#cbd5e1', 4.5, 0.28, { kind: 'smoke', gravity: -10, drag: 0.9, shade: '#64748b', alpha: 0.32 });
        }
      }
    }
  }

  // Moving enemies emit subtle footstep sound ripples nearby
  if (state.modeState === 'playing' && !actor.isPlayer && actor.isMoving) {
    actor.footstepTick += dt;
    if (actor.footstepTick >= 0.65) {
      actor.footstepTick = 0;
      const p = getPlayer(state);
      if (p && p.alive && actor.team !== p.team && Math.hypot(actor.x - p.x, actor.y - p.y) < 420) {
        state.soundRipples.push({
          x: actor.x,
          y: actor.y,
          maxR: 36,
          color: '#f87171',
          life: 0.45,
          maxLife: 0.45,
          team: actor.team,
        });
      }
    }
  }
  actor.barrierTimer = Math.max(0, actor.barrierTimer - dt);
  if (actor.barrierTimer <= 0) actor.barrierHp = 0;
  actor.deflectTimer = Math.max(0, actor.deflectTimer - dt);
  actor.stasisTimer = Math.max(0, actor.stasisTimer - dt);
  actor.fortifyTimer = Math.max(0, actor.fortifyTimer - dt);
  actor.overloadTimer = Math.max(0, actor.overloadTimer - dt);
  actor.speedBoostTimer = Math.max(0, actor.speedBoostTimer - dt);
  actor.slowTimer = Math.max(0, actor.slowTimer - dt);
  actor.stunTimer = Math.max(0, actor.stunTimer - dt);

  if (actor.shield > 0 && actor.fortifyTimer <= 0 && actor.overloadTimer <= 0) {
    actor.shield = Math.max(0, actor.shield - dt * 18);
  }

  // Burn DoT
  if (actor.burnTimer > 0) {
    actor.burnTimer -= dt;
    if (Math.random() < dt * 7) {
      damageActor(state, actor, 5, actor.burnSource);
    }
  }

  // Reloading
  if (actor.reloadTimer > 0) {
    actor.reloadTimer -= dt;
    if (actor.reloadTimer <= 0) {
      actor.ammo = actor.hero.ammo;
      if (actor.isPlayer && state.modeState === 'playing') sfx.playReloadFinish();
    }
  }

  // History for Phantom Recall
  actor.historyTick += dt;
  if (actor.historyTick >= 0.25) {
    actor.historyTick = 0;
    actor.history.push({ x: actor.x, y: actor.y, hp: actor.hp });
    if (actor.history.length > 10) actor.history.shift();
  }

  // VALKYRIE Valhalla Storm (spinning 360° golden axe tornado + flung spinning axes!)
  if (actor.barrageTimer > 0) {
    actor.barrageTimer -= dt;
    actor.barrageTick -= dt;
    if (actor.barrageTick <= 0) {
      actor.barrageTick = 0.28;
      // 360° tornado cleave around Valkyrie
      state.effects.push({
        kind: 'slash',
        x: actor.x,
        y: actor.y,
        z: actor.z + 18,
        angle: state.time * 12,
        radius: 142,
        arc: Math.PI,
        color: '#facc15',
        life: 0.22,
        maxLife: 0.22,
      });
      if (actor.isPlayer && state.modeState === 'playing') sfx.playShoot('axe', 0.65, 0);
      for (const e of state.actors) {
        if (!e.alive || e.team === actor.team) continue;
        if (Math.hypot(e.x - actor.x, e.y - actor.y) <= 142 + e.radius) {
          damageActor(state, e, 36, actor, true);
        }
      }
      // Fling a spinning throwing axe outward
      const a = actor.angle + (Math.random() - 0.5) * 0.4;
      state.projectiles.push({
        x: actor.x + Math.cos(a) * 18,
        y: actor.y + Math.sin(a) * 18,
        z: actor.z + 18,
        vx: Math.cos(a) * 680,
        vy: Math.sin(a) * 680,
        radius: 11,
        size: 8,
        color: '#facc15',
        shape: 'axe',
        damage: 42,
        pierce: true,
        hitIds: new Set(),
        rangeLeft: 230,
        team: actor.team,
        owner: actor,
      });
    }
  }

  // Movement input (Player or AI)
  let mx = 0;
  let my = 0;
  if (actor.stasisTimer <= 0 && actor.stunTimer <= 0) {
    if (actor.isPlayer && state.modeState === 'playing') {
      if (state.keys['KeyW'] || state.keys['ArrowUp']) my -= 1;
      if (state.keys['KeyS'] || state.keys['ArrowDown']) my += 1;
      if (state.keys['KeyA'] || state.keys['ArrowLeft']) mx -= 1;
      if (state.keys['KeyD'] || state.keys['ArrowRight']) mx += 1;

      if (state.touch.enabled) {
        if (Math.hypot(state.touch.moveX, state.touch.moveY) > 0.08) {
          mx = state.touch.moveX;
          my = state.touch.moveY;
        }
        if (state.touch.aimActive) {
          actor.angle = state.touch.aimAngle;
        } else if (Math.hypot(mx, my) > 0.15) {
          // Face nearest enemy in range if moving, otherwise face movement direction
          let nearest = null;
          let bestD = 520;
          for (const e of state.actors) {
            if (!e.alive || e.team === actor.team) continue;
            const d = Math.hypot(e.x - actor.x, e.y - actor.y);
            if (d < bestD) { bestD = d; nearest = e; }
          }
          actor.angle = nearest
            ? Math.atan2(nearest.y - actor.y, nearest.x - actor.x)
            : Math.atan2(my, mx);
        }
        if (state.touch.firing) firePrimary(state, actor);
      } else {
        actor.angle = Math.atan2(state.mouse.wy - actor.y, state.mouse.wx - actor.x);
        if (state.mouse.down) firePrimary(state, actor);
      }
    } else {
      const aiMove = runBotAI(state, actor, dt);
      mx = aiMove.mx;
      my = aiMove.my;
    }
  }

  // Dash override
  if (actor.dashTimer > 0) {
    actor.dashTimer -= dt;
    actor.x += actor.dashVx * dt;
    actor.y += actor.dashVy * dt;
    if (actor.dashTrailFire && Math.random() < 0.45) {
      addParticle(state, actor.x, actor.y, 10, 0, 0, 40, '#f97316', 6, 0.35);
    }
    if (actor.dashDamage > 0) {
      for (const e of state.actors) {
        if (!e.alive || e.team === actor.team || actor.dashHitSet.has(e.id)) continue;
        if (Math.hypot(e.x - actor.x, e.y - actor.y) < actor.radius + e.radius + 16) {
          actor.dashHitSet.add(e.id);
          damageActor(state, e, actor.dashDamage, actor);
          if (actor.dashTrailFire && e.burnTimer > 0) {
            triggerCombustion(state, e, actor);
          }
          e.vx += actor.dashVx * 0.45;
          e.vy += actor.dashVy * 0.45;
        }
      }
    }
    if (actor.dashTimer <= 0) {
      actor.dashDamage = 0;
      actor.dashTrailFire = false;
    }
  } else {
    const len = Math.hypot(mx, my);
    actor.isMoving = len > 0.05;
    let sp = actor.hero.speed;
    if (actor.speedBoostTimer > 0) sp *= 1.32;
    if (actor.slowTimer > 0) sp *= 0.65;
    if (len > 0) {
      actor.x += (mx / len) * sp * dt;
      actor.y += (my / len) * sp * dt;
    }
  }

  // Apply knockback velocity & friction
  actor.x += actor.vx * dt;
  actor.y += actor.vy * dt;
  actor.vx *= Math.pow(0.06, dt);
  actor.vy *= Math.pow(0.06, dt);

  // 2.5D Vertical Z-Axis Physics
  if (actor.z > 0 || actor.vz !== 0) {
    actor.z += actor.vz * dt;
    const gravity = actor.hero.id === 'valkyrie' && actor.vz < 0 ? 340 : 920;
    actor.vz -= gravity * dt;
    if (actor.z <= 0) {
      const impactSpeed = Math.abs(actor.vz);
      actor.z = 0;
      actor.vz = 0;
      if (impactSpeed > 150) {
        actor.landSquashTimer = 0.16;
        spawnDust(state, actor.x, actor.y, 2, 6, '#cbd5e1', 75);
        addDecal(state, actor.x, actor.y, 24, 'scuff', '#94a3b8', 3.5);
        if (state.modeState === 'playing') {
          const isHeavy = actor.hero.visual === 'mech' || actor.hero.visual === 'heavy' || !!actor.slamOnLand;
          if (actor.isPlayer) sfx.playLand(isHeavy, 0, 1.0);
          else {
            const sp = spatialFor(state, actor.x, actor.y, 750);
            if (sp) sfx.playLand(isHeavy, sp.pan, sp.gain * 0.55);
          }
        }
      }
      if (actor.slamOnLand) {
        const s = actor.slamOnLand;
        actor.slamOnLand = null;
        explodeAt(state, actor.x, actor.y, 12, s.radius, s.damage, actor, s.color, 360);
        for (const e of state.actors) {
          if (e.alive && e.team !== actor.team && Math.hypot(e.x - actor.x, e.y - actor.y) <= s.radius) {
            e.stunTimer = Math.max(e.stunTimer, s.stun);
          }
        }
      }
    }
  }

  // Arena bounds & 3D Obstacle collision (airborne heroes above low cover can fly over it!)
  actor.x = Math.max(actor.radius + 8, Math.min(ARENA_WIDTH - actor.radius - 8, actor.x));
  actor.y = Math.max(actor.radius + 8, Math.min(ARENA_HEIGHT - actor.radius - 8, actor.y));
  for (const ob of state.obstacles) {
    if (actor.z < ob.height - 6) {
      circleRectResolve(actor, ob);
    }
  }

  // Health pack pickup
  if (actor.hp < actor.maxHp) {
    for (const hp of state.healthPacks) {
      if (hp.cooldown <= 0 && Math.hypot(actor.x - hp.x, actor.y - hp.y) < actor.radius + 24) {
        healActor(state, actor, hp.heal, null);
        hp.cooldown = 10.0;
      }
    }
  }
}

function runBotAI(state, actor, dt) {
  let mx = 0;
  let my = 0;

  // Find nearest enemy & most injured ally
  let target = null;
  let targetDist = Infinity;
  for (const a of state.actors) {
    if (!a.alive || a.team === actor.team) continue;
    const d = Math.hypot(a.x - actor.x, a.y - actor.y);
    if (d < targetDist) {
      targetDist = d;
      target = a;
    }
  }

  // Support AI: heal low allies with Solaris
  if (actor.hero.id === 'solaris') {
    let lowAlly = null;
    for (const a of state.actors) {
      if (!a.alive || a.team !== actor.team || a === actor) continue;
      if (a.hp / a.maxHp < 0.72 && Math.hypot(a.x - actor.x, a.y - actor.y) < 580) {
        lowAlly = a;
        break;
      }
    }
    if (lowAlly) {
      actor.angle = Math.atan2(lowAlly.y - actor.y, lowAlly.x - actor.x);
      firePrimary(state, actor);
    }
  }

  // Retreat to health pack if critically low
  if (actor.hp / actor.maxHp < 0.32) {
    let bestHp = null;
    let bestD = Infinity;
    for (const hp of state.healthPacks) {
      if (hp.cooldown > 0) continue;
      const d = Math.hypot(hp.x - actor.x, hp.y - actor.y);
      if (d < bestD) { bestD = d; bestHp = hp; }
    }
    if (bestHp) {
      mx = bestHp.x - actor.x;
      my = bestHp.y - actor.y;
    }
  }

  // Otherwise move toward Capture Point or engage target
  if (mx === 0 && my === 0) {
    const distToPoint = Math.hypot(CAPTURE_POINT.x - actor.x, CAPTURE_POINT.y - actor.y);
    if (state.gameMode === 'control' && distToPoint > 150) {
      mx = CAPTURE_POINT.x - actor.x;
      my = CAPTURE_POINT.y - actor.y;
    } else if (target) {
      const desiredRange =
        actor.hero.primary.type === 'melee' ? 82 :
        actor.hero.primary.type === 'cone' ? 120 :
        actor.hero.role === 'VANGUARD' ? 145 :
        actor.hero.id === 'spectre' ? 300 : Math.round(actor.hero.primary.range * 0.72);
      const dx = target.x - actor.x;
      const dy = target.y - actor.y;
      if (targetDist > desiredRange + 35) {
        mx = dx;
        my = dy;
      } else if (targetDist < desiredRange - 55) {
        mx = -dx;
        my = -dy;
      }
      // Strafe perpendicular
      actor.aiStrafeTimer -= dt;
      if (actor.aiStrafeTimer <= 0) {
        actor.aiStrafeTimer = 0.8 + Math.random() * 1.4;
        actor.aiStrafeDir *= -1;
      }
      mx += -dy * 0.65 * actor.aiStrafeDir;
      my += dx * 0.65 * actor.aiStrafeDir;
    }
  }

  // Combat aiming & firing (tactical range, no mindless cross-map spam!)
  if (target && targetDist < actor.hero.primary.range * 0.95 && actor.blindTimer <= 0) {
    const aimJitter = state.difficulty === 'easy' ? 0.24 : state.difficulty === 'hard' ? 0.06 : 0.14;
    const ideal = Math.atan2(target.y - actor.y, target.x - actor.x);
    actor.angle = ideal + Math.sin(state.time * 4 + actor.id) * aimJitter;

    // Spectre bots wait for Focus charge instead of spamming weak shots
    const spectreReady = actor.hero.id !== 'spectre' || actor.masteryValue >= 78;
    const titanCool = actor.hero.id !== 'titan' || actor.masteryValue < 88;
    const fireChance = state.difficulty === 'easy' ? 0.48 : state.difficulty === 'hard' ? 0.88 : 0.68;
    if (spectreReady && titanCool && Math.random() < fireChance) {
      firePrimary(state, actor);
    }
    if (actor.ab1Cd <= 0 && targetDist < 245 && Math.random() < dt * 0.38) {
      triggerAbility1(state, actor);
    }
    if (actor.ab2Cd <= 0 && targetDist < 245 && Math.random() < dt * 0.32) {
      triggerAbility2(state, actor);
    }
    if (actor.tacCd <= 0 && targetDist < 240 && Math.random() < dt * 0.2) {
      triggerTactical(state, actor);
    }
    if (actor.ultCharge >= 100 && targetDist < 265 && Math.random() < dt * 0.6) {
      triggerUltimate(state, actor);
    }
  } else if (mx !== 0 || my !== 0) {
    actor.angle = Math.atan2(my, mx);
  }

  return { mx, my };
}

function updateProjectiles(state, dt) {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    const stepX = p.vx * dt;
    const stepY = p.vy * dt;
    p.x += stepX;
    p.y += stepY;
    p.rangeLeft -= Math.hypot(stepX, stepY);

    // Stylized cartoon smoke trail behind rockets & heavy missiles
    if (p.splash && p.size >= 6 && Math.random() < dt * 28) {
      addParticle(
        state,
        p.x - p.vx * 0.015,
        p.y - p.vy * 0.015,
        p.z,
        (Math.random() - 0.5) * 28,
        (Math.random() - 0.5) * 28,
        14 + Math.random() * 18,
        '#cbd5e1',
        5.5 + Math.random() * 3,
        0.34,
        { kind: 'smoke', gravity: -16, drag: 0.9, shade: '#475569', alpha: 0.48 }
      );
    }

    let remove = p.rangeLeft <= 0 || p.x < 0 || p.x > ARENA_WIDTH || p.y < 0 || p.y > ARENA_HEIGHT;

    // 3D Wall Collision (airborne shots z > ob.height fly cleanly over low cover!)
    if (!remove) {
      for (const ob of state.obstacles) {
        if (p.z < ob.height && pointInRect(p.x, p.y, ob)) {
          remove = true;
          if (p.splash) explodeAt(state, p.x, p.y, p.z, p.splash, p.damage, p.owner, p.color, p.knockback || 0);
          else {
            spawnBurst(state, p.x, p.y, p.z, p.color, 6, 145);
            spawnImpactFlash(state, p.x, p.y, p.z, p.color, 13, 0.1);
            addParticle(state, p.x, p.y, p.z, -p.vx * 0.12 + (Math.random() - 0.5) * 80, -p.vy * 0.12 + (Math.random() - 0.5) * 80, 90, ob.isIce ? '#a5f3fc' : '#64748b', 3.2, 0.4, { kind: 'debris', gravity: 480, bounce: 0.4 });
            const sp = spatialFor(state, p.x, p.y, 620);
            if (sp) sfx.playWallHit(sp.pan, sp.gain * 0.45);
          }
          break;
        }
      }
    }

    // Actor & Deployable Hits
    if (!remove) {
      for (const a of state.actors) {
        if (!a.alive || a === p.owner) continue;
        if (p.hitIds && p.hitIds.has(a.id)) continue;

        const dist = Math.hypot(a.x - p.x, a.y - p.y);

        // Ally heal shot (Solaris)
        if (a.team === p.team) {
          if (p.healAlly > 0 && dist < a.radius + p.radius + 4) {
            healActor(state, a, p.healAlly, p.owner);
            if (p.pierce) p.hitIds.add(a.id);
            else { remove = true; break; }
          }
          continue;
        }

        // Aegis Directional Barrier Block -> Charges Vengeance!
        if (a.barrierHp > 0 && a.barrierTimer > 0 && dist < a.radius + 26) {
          const hitAng = Math.atan2(p.y - a.y, p.x - a.x);
          const diff = Math.abs(Math.atan2(Math.sin(hitAng - a.angle), Math.cos(hitAng - a.angle)));
          if (diff < 0.95) {
            a.barrierHp = Math.max(0, a.barrierHp - p.damage);
            if (a.hero.id === 'aegis') {
              a.masteryValue = Math.min(100, (a.masteryValue || 0) + Math.max(8, p.damage * 0.55));
            }
            spawnBurst(state, p.x, p.y, p.z, '#38bdf8', 7, 140);
            spawnImpactFlash(state, p.x, p.y, p.z, '#7dd3fc', 16, 0.11);
            const sp = spatialFor(state, p.x, p.y, 700);
            if (sp) sfx.playShieldBlock(sp.pan, sp.gain * 0.85);
            remove = true;
            break;
          }
        }

        // Kinetic Deflect Reflection -> Empowers Blade & Halves Swift Strike CD!
        if (a.deflectTimer > 0 && dist < a.radius + p.radius + 14) {
          p.team = a.team;
          p.owner = a;
          p.vx = -p.vx * 1.15;
          p.vy = -p.vy * 1.15;
          p.rangeLeft = 500;
          if (a.hero.id === 'kinetic') {
            a.parryEmpowered = true;
            a.ab2Cd *= 0.5;
            addFloatingText(state, a.x, a.y, a.z + 18, 'PARRY!', '#bef264', 15);
          }
          spawnBurst(state, p.x, p.y, p.z, '#4ade80', 10, 190);
          spawnImpactFlash(state, p.x, p.y, p.z, '#bef264', 22, 0.13);
          const sp = spatialFor(state, p.x, p.y, 780);
          if (sp) sfx.playDeflect(sp.pan, sp.gain);
          break;
        }

        if (dist < a.radius + p.radius) {
          let hitDmg = p.damage;
          let hitCrit = !!p.isCrit;

          // PHANTOM Shadow Backstab (+65% Crit when striking enemy from rear 120° arc!)
          if (p.canBackstab) {
            const shotDir = Math.atan2(p.vy, p.vx);
            const angDiff = Math.abs(Math.atan2(Math.sin(shotDir - a.angle), Math.cos(shotDir - a.angle)));
            if (angDiff < 1.05) {
              hitDmg = Math.round(hitDmg * 1.65);
              hitCrit = true;
              if (Math.random() < 0.35) addFloatingText(state, a.x, a.y, a.z + 16, 'BACKSTAB!', '#fde047', 13);
            }
          }

          // NOVA Combustion trigger BEFORE applying new burn
          const didCombust = p.combust && a.burnTimer > 0 ? triggerCombustion(state, a, p.owner) : false;

          if (p.splash) {
            explodeAt(state, p.x, p.y, p.z, p.splash, hitDmg, p.owner, p.color, p.knockback || 0);
          } else {
            damageActor(state, a, hitDmg, p.owner, hitCrit);
          }

          // VIPER Venom stacks & Helix Rocket detonation
          if (p.venomStacks > 0) applyVenom(state, a, p.owner, p.venomStacks);
          if (p.detonateVenom && a.venomStacks > 0) detonateVenom(state, a, p.owner);

          // VALKYRIE Air Superiority Jump Jet CD refund on airborne hits
          if (p.isAirSuper && p.owner && p.owner.hero.id === 'valkyrie') {
            p.owner.ab2Cd = Math.max(0, p.owner.ab2Cd - 1.2);
          }

          // FORGE Turret Mark
          if (p.turretMark) {
            a.turretMarkTimer = 2.6;
          }

          if (p.slow) a.slowTimer = Math.max(a.slowTimer, p.slow);
          if (p.burn && !didCombust) { a.burnTimer = Math.max(a.burnTimer, p.burn); a.burnSource = p.owner; }
          if (p.leaveFireZone) {
            state.zones.push({
              kind: 'magma',
              x: p.x,
              y: p.y,
              radius: 85,
              color: '#f97316',
              team: p.team,
              owner: p.owner,
              life: 3.5,
              maxLife: 3.5,
            });
          }
          if (p.pierce) {
            p.hitIds.add(a.id);
          } else {
            remove = true;
            break;
          }
        }
      }
    }

    // Hit enemy turrets
    if (!remove) {
      for (const d of state.deployables) {
        if (d.team === p.team) continue;
        if (Math.hypot(d.x - p.x, d.y - p.y) < 18 + p.radius) {
          d.hp -= p.damage;
          spawnBurst(state, d.x, d.y, 16, '#fb923c', 5, 110);
          remove = true;
          break;
        }
      }
    }

    if (remove) state.projectiles.splice(i, 1);
  }
}

function updateDeployables(state, dt) {
  for (let i = state.deployables.length - 1; i >= 0; i--) {
    const d = state.deployables[i];
    d.life -= dt;
    if (d.life <= 0 || d.hp <= 0) {
      spawnBurst(state, d.x, d.y, 16, '#f97316', 12, 160);
      state.deployables.splice(i, 1);
      continue;
    }

    if (d.kind === 'turret') {
      d.fireCd -= dt;
      let target = null;
      let best = 245;
      for (const a of state.actors) {
        if (!a.alive || a.team === d.team) continue;
        const dist = Math.hypot(a.x - d.x, a.y - d.y);
        if (dist < best) { best = dist; target = a; }
      }
      if (target) {
        d.angle = Math.atan2(target.y - d.y, target.x - d.x);
        if (d.fireCd <= 0) {
          d.fireCd = 0.55;
          state.projectiles.push({
            x: d.x + Math.cos(d.angle) * 18,
            y: d.y + Math.sin(d.angle) * 18,
            z: 20,
            vx: Math.cos(d.angle) * 760,
            vy: Math.sin(d.angle) * 760,
            radius: 5,
            size: 4,
            color: '#fb923c',
            damage: 13,
            turretMark: true,
            rangeLeft: 260,
            team: d.team,
            owner: d.owner,
          });
        }
      }
    } else if (d.kind === 'mine') {
      for (const a of state.actors) {
        if (!a.alive || a.team === d.team) continue;
        if (Math.hypot(a.x - d.x, a.y - d.y) < 62) {
          explodeAt(state, d.x, d.y, 12, 105, 90, d.owner, '#f43f5e', 180);
          a.slowTimer = Math.max(a.slowTimer, 2.2);
          d.hp = 0;
          break;
        }
      }
    }
  }
}

function updateZones(state, dt) {
  for (let i = state.zones.length - 1; i >= 0; i--) {
    const z = state.zones[i];
    z.life -= dt;
    if (z.life <= 0) {
      state.zones.splice(i, 1);
      continue;
    }
    for (const a of state.actors) {
      if (!a.alive) continue;
      const dx = z.x - a.x;
      const dy = z.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > z.radius) continue;

      if (z.kind === 'sanctuary' && a.team === z.team) {
        if (Math.random() < dt * 6) healActor(state, a, 14, z.owner);
        a.shield = Math.min(a.maxHp + 60, a.shield + dt * 28);
      } else if (z.kind === 'blizzard' && a.team !== z.team) {
        a.slowTimer = Math.max(a.slowTimer, 0.8);
        if (Math.random() < dt * 5) {
          damageActor(state, a, 12, z.owner);
          applyChill(state, a, z.owner, 22);
        }
      } else if (z.kind === 'magma' && a.team !== z.team) {
        if (Math.random() < dt * 6) damageActor(state, a, 13, z.owner);
      } else if (z.kind === 'vortex' && a.team !== z.team && dist > 12) {
        a.x += (dx / dist) * 230 * dt;
        a.y += (dy / dist) * 230 * dt;
      }
    }
  }
}

function updateMatchLogic(state, dt) {
  state.matchTimer = Math.max(0, state.matchTimer - dt);

  if (state.gameMode === 'control') {
    let blueOn = 0;
    let redOn = 0;
    for (const a of state.actors) {
      if (!a.alive) continue;
      if (Math.hypot(a.x - CAPTURE_POINT.x, a.y - CAPTURE_POINT.y) <= CAPTURE_POINT.radius) {
        if (a.team === 'blue') blueOn++;
        else redOn++;
      }
    }

    state.pointContested = blueOn > 0 && redOn > 0;
    if (!state.pointContested) {
      if (blueOn > 0 && state.pointOwner !== 'blue') {
        state.captureProgress = Math.min(100, state.captureProgress + (24 + blueOn * 10) * dt);
        if (state.captureProgress >= 100) {
          state.pointOwner = 'blue';
          sfx.playCapture(true);
          showBanner(state, 'ALLIES CAPTURED THE AETHER CORE!');
        }
      } else if (redOn > 0 && state.pointOwner !== 'red') {
        state.captureProgress = Math.max(-100, state.captureProgress - (24 + redOn * 10) * dt);
        if (state.captureProgress <= -100) {
          state.pointOwner = 'red';
          sfx.playCapture(false);
          showBanner(state, 'ENEMIES CAPTURED THE AETHER CORE!');
        }
      }
    }

    if (state.pointOwner === 'blue') state.scoreBlue = Math.min(100, state.scoreBlue + dt * 2.2);
    if (state.pointOwner === 'red') state.scoreRed = Math.min(100, state.scoreRed + dt * 2.2);

    if (state.scoreBlue >= 100 || state.scoreRed >= 100 || state.matchTimer <= 0) {
      endMatch(state, state.scoreBlue >= state.scoreRed ? 'blue' : 'red');
    }
  } else if (state.gameMode === 'tdm') {
    if (state.scoreBlue >= 25 || state.scoreRed >= 25 || state.matchTimer <= 0) {
      endMatch(state, state.scoreBlue >= state.scoreRed ? 'blue' : 'red');
    }
  }
}

function endMatch(state, winner) {
  state.modeState = 'gameover';
  state.winner = winner;
  sfx.playMatchEnd(winner === 'blue');
  if (state.onMatchEnd) state.onMatchEnd(winner);
}
