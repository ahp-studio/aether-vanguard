// Aether Vanguard — Entry Point, UI Controller & Main Loop

import { HEROES, getHeroById } from './heroes.js';
import {
  createGameState,
  startMenuDemo,
  startMatch,
  swapPlayerHero,
  getPlayer,
  stepGame,
  triggerAbility1,
  triggerAbility2,
  triggerUltimate,
} from './engine.js';
import {
  renderGame,
  renderMinimap,
  drawHeroPortrait,
  screenToWorld,
} from './renderer.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const menuPreviewCanvas = document.getElementById('menu-hero-preview');
const detailHeroCanvas = document.getElementById('detail-hero-canvas');

const state = createGameState();
let currentRoleFilter = 'ALL';
let heroSelectReturnMode = 'menu'; // 'menu' | 'ingame'
let rosterCardCanvases = [];

// Screen Elements
const screens = {
  menu: document.getElementById('screen-menu'),
  heroes: document.getElementById('screen-heroes'),
  modes: document.getElementById('screen-modes'),
  howto: document.getElementById('screen-howto'),
  pause: document.getElementById('screen-pause'),
  gameover: document.getElementById('screen-gameover'),
};
const hudEl = document.getElementById('hud');
const scoreboardEl = document.getElementById('scoreboard');

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('active', k === name);
  });
}

function hideAllScreens() {
  Object.values(screens).forEach(el => el.classList.remove('active'));
}

// --- HERO ROSTER & MENU UI ---
function updateMenuFeaturedHero() {
  const hero = getHeroById(state.selectedHeroId);
  const roleEl = document.getElementById('featured-role');
  roleEl.textContent = hero.role;
  roleEl.className = `role-pill role-${hero.role}`;
  document.getElementById('featured-name').textContent = hero.name;
  document.getElementById('featured-tagline').textContent = hero.tagline;
}

function updateModeLabel() {
  const names = {
    control: 'Control Point • 4v4',
    tdm: 'Team Deathmatch • 4v4',
    practice: 'Training Arena • 1v3',
  };
  document.getElementById('menu-mode-label').textContent = names[state.gameMode] || names.control;
}

function buildHeroGrid() {
  const grid = document.getElementById('hero-grid');
  grid.innerHTML = '';
  rosterCardCanvases = [];

  const filtered = currentRoleFilter === 'ALL'
    ? HEROES
    : HEROES.filter(h => h.role === currentRoleFilter);

  for (const hero of filtered) {
    const card = document.createElement('div');
    card.className = `hero-card ${hero.id === state.selectedHeroId ? 'selected' : ''}`;
    card.dataset.heroId = hero.id;

    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    drawHeroPortrait(c, hero, 0);
    rosterCardCanvases.push({ canvas: c, hero });

    const nameEl = document.createElement('div');
    nameEl.className = 'hero-card-name';
    nameEl.textContent = hero.name;

    const roleEl = document.createElement('span');
    roleEl.className = `role-pill small role-${hero.role}`;
    roleEl.textContent = hero.role;

    card.appendChild(c);
    card.appendChild(nameEl);
    card.appendChild(roleEl);

    card.addEventListener('click', () => {
      sfx.playUi();
      state.selectedHeroId = hero.id;
      document.querySelectorAll('.hero-card').forEach(el => {
        el.classList.toggle('selected', el.dataset.heroId === hero.id);
      });
      renderHeroDetails(hero);
      updateMenuFeaturedHero();
    });

    grid.appendChild(card);
  }
}

function renderHeroDetails(hero) {
  const roleEl = document.getElementById('detail-role');
  roleEl.textContent = hero.role;
  roleEl.className = `role-pill role-${hero.role}`;
  document.getElementById('detail-name').textContent = hero.name;
  document.getElementById('detail-desc').textContent = hero.tagline;

  const statsEl = document.getElementById('detail-stats');
  statsEl.innerHTML = `
    <div class="stat-chip">HEALTH<strong>${hero.maxHp} HP</strong></div>
    <div class="stat-chip">SPEED<strong>${hero.speed}</strong></div>
    <div class="stat-chip">AMMO<strong>${hero.ammo}</strong></div>
  `;

  const abEl = document.getElementById('detail-abilities');
  abEl.innerHTML = `
    <div class="ability-item">
      <div class="ability-badge">LMB</div>
      <div><h4>${hero.primary.name}</h4><p>${hero.primary.desc}</p></div>
    </div>
    <div class="ability-item">
      <div class="ability-badge">E / RMB</div>
      <div><h4>${hero.ab1.name} <small style="color:#94a3b8">(${hero.ab1.cd}s CD)</small></h4><p>${hero.ab1.desc}</p></div>
    </div>
    <div class="ability-item">
      <div class="ability-badge">SHIFT</div>
      <div><h4>${hero.ab2.name} <small style="color:#94a3b8">(${hero.ab2.cd}s CD)</small></h4><p>${hero.ab2.desc}</p></div>
    </div>
    <div class="ability-item">
      <div class="ability-badge ult">ULT [Q]</div>
      <div><h4>${hero.ult.name}</h4><p>${hero.ult.desc}</p></div>
    </div>
  `;

  document.getElementById('btn-lock-play').textContent =
    heroSelectReturnMode === 'ingame' ? `SWAP TO ${hero.name} ▶` : `DEPLOY AS ${hero.name} ▶`;
}

