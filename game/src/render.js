// All drawing for Ember Isle: the island, its creatures and structures, the
// day/night light, weather, the HUD, and the title / pause / end screens.
// The game is drawn with plain canvas shapes — every sprite is original code.

import { TILE, WORLD_TILES, T } from './world.js';
import { RECIPES } from './player.js';
import { recipeLines } from './crafting.js';

const TILE_COLORS = {
  [T.WATER]: ['#1d4e6b', '#1a4a66', '#20608a'],
  [T.SAND]: ['#d9c184', '#d3b978', '#e0c98f'],
  [T.GRASS]: ['#5d8a3c', '#557f38', '#649244'],
  [T.FOREST]: ['#4a7031', '#456a2e', '#4f7836'],
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, G) {
  const { w, h } = G.screen;
  ctx.clearRect(0, 0, w, h);
  const cam = G.cam;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTiles(ctx, G);
  drawStructures(ctx, G);
  drawObjects(ctx, G);
  drawWolves(ctx, G);
  drawPlayer(ctx, G);
  drawParticles(ctx, G);
  drawFloaters(ctx, G);
  ctx.restore();
  drawWeather(ctx, G);
  drawLighting(ctx, G);
  drawHUD(ctx, G);
  drawOverlays(ctx, G);
}

function drawTiles(ctx, G) {
  const world = G.world;
  const cam = G.cam;
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.x + G.screen.w) / TILE) + 1);
  const y1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.y + G.screen.h) / TILE) + 1);
  const t = G.world.time;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const id = world.tiles[y * WORLD_TILES + x];
      const sh = world.shade[y * WORLD_TILES + x];
      const palette = TILE_COLORS[id];
      ctx.fillStyle = palette[Math.floor(sh * palette.length) % palette.length];
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      if (id === T.WATER) {
        // Slow travelling shimmer on the water.
        const wave = Math.sin((x * 0.7 + y * 0.9 + t * 1.3) * 1.2) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(140, 200, 235, ${0.05 + wave * 0.10})`;
        ctx.fillRect(x * TILE + 4, y * TILE + 8 + wave * 6, TILE - 8, 3);
      } else if (id === T.GRASS || id === T.FOREST) {
        // Grass tufts, placed by the tile hash so they never move.
        ctx.strokeStyle = 'rgba(30, 60, 20, 0.35)';
        ctx.lineWidth = 1;
        const gx = x * TILE + 8 + sh * 20;
        const gy = y * TILE + 10 + ((sh * 7) % 1) * 16;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 2, gy - 5);
        ctx.moveTo(gx + 3, gy);
        ctx.lineTo(gx + 5, gy - 6);
        ctx.stroke();
      }
      if (id === T.SAND) {
        ctx.fillStyle = 'rgba(120, 90, 40, 0.25)';
        ctx.fillRect(x * TILE + ((sh * 31) % 28), y * TILE + ((sh * 17) % 28), 2, 2);
      }
    }
  }
}

function drawObjects(ctx, G) {
  // Painter's order: sort by y so nearer things overlap farther ones.
  const list = [...G.world.objects].sort((a, b) => a.y - b.y);
  for (const o of list) {
    if (o.x < G.cam.x - 60 || o.x > G.cam.x + G.screen.w + 60) continue;
    if (o.y < G.cam.y - 60 || o.y > G.cam.y + G.screen.h + 60) continue;
    if (o.kind === 'tree') drawTree(ctx, o, G);
    else if (o.kind === 'rock') drawRock(ctx, o, G);
    else if (o.kind === 'berry') drawBerryBush(ctx, o, G);
    else if (o.kind === 'mushroom') drawMushroom(ctx, o, G);
    if (o.hp < o.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(o.x - 14, o.y - 34, 28, 4);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(o.x - 14, o.y - 34, 28 * (o.hp / o.maxHp), 4);
    }
  }
}

function drawTree(ctx, o, G) {
  const sway = Math.sin(G.world.time * 1.1 + o.seed * 12) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(o.x + 4, o.y + 8, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(o.x - 3, o.y - 6, 6, 14);
  if (o.pine) {
    ctx.fillStyle = '#2e6b34';
    for (let i = 0; i < 3; i++) {
      const wdt = 26 - i * 7;
      const yy = o.y - 8 - i * 13;
      ctx.beginPath();
      ctx.moveTo(o.x - wdt / 2 + sway * (i * 0.3), yy + 10);
      ctx.lineTo(o.x + sway * (i * 0.3), yy - 12);
      ctx.lineTo(o.x + wdt / 2 + sway * (i * 0.3), yy + 10);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d2e';
    ctx.beginPath();
    ctx.arc(o.x - 10 + sway, o.y - 16, 12, 0, Math.PI * 2);
    ctx.arc(o.x + 10 + sway, o.y - 16, 12, 0, Math.PI * 2);
    ctx.arc(o.x + sway, o.y - 26, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d9b3a';
    ctx.beginPath();
    ctx.arc(o.x - 4 + sway, o.y - 22, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, o) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(o.x + 3, o.y + 6, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(o.x - 14, o.y + 6);
  ctx.lineTo(o.x - 10, o.y - 10);
  ctx.lineTo(o.x + 2, o.y - 15);
  ctx.lineTo(o.x + 14, o.y - 4);
  ctx.lineTo(o.x + 12, o.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(o.x - 10, o.y - 10);
  ctx.lineTo(o.x + 2, o.y - 15);
  ctx.lineTo(o.x + 6, o.y - 6);
  ctx.lineTo(o.x - 4, o.y - 4);
  ctx.closePath();
  ctx.fill();
}

function drawBerryBush(ctx, o, G) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(o.x, o.y + 7, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath();
  ctx.arc(o.x - 8, o.y - 2, 9, 0, Math.PI * 2);
  ctx.arc(o.x + 8, o.y - 2, 9, 0, Math.PI * 2);
  ctx.arc(o.x, o.y - 9, 10, 0, Math.PI * 2);
  ctx.fill();
  const berries = o.berries ?? 3;
  ctx.fillStyle = '#c0395e';
  const spots = [[-8, -6], [4, -12], [9, -3], [-2, -2], [0, -14]];
  for (let i = 0; i < Math.min(berries, spots.length); i++) {
    ctx.beginPath();
    ctx.arc(o.x + spots[i][0], o.y + spots[i][1], 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  void G;
}

function drawMushroom(ctx, o) {
  ctx.fillStyle = '#e8e0c8';
  ctx.fillRect(o.x - 2, o.y - 6, 4, 8);
  ctx.fillStyle = '#c65a3a';
  ctx.beginPath();
  ctx.arc(o.x, o.y - 6, 7, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.arc(o.x - 3, o.y - 9, 1.4, 0, Math.PI * 2);
  ctx.arc(o.x + 3, o.y - 10, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawStructures(ctx, G) {
  for (const s of G.world.structures) {
    if (s.kind !== 'campfire') continue;
    const flick = Math.sin(G.world.time * 9 + s.x) * 2 + Math.sin(G.world.time * 13.7) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 10, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 9, s.y + 3);
    ctx.lineTo(s.x + 9, s.y - 3);
    ctx.moveTo(s.x + 9, s.y + 3);
    ctx.lineTo(s.x - 9, s.y - 3);
    ctx.stroke();
    // Flame.
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(s.x - 7, s.y + 2);
    ctx.quadraticCurveTo(s.x - 9, s.y - 12 + flick, s.x + flick * 0.4, s.y - 20 + flick);
    ctx.quadraticCurveTo(s.x + 9, s.y - 12 + flick, s.x + 7, s.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(s.x - 4, s.y + 2);
    ctx.quadraticCurveTo(s.x - 4, s.y - 8, s.x, s.y - 13 + flick * 0.5);
    ctx.quadraticCurveTo(s.x + 4, s.y - 8, s.x + 4, s.y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWolves(ctx, G) {
  for (const w of G.wolves) {
    const flash = w.hurtFlash > 0;
    const run = Math.sin(G.world.time * 12 + w.seed * 20) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 10, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = G.player.x >= w.x ? 1 : -1;
    ctx.fillStyle = flash ? '#e8e8e8' : '#5a5a66';
    // Body, head, ears, tail, legs.
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w.x + dir * 16, w.y - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + dir * 12, w.y - 11);
    ctx.lineTo(w.x + dir * 15, w.y - 18);
    ctx.lineTo(w.x + dir * 19, w.y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x - dir * 16, w.y - 2);
    ctx.quadraticCurveTo(w.x - dir * 28, w.y - 10, w.x - dir * 26, w.y + 2 - run);
    ctx.quadraticCurveTo(w.x - dir * 20, w.y + 4, w.x - dir * 16, w.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#e8e8e8' : '#5a5a66';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x - 10, w.y + 8);
    ctx.lineTo(w.x - 10 + run, w.y + 14);
    ctx.moveTo(w.x + 10, w.y + 8);
    ctx.lineTo(w.x + 10 - run, w.y + 14);
    ctx.stroke();
    // Snout and glowing eyes.
    ctx.fillStyle = '#3c3c46';
    ctx.beginPath();
    ctx.arc(w.x + dir * 24, w.y - 3, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d3a';
    ctx.beginPath();
    ctx.arc(w.x + dir * 16, w.y - 6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 14, w.y - 24, 28, 4);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(w.x - 14, w.y - 24, 28 * (w.hp / w.maxHp), 4);
    }
  }
}

function drawPlayer(ctx, G) {
  const p = G.player;
  const bob = p.moving ? Math.sin(p.walkCycle) * 2 : 0;
  if (p.hurtFlash > 0 && Math.floor(G.world.time * 14) % 2 === 0) return; // blink while hurt
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spear swing arc.
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.32;
    const a0 = p.swingAngle - 1.0 + prog * 2.0;
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.hasSpear ? 62 : 40, a0 - 0.4, a0 + 0.4);
    ctx.stroke();
  }

  const legSwing = p.moving ? Math.sin(p.walkCycle) * 5 : 0;
  ctx.strokeStyle = '#3a2c1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x - 4, p.y + 2);
  ctx.lineTo(p.x - 4 + legSwing, p.y + 13);
  ctx.moveTo(p.x + 4, p.y + 2);
  ctx.lineTo(p.x + 4 - legSwing, p.y + 13);
  ctx.stroke();

  // Tunic, head, hair, arms. The survivor wears a teal tunic and a red bandana.
  ctx.fillStyle = '#2e8b7a';
  rr(ctx, p.x - 9, p.y - 12 + bob * 0.3, 18, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 18 + bob * 0.3, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 20 + bob * 0.3, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(p.x - 9, p.y - 24 + bob * 0.3, 18, 3);
  ctx.fillStyle = '#2e2e2e';
  ctx.beginPath();
  ctx.arc(p.x - 3.5, p.y - 18 + bob * 0.3, 1.4, 0, Math.PI * 2);
  ctx.arc(p.x + 3.5, p.y - 18 + bob * 0.3, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Held item: torch glows in hand at night, spear points where you face.
  if (p.hasTorch && p.torchLit) {
    const hx = p.x + p.faceX * 14;
    const hy = p.y + p.faceY * 10;
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 4);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#ffb13a';
    ctx.beginPath();
    ctx.arc(hx, hy - 3, 5 + Math.sin(G.world.time * 11) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.hasSpear) {
    const hx = p.x + p.faceX * 16;
    const hy = p.y - 4 + p.faceY * 12;
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - p.faceX * 10, p.y - 4 - p.faceY * 8);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + p.faceX * 9 - p.faceY * 3, hy + p.faceY * 9 + p.faceX * 3);
    ctx.lineTo(hx + p.faceX * 9 + p.faceY * 3, hy + p.faceY * 9 - p.faceX * 3);
    ctx.closePath();
    ctx.fill();
  }

  // Gathering progress ring over the target.
  if (p.gatherTarget && p.gatherProgress > 0) {
    const t = p.gatherTarget;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 26, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 26, 11, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, G) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px system-ui, sans-serif';
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color || '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, G) {
  const rain = G.world.rain;
  if (rain <= 0.02) return;
  const { w, h } = G.screen;
  ctx.strokeStyle = `rgba(170, 200, 230, ${0.25 * rain})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90 * rain; i++) {
    const x = ((i * 137.5 + G.world.time * 320) % (w + 40)) - 20;
    const y = ((i * 89.3 + G.world.time * 620) % (h + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 12);
  }
  ctx.stroke();
}

