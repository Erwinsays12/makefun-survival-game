// Ember Isle — entry point. Boots the canvas, runs the game loop, owns the
// day/night cycle, the camera, and the title / play / pause / end states.
// The game is fully playable with keyboard and mouse, offline, from static files.

import { createWorld, TILE, WORLD_PX, nearestGatherable } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlayer, updatePlayer, eatBerry, eatMeat, craft, RECIPES } from './player.js';
import { createWolves, spawnWolf, wolvesWanted, updateWolves, playerAttack } from './creatures.js';
import { createCrafting, toggleCrafting, craftingKeys } from './crafting.js';
import { makeRng } from './rng.js';
import { drawGame, dayPhaseName } from './render.js';

// A full day lasts 150 seconds: dawn, day, dusk, then a long dangerous night.
const DAY_LENGTH = 150;
const WIN_DAY = 6; // surviving through day 5 (reaching day 6) wins the game

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const G = {
  screen: { w: 1280, h: 720 },
  cam: { x: 0, y: 0 },
  state: 'title',
  world: null,
  player: null,
  wolves: createWolves(),
  crafting: createCrafting(),
  input: createInput(canvas),
  audio: createAudio(),
  rng: makeRng(20261130),
  light: 1,
  dayFrac: 0,
  particles: [],
  floaters: [],
  toast: '',
  toastLife: 0,
  objective: '',
  pendingGatherClick: false,
  spawnTimer: 0,
  elapsed: 0,
};

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  G.screen.w = window.innerWidth;
  G.screen.h = window.innerHeight;
  canvas.width = Math.floor(G.screen.w * dpr);
  canvas.height = Math.floor(G.screen.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function newGame() {
  G.world = createWorld(20261130);
  G.player = createPlayer(G.world.spawn);
  G.wolves = createWolves();
  G.crafting = createCrafting();
  G.particles = [];
  G.floaters = [];
  G.light = 1;
  G.dayFrac = 0;
  G.spawnTimer = 0;
  G.toast = '';
  G.toastLife = 0;
  G.objective = 'Gather wood and stone — build a campfire before nightfall';
  G.state = 'playing';
  updateCamera(0);
}

function updateCamera(dt) {
  const p = G.player;
  const tx = Math.max(0, Math.min(WORLD_PX - G.screen.w, p.x - G.screen.w / 2));
  const ty = Math.max(0, Math.min(WORLD_PX - G.screen.h, p.y - G.screen.h / 2));
  // Ease the camera toward the player instead of snapping.
  const k = dt > 0 ? 1 - Math.pow(0.001, dt) : 1;
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
}

function say(text, seconds) {
  G.toast = text;
  G.toastLife = seconds || 3.5;
}

function addFloater(x, y, text, color) {
  G.floaters.push({ x, y, text, color: color || '#fff', life: 1.4, maxLife: 1.4 });
}

function burst(x, y, color, n) {
  for (let i = 0; i < (n || 8); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 90;
    G.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 3 + Math.random() * 3,
      color,
    });
  }
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev === 'chop') G.audio.chop();
    else if (ev === 'hurt') {
      G.audio.hurt();
      burst(G.player.x, G.player.y, '#ff5d6c', 10);
    } else if (ev === 'howl') G.audio.howl();
    else if (ev === 'wolfHit') G.audio.wolfHit();
    else if (ev === 'harvested') G.audio.pickup();
    else if (ev === 'starving') say('You are starving — eat berries (Q) or meat (F)');
    else if (ev === 'freezing') say('You are freezing — get to a campfire!');
    else if (ev.startsWith('gather:')) {
      const [, item, amount, x, y] = ev.split(':');
      G.audio.pickup();
      burst(Number(x), Number(y), '#ffd34d', 6);
      addFloater(Number(x), Number(y) - 24, `+${amount} ${item}`, '#ffe9a8');
    } else if (ev.startsWith('wolfdown:')) {
      const [, x, y] = ev.split(':');
      G.audio.wolfDie();
      burst(Number(x), Number(y), '#8d8d94', 14);
      addFloater(Number(x), Number(y) - 28, '+1 meat', '#ffb3a0');
      say('Wolf driven off! It dropped meat.');
    }
  }
}