function openHeroSelect(fromMode = 'menu') {
  sfx.playUi();
  heroSelectReturnMode = fromMode;
  if (fromMode === 'ingame') state.paused = true;
  buildHeroGrid();
  renderHeroDetails(getHeroById(state.selectedHeroId));
  showScreen('heroes');
}

function launchMatch() {
  sfx.playUi();
  hideAllScreens();
  hudEl.classList.remove('hidden');
  startMatch(state, state.selectedHeroId, state.gameMode, state.difficulty);
}

// --- BUTTON LISTENERS ---
document.getElementById('btn-play').addEventListener('click', launchMatch);
document.getElementById('btn-heroes').addEventListener('click', () => openHeroSelect('menu'));
document.getElementById('btn-modes').addEventListener('click', () => { sfx.playUi(); showScreen('modes'); });
document.getElementById('btn-howto').addEventListener('click', () => { sfx.playUi(); showScreen('howto'); });

document.getElementById('btn-heroes-back').addEventListener('click', () => {
  sfx.playUi();
  if (heroSelectReturnMode === 'ingame') {
    hideAllScreens();
    state.paused = false;
  } else {
    showScreen('menu');
  }
});

document.getElementById('btn-lock-play').addEventListener('click', () => {
  sfx.playUi();
  if (heroSelectReturnMode === 'ingame') {
    swapPlayerHero(state, state.selectedHeroId);
    hideAllScreens();
    state.paused = false;
  } else {
    launchMatch();
  }
});

document.getElementById('btn-modes-close').addEventListener('click', () => { sfx.playUi(); showScreen('menu'); });
document.getElementById('btn-howto-close').addEventListener('click', () => { sfx.playUi(); showScreen('menu'); });

document.querySelectorAll('#role-filters .filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    sfx.playUi();
    currentRoleFilter = btn.dataset.role;
    document.querySelectorAll('#role-filters .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    buildHeroGrid();
  });
});