function drawLighting(ctx, G) {
  const { w, h } = G.screen;
  const light = G.light; // 1 = full day, 0 = deep night
  if (light >= 0.97) return;
  const darkness = (1 - light) * 0.72;
  // The darkness lives on its own offscreen canvas: holes are punched out
  // of the dark layer only, never out of the game drawn underneath.
  if (!G._lightCanvas) G._lightCanvas = document.createElement('canvas');
  const lc = G._lightCanvas;
  if (lc.width !== w || lc.height !== h) {
    lc.width = w;
    lc.height = h;
  }
  const lctx = lc.getContext('2d');
  lctx.clearRect(0, 0, w, h);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8, 10, 30, ${darkness})`;
  lctx.fillRect(0, 0, w, h);
  // Cut warm pools of light around the player, fires and the torch.
  lctx.globalCompositeOperation = 'destination-out';
  const p = G.player;
  const px = p.x - G.cam.x;
  const py = p.y - G.cam.y;
  const baseR = p.torchLit ? 190 : 130;
  radialHole(lctx, px, py, baseR);
  for (const s of G.world.structures) {
    if (s.kind !== 'campfire') continue;
    radialHole(lctx, s.x - G.cam.x, s.y - G.cam.y, 190 + Math.sin(G.world.time * 7 + s.x) * 12);
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lc, 0, 0);
  // Moon glow at the top corner at night.
  if (light < 0.5) {
    ctx.fillStyle = `rgba(240, 240, 210, ${0.85 * (1 - light * 1.6)})`;
    ctx.beginPath();
    ctx.arc(w - 90, 70, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200, 200, 170, 0.5)';
    ctx.beginPath();
    ctx.arc(w - 98, 64, 5, 0, Math.PI * 2);
    ctx.arc(w - 82, 76, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function radialHole(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x + 1, y + 1, Math.max(h - 2, (w - 2) * frac), h - 2, (h - 2) / 2);
    ctx.fill();
  }
}

function drawHUD(ctx, G) {
  if (G.state !== 'playing' && G.state !== 'paused') return;
  const { w, h } = G.screen;
  const p = G.player;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Top-left vitals panel.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  rr(ctx, 14, 12, 238, 96, 10);
  ctx.fill();
  // Hearts.
  for (let i = 0; i < 5; i++) {
    const filled = p.health > i * 20;
    const half = !filled && p.health > i * 20 - 10;
    drawHeart(ctx, 32 + i * 26, 34, filled ? '#ff5d6c' : half ? '#b04a55' : 'rgba(255,255,255,0.25)');
  }
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.ceil(p.health)} HP`, 164, 38);
  ctx.fillStyle = '#ffd34d';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('HUNGER', 24, 62);
  bar(ctx, 84, 52, 150, 10, p.hunger / p.maxHunger, '#ff9f43');
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('WARMTH', 24, 84);
  bar(ctx, 84, 74, 150, 10, p.warmth / p.maxWarmth, '#ff7b54');
  if (p.warmth < 30 && G.light < 0.45) {
    ctx.fillStyle = '#7fd4ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('❄ You are freezing — find fire!', 24, 100 - 4 + 0);
  }

  // Top-centre day + clock dial.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  rr(ctx, w / 2 - 110, 12, 220, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const phase = dayPhaseName(G);
  ctx.fillText(`Day ${G.world.day} — ${phase}`, w / 2, 32);
  drawClockDial(ctx, w / 2, 44, G);
  ctx.textAlign = 'left';

  // Objective line under the clock.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(G.objective, w / 2, 72);
  ctx.textAlign = 'left';

  // Inventory bar, bottom centre.
  const items = [
    { key: 'wood', label: 'Wood', color: '#a9713f' },
    { key: 'stone', label: 'Stone', color: '#9a9aa2' },
    { key: 'berry', label: 'Berries', color: '#c0395e' },
    { key: 'fiber', label: 'Fiber', color: '#c9b458' },
    { key: 'meat', label: 'Meat', color: '#d97b6c' },
  ];
  const bw = 74;
  const totalW = items.length * bw + (items.length - 1) * 8;
  let bx = (w - totalW) / 2;
  const by = h - 52;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (const it of items) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
    rr(ctx, bx, by, bw, 38, 8);
    ctx.fill();
    ctx.fillStyle = it.color;
    ctx.beginPath();
    ctx.arc(bx + 14, by + 19, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(`${it.label} ${p.inv[it.key] || 0}`, bx + 24, by + 23);
    bx += bw + 8;
  }

  // Crafting hints, bottom-left.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
  rr(ctx, 14, h - 108, 250, 94, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('Craft  [C] panel', 24, h - 88);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const lines = recipeLines(p);
  lines.forEach((r, i) => {
    ctx.fillStyle = r.affordable ? '#8dff9e' : 'rgba(255,255,255,0.75)';
    ctx.fillText(`[${r.key}] ${r.name} — ${r.cost}`, 24, h - 70 + i * 16);
  });

  // Controls reminder, bottom-right.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
  rr(ctx, w - 264, h - 88, 250, 74, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD move · E gather · Click attack', w - 254, h - 66);
  ctx.fillText('Q eat berry · F eat meat · P pause', w - 254, h - 48);
  ctx.fillText('M mute · Survive 5 days to win', w - 254, h - 30);

  // Toast message.
  if (G.toast && G.toastLife > 0) {
    ctx.globalAlpha = Math.min(1, G.toastLife);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 14, 20, 0.7)';
    const tw = ctx.measureText(G.toast).width + 28;
    rr(ctx, w / 2 - tw / 2, 92, tw, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(G.toast, w / 2, 112);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Crafting panel overlay.
  if (G.crafting.open) drawCraftingPanel(ctx, G);
}

function drawHeart(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + 6);
  ctx.bezierCurveTo(x - 9, y - 2, x - 5, y - 9, x, y - 4);
  ctx.bezierCurveTo(x + 5, y - 9, x + 9, y - 2, x, y + 6);
  ctx.fill();
}

function drawClockDial(ctx, cx, cy, G) {
  const dayFrac = G.dayFrac; // 0..1 across the whole day/night cycle
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + dayFrac * Math.PI * 2;
  ctx.strokeStyle = G.light > 0.5 ? '#ffd34d' : '#9db8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6);
  ctx.stroke();
  ctx.fillStyle = G.light > 0.5 ? '#ffd34d' : '#9db8ff';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function dayPhaseName(G) {
  const f = G.dayFrac;
  if (f < 0.12) return 'Dawn';
  if (f < 0.5) return 'Day';
  if (f < 0.62) return 'Dusk';
  return 'Night';
}

function drawCraftingPanel(ctx, G) {
  const { w, h } = G.screen;
  ctx.fillStyle = 'rgba(5, 8, 14, 0.72)';
  ctx.fillRect(0, 0, w, h);
  const pw = 460;
  const ph = 300;
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  ctx.fillStyle = '#141a26';
  rr(ctx, px, py, pw, ph, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  rr(ctx, px, py, pw, ph, 14);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Crafting', w / 2, py + 36);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Up / Down to choose, Enter to craft, C to close', w / 2, py + 58);
  const lines = recipeLines(G.player);
  ctx.textAlign = 'left';
  lines.forEach((r, i) => {
    const y = py + 92 + i * 48;
    if (G.crafting.selected === i) {
      ctx.fillStyle = 'rgba(255, 211, 77, 0.18)';
      rr(ctx, px + 16, y - 24, pw - 32, 40, 8);
      ctx.fill();
    }
    ctx.fillStyle = r.affordable ? '#8dff9e' : '#ff9d9d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, px + 28, y);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${r.cost}  —  ${r.hint}`, px + 28, y + 18);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Wood from trees · Stone from rocks · Berries from bushes · Fiber from mushrooms', w / 2, py + ph - 18);
  ctx.textAlign = 'left';
}

function overlayBox(ctx, G, title, lines, accent) {
  const { w, h } = G.screen;
  ctx.fillStyle = 'rgba(5, 8, 14, 0.78)';
  ctx.fillRect(0, 0, w, h);
  const pw = 620;
  const ph = 130 + lines.length * 30;
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  ctx.fillStyle = '#141a26';
  rr(ctx, px, py, pw, ph, 16);
  ctx.fill();
  ctx.strokeStyle = accent || 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  rr(ctx, px, py, pw, ph, 16);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, w / 2, py + 62);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  lines.forEach((ln, i) => ctx.fillText(ln, w / 2, py + 102 + i * 30));
  ctx.textAlign = 'left';
}

function drawOverlays(ctx, G) {
  const p = G.player;
  if (G.state === 'title') {
    overlayBox(ctx, G, 'EMBER ISLE', [
      'You wake on a wild island with nothing but your hands.',
      'Gather wood, stone and berries. Build a campfire before dark.',
      'Wolves hunt at night. Survive 5 days to win.',
      '',
      'WASD move · E gather · Click / Space attack · Q eat · C craft',
      'Click or press any key to begin',
    ], '#ff9f43');
  } else if (G.state === 'paused') {
    overlayBox(ctx, G, 'PAUSED', ['The island waits for you.', 'Press P to keep surviving'], '#7fd4ff');
  } else if (G.state === 'dead') {
    overlayBox(ctx, G, 'THE ISLE CLAIMS YOU', [
      `You survived ${G.world.day - 1} day${G.world.day - 1 === 1 ? '' : 's'} · ${p.kills} ${p.kills === 1 ? 'wolf' : 'wolves'} driven off · ${p.gathered} things gathered`,
      'Press R to try again',
    ], '#ff5d6c');
  } else if (G.state === 'won') {
    overlayBox(ctx, G, 'YOU SURVIVED!', [
      `Five dawns on Ember Isle — ${p.kills} ${p.kills === 1 ? 'wolf' : 'wolves'} driven off, ${p.crafted} things crafted.`,
      'The rescue boat saw your fire. You go home a survivor.',
      'Press R to play again',
    ], '#8dff9e');
  }
}