function update(dt) {
  const world = G.world;
  world.time += dt;
  G.elapsed += dt;
  if (G.toastLife > 0) G.toastLife -= dt;

  // Day/night cycle and weather.
  G.dayFrac = (world.time % DAY_LENGTH) / DAY_LENGTH;
  const f = G.dayFrac;
  if (f < 0.12) G.light = 0.55 + (f / 0.12) * 0.45; // dawn
  else if (f < 0.5) G.light = 1; // day
  else if (f < 0.62) G.light = 1 - ((f - 0.5) / 0.12) * 0.75; // dusk
  else G.light = 0.25; // night
  world.day = 1 + Math.floor(world.time / DAY_LENGTH);
  if (world.day >= WIN_DAY && G.state === 'playing') {
    G.state = 'won';
    G.audio.victory();
    return;
  }

  // Weather: occasional rain, more likely at night.
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.rainTimer = 25 + Math.random() * 35;
    const night = G.light < 0.5;
    world.rain = Math.random() < (night ? 0.45 : 0.2) ? 0.4 + Math.random() * 0.6 : 0;
  }
  if (world.rain > 0) world.rain = Math.max(0, world.rain - dt * 0.01);

  // Wolf spawning after dusk.
  if (G.light < 0.5) {
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0 && G.wolves.length < wolvesWanted(G)) {
      G.spawnTimer = 6 + Math.random() * 6;
      if (spawnWolf(G, G.rng)) G.audio.howl();
    }
  }

  // Player actions.
  const input = G.input;
  if (input.consumePress('c')) toggleCrafting(G);
  if (input.consumePress('m')) {
    const muted = G.audio.toggleMute();
    say(muted ? 'Sound muted' : 'Sound on');
  }
  if (G.crafting.open) {
    const recipeId = craftingKeys(G);
    if (recipeId) {
      const made = craft(G, recipeId);
      if (made) {
        G.audio.craft();
        say(`${made.name} crafted!`);
        burst(G.player.x, G.player.y - 10, '#8dff9e', 8);
      } else G.audio.denied();
    }
  } else {
    for (const r of RECIPES) {
      if (input.consumePress(r.key)) {
        const made = craft(G, r.id);
        if (made) {
          G.audio.craft();
          say(`${made.name} crafted!`);
          burst(G.player.x, G.player.y - 10, '#8dff9e', 8);
        } else {
          G.audio.denied();
          say(`Need ${Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ')} for ${r.name}`);
        }
      }
    }
  }
  if (input.consumePress('q')) {
    if (eatBerry(G)) {
      G.audio.eat();
      addFloater(G.player.x, G.player.y - 30, '+22 hunger', '#8dff9e');
    } else {
      G.audio.denied();
      say('No berries — gather them from berry bushes');
    }
  }
  if (input.consumePress('f')) {
    if (eatMeat(G)) {
      G.audio.eat();
      addFloater(G.player.x, G.player.y - 30, '+34 hunger', '#8dff9e');
    } else {
      G.audio.denied();
      say('No meat — drive off a wolf to get some');
    }
  }

  // Click: attack toward the mouse, or start gathering a nearby resource.
  if (input.consumeClick()) {
    const p = G.player;
    const wx = input.mouseX + G.cam.x;
    const wy = input.mouseY + G.cam.y;
    const near = nearestGatherable(world, wx, wy, 70);
    const dPlayer = Math.hypot(wx - p.x, wy - p.y);
    if (near && dPlayer < 90) {
      G.pendingGatherClick = true;
    } else {
      p.faceX = wx - p.x;
      p.faceY = wy - p.y;
      const len = Math.hypot(p.faceX, p.faceY) || 1;
      p.faceX /= len;
      p.faceY /= len;
      handleEvents(playerAttack(G));
    }
  }
  if (input.consumePress(' ')) {
    handleEvents(playerAttack(G));
  }

  handleEvents(updatePlayer(G, dt));
  handleEvents(updateWolves(G, dt, G.rng));

  // Objective line follows progress.
  const p = G.player;
  const hasFire = world.structures.some((s) => s.kind === 'campfire');
  if (!hasFire) G.objective = 'Gather wood and stone — build a campfire before nightfall';
  else if (!p.hasSpear) G.objective = 'Craft a spear (3) — wolves hunt at night';
  else if (world.day < 5) G.objective = `Survive the nights — day ${world.day} of 5 · keep fed and warm`;
  else G.objective = 'Last night! Stay by the fire until dawn';

  // Campfire crackle when close.
  const nearFire = world.structures.some(
    (s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 220,
  );
  if (nearFire) G.audio.startCrackle();
  else G.audio.stopCrackle();

  // Particles and floaters.
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const pt = G.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
    if (pt.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const fl = G.floaters[i];
    fl.life -= dt;
    fl.y -= 26 * dt;
    if (fl.life <= 0) G.floaters.splice(i, 1);
  }

  updateCamera(dt);

  if (p.health <= 0 && G.state === 'playing') {
    G.state = 'dead';
    G.audio.stopCrackle();
    G.audio.gameOver();
  }

  const phase = dayPhaseName(G);
  statusEl.textContent = `Ember Isle, day ${world.day}, ${phase}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}.`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const input = G.input;

  if (G.state === 'title') {
    if (input.anyKey || input.consumeClick()) {
      G.audio.unlock();
      newGame();
    }
  } else if (G.state === 'playing') {
    if (input.consumePress('p') || input.consumePress('escape')) {
      G.state = 'paused';
    } else {
      update(dt);
    }
  } else if (G.state === 'paused') {
    if (input.consumePress('p') || input.consumePress('escape')) G.state = 'playing';
  } else if (G.state === 'dead' || G.state === 'won') {
    if (input.consumePress('r')) newGame();
    // Let the world keep breathing behind the end screen.
    if (G.world) {
      G.world.time += dt;
      G.dayFrac = (G.world.time % DAY_LENGTH) / DAY_LENGTH;
    }
  }

  if (G.world) drawGame(ctx, G);
  else {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, G.screen.w, G.screen.h);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// A tiny debug handle used only to stage screenshots: set the time of day,
// grant resources, or drop the player somewhere. It changes nothing about
// how the game plays.
window.__ember = {
  state: G,
  setDayFrac(f) {
    if (!G.world) return;
    G.world.time = Math.floor(G.world.time / DAY_LENGTH) * DAY_LENGTH + f * DAY_LENGTH;
  },
  setDay(d) {
    if (!G.world) return;
    G.world.time = (d - 1) * DAY_LENGTH + G.dayFrac * DAY_LENGTH;
  },
  give(items) {
    if (!G.player) return;
    for (const [k, v] of Object.entries(items)) G.player.inv[k] = (G.player.inv[k] || 0) + v;
  },
  teleport(x, y) {
    if (!G.player) return;
    G.player.x = x;
    G.player.y = y;
    updateCamera(0);
  },
  spawnWolves(n) {
    if (!G.world) return;
    for (let i = 0; i < (n || 1); i++) spawnWolf(G, G.rng);
  },
  start() {
    if (G.state === 'title') newGame();
  },
};

requestAnimationFrame(frame);