document.querySelectorAll('#mode-cards .mode-card').forEach(card => {
  card.addEventListener('click', () => {
    sfx.playUi();
    state.gameMode = card.dataset.mode;
    document.querySelectorAll('#mode-cards .mode-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    updateModeLabel();
  });
});

document.querySelectorAll('#diff-pills .filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    sfx.playUi();
    state.difficulty = btn.dataset.diff;
    document.querySelectorAll('#diff-pills .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

function toggleSoundUI() {
  const on = sfx.toggle();
  document.getElementById('btn-sound-toggle').textContent = on ? '🔊 Sound: ON' : '🔇 Sound: OFF';
  document.getElementById('btn-pause-sound').textContent = on ? '🔊 SOUND: ON' : '🔇 SOUND: OFF';
}
document.getElementById('btn-sound-toggle').addEventListener('click', toggleSoundUI);
document.getElementById('btn-pause-sound').addEventListener('click', toggleSoundUI);

// Pause & Respawn & Game Over buttons
document.getElementById('btn-resume').addEventListener('click', () => {
  sfx.playUi();
  hideAllScreens();
  state.paused = false;
});
document.getElementById('btn-pause-swap').addEventListener('click', () => openHeroSelect('ingame'));
document.getElementById('btn-respawn-swap').addEventListener('click', () => openHeroSelect('ingame'));

document.getElementById('btn-pause-quit').addEventListener('click', returnToMainMenu);
document.getElementById('btn-gameover-menu').addEventListener('click', returnToMainMenu);
document.getElementById('btn-play-again').addEventListener('click', launchMatch);
document.getElementById('btn-gameover-heroes').addEventListener('click', () => {
  hudEl.classList.add('hidden');
  startMenuDemo(state);
  openHeroSelect('menu');
});

function returnToMainMenu() {
  sfx.playUi();
  hudEl.classList.add('hidden');
  scoreboardEl.classList.add('hidden');
  startMenuDemo(state);
  updateMenuFeaturedHero();
  showScreen('menu');
}

// Match End Handler
state.onMatchEnd = (winner) => {
  const player = getPlayer(state);
  const won = winner === 'blue';
  const badge = document.getElementById('gameover-badge');
  badge.textContent = won ? 'VICTORY' : 'DEFEAT';
  badge.className = `gameover-badge ${won ? 'win' : 'lose'}`;
  document.getElementById('gameover-title').textContent = won ? 'AETHER CORE SECURED' : 'SQUAD OVERWHELMED';
  document.getElementById('gameover-subtitle').textContent = won
    ? `Outstanding performance as ${player ? player.hero.name : 'Vanguard'}!`
    : 'Regroup, swap heroes, and strike back.';

  document.getElementById('gameover-stats').innerHTML = `
    <div class="stat-chip">ELIMINATIONS<strong>${player ? player.elims : 0}</strong></div>
    <div class="stat-chip">DEATHS<strong>${player ? player.deaths : 0}</strong></div>
    <div class="stat-chip">DAMAGE<strong>${player ? Math.round(player.damageDealt) : 0}</strong></div>
    <div class="stat-chip">HEALING<strong>${player ? Math.round(player.healingDone) : 0}</strong></div>
  `;
  showScreen('gameover');
};

// --- INPUT HANDLING ---
window.addEventListener('keydown', (e) => {
  state.keys[e.code] = true;

  if (e.code === 'Tab' && state.modeState === 'playing') {
    e.preventDefault();
    scoreboardEl.classList.remove('hidden');
    updateScoreboard();
    return;
  }

  if (e.code === 'Escape' && state.modeState === 'playing') {
    if (screens.heroes.classList.contains('active')) {
      hideAllScreens();
      state.paused = false;
    } else if (state.paused) {
      hideAllScreens();
      state.paused = false;
    } else {
      state.paused = true;
      showScreen('pause');
    }
    return;
  }

  if (state.modeState !== 'playing' || state.paused) return;
  const player = getPlayer(state);
  if (!player) return;

  if (e.code === 'KeyE') triggerAbility1(state, player);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') {
    e.preventDefault();
    triggerAbility2(state, player);
  }
  if (e.code === 'KeyQ') triggerUltimate(state, player);
  if (e.code === 'KeyR' && player.ammo < player.hero.ammo && player.reloadTimer <= 0) {
    player.reloadTimer = player.hero.reloadTime;
  }
  if (e.code === 'KeyH') {
    openHeroSelect('ingame');
  }
});

window.addEventListener('keyup', (e) => {
  state.keys[e.code] = false;
  if (e.code === 'Tab') {
    scoreboardEl.classList.add('hidden');
  }
});

canvas.addEventListener('mousemove', (e) => {
  state.mouse.sx = e.clientX;
  state.mouse.sy = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  sfx.init();
  if (state.modeState !== 'playing' || state.paused) return;
  if (e.button === 0) state.mouse.down = true;
  if (e.button === 2) {
    const player = getPlayer(state);
    if (player) triggerAbility1(state, player);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) state.mouse.down = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// --- HUD & SCOREBOARD UPDATERS ---
function updateHUD() {
  const player = getPlayer(state);
  if (!player) return;

  // Scores & Timer
  if (state.gameMode === 'control') {
    document.getElementById('hud-score-blue').textContent = `${Math.floor(state.scoreBlue)}%`;
    document.getElementById('hud-score-red').textContent = `${Math.floor(state.scoreRed)}%`;
    const badge = document.getElementById('hud-objective-badge');
    if (state.pointContested) badge.textContent = 'CONTESTED!';
    else if (state.pointOwner === 'blue') badge.textContent = 'CORE HELD BY ALLIES';
    else if (state.pointOwner === 'red') badge.textContent = 'CORE HELD BY ENEMIES';
    else badge.textContent = 'CAPTURE THE CORE';
  } else if (state.gameMode === 'tdm') {
    document.getElementById('hud-score-blue').textContent = `${state.scoreBlue}`;
    document.getElementById('hud-score-red').textContent = `${state.scoreRed}`;
    document.getElementById('hud-objective-badge').textContent = 'FIRST TO 25 ELIMS';
  } else {
    document.getElementById('hud-score-blue').textContent = `${player.elims}`;
    document.getElementById('hud-score-red').textContent = `BOTS`;
    document.getElementById('hud-objective-badge').textContent = 'TRAINING ARENA';
  }

  const mins = Math.floor(state.matchTimer / 60);
  const secs = Math.floor(state.matchTimer % 60);
  document.getElementById('hud-timer').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // Player Hero & HP
  document.getElementById('hud-hero-name').textContent = player.hero.name;
  const roleEl = document.getElementById('hud-hero-role');
  roleEl.textContent = player.hero.role;
  roleEl.className = `role-pill small role-${player.hero.role}`;

  const hpPct = Math.max(0, (player.hp / player.maxHp) * 100);
  const shPct = Math.min(100, (player.shield / player.maxHp) * 100);
  document.getElementById('hud-hp-fill').style.width = `${hpPct}%`;
  document.getElementById('hud-shield-fill').style.width = `${shPct}%`;
  document.getElementById('hud-hp-text').textContent =
    player.shield > 0
      ? `${Math.ceil(player.hp)} + ${Math.ceil(player.shield)} / ${player.maxHp}`
      : `${Math.ceil(player.hp)} / ${player.maxHp}`;

  document.getElementById('hud-elims').textContent = player.elims;
  document.getElementById('hud-deaths').textContent = player.deaths;
  document.getElementById('hud-dmg').textContent = Math.round(player.damageDealt);

  // Abilities
  document.getElementById('ab1-name').textContent = player.hero.ab1.short;
  const slot1 = document.getElementById('slot-ab1');
  slot1.classList.toggle('on-cd', player.ab1Cd > 0);
  slot1.classList.toggle('ready', player.ab1Cd <= 0);
  document.getElementById('ab1-cd').textContent = player.ab1Cd > 0 ? player.ab1Cd.toFixed(1) : '';

  document.getElementById('ab2-name').textContent = player.hero.ab2.short;
  const slot2 = document.getElementById('slot-ab2');
  slot2.classList.toggle('on-cd', player.ab2Cd > 0);
  slot2.classList.toggle('ready', player.ab2Cd <= 0);
  document.getElementById('ab2-cd').textContent = player.ab2Cd > 0 ? player.ab2Cd.toFixed(1) : '';

  const ultPct = Math.floor(player.ultCharge);
  document.getElementById('ult-pct').textContent = ultPct >= 100 ? 'READY' : `${ultPct}%`;
  document.getElementById('ult-name').textContent = player.hero.ult.short;
  document.getElementById('slot-ult').classList.toggle('ult-ready', ultPct >= 100);

  // Ammo
  document.getElementById('hud-ammo').textContent = player.reloadTimer > 0 ? 'RLD' : player.ammo;
  document.getElementById('hud-ammo-max').textContent = `/${player.hero.ammo}`;

  // Banner
  const bannerEl = document.getElementById('hud-banner');
  if (state.bannerTimer > 0) {
    bannerEl.textContent = state.bannerText;
    bannerEl.classList.remove('hidden');
  } else {
    bannerEl.classList.add('hidden');
  }

  // Respawn Overlay
  const respawnEl = document.getElementById('respawn-overlay');
  if (!player.alive) {
    respawnEl.classList.remove('hidden');
    document.getElementById('respawn-killer').textContent = `Eliminated by ${player.lastKillerName}`;
    document.getElementById('respawn-seconds').textContent = Math.max(0, player.respawnTimer).toFixed(1);
  } else {
    respawnEl.classList.add('hidden');
  }

  // Kill Feed
  const kfEl = document.getElementById('kill-feed');
  kfEl.innerHTML = state.killFeed
    .map(k => `<div class="kill-item"><span class="${k.killerTeam}">${k.killerName}</span> ✕ <span class="${k.victimTeam}">${k.victimName}</span></div>`)
    .join('');

  renderMinimap(minimapCanvas, state);
}

function updateScoreboard() {
  const makeRows = (team) => {
    const header = `<tr><th>HERO</th><th>E</th><th>D</th><th>DMG</th></tr>`;
    const rows = state.actors
      .filter(a => a.team === team)
      .map(a => `<tr class="${a.isPlayer ? 'is-player' : ''}"><td>${a.isPlayer ? '★ ' : ''}${a.hero.name}</td><td>${a.elims}</td><td>${a.deaths}</td><td>${Math.round(a.damageDealt)}</td></tr>`)
      .join('');
    return header + rows;
  };
  document.getElementById('sb-blue-table').innerHTML = makeRows('blue');
  document.getElementById('sb-red-table').innerHTML = makeRows('red');
}

// --- MAIN LOOP ---
startMenuDemo(state);
updateMenuFeaturedHero();
updateModeLabel();
showScreen('menu');

let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  // Update world mouse coordinates
  const wPos = screenToWorld(state.mouse.sx, state.mouse.sy, state.camera, window.innerWidth, window.innerHeight);
  state.mouse.wx = wPos.x;
  state.mouse.wy = wPos.y;

  stepGame(state, dt);
  renderGame(ctx, state, window.innerWidth, window.innerHeight);

  if (state.modeState === 'playing') {
    updateHUD();
  }

  // Animate hero portraits in menus
  if (screens.menu.classList.contains('active')) {
    drawHeroPortrait(menuPreviewCanvas, getHeroById(state.selectedHeroId), state.time);
  }
  if (screens.heroes.classList.contains('active')) {
    drawHeroPortrait(detailHeroCanvas, getHeroById(state.selectedHeroId), state.time);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
