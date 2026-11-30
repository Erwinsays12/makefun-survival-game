// Night wolves for Ember Isle. They spawn at the island's edge after dusk,
// hunt the player by scent, and shy away from a lit campfire's glow.

import { isWalkable } from './world.js';

export function createWolves() {
  return [];
}

export function spawnWolf(G, rng) {
  const p = G.player;
  // Spawn off-screen-ish, on land, at a random bearing from the player.
  for (let tries = 0; tries < 12; tries++) {
    const angle = rng.next() * Math.PI * 2;
    const dist = rng.range(520, 700);
    const x = p.x + Math.cos(angle) * dist;
    const y = p.y + Math.sin(angle) * dist;
    if (isWalkable(G.world, x, y)) {
      G.wolves.push({
        x,
        y,
        r: 15,
        hp: 3,
        maxHp: 3,
        speed: rng.range(95, 125),
        state: 'hunt',
        attackCd: 0,
        hurtFlash: 0,
        howlCd: rng.range(2, 6),
        seed: rng.next(),
      });
      return true;
    }
  }
  return false;
}

// How many wolves the night should hold: the island gets bolder each day.
export function wolvesWanted(G) {
  return Math.min(2 + G.world.day, 7);
}

export function updateWolves(G, dt, rng) {
  const p = G.player;
  const events = [];
  for (let i = G.wolves.length - 1; i >= 0; i--) {
    const w = G.wolves[i];
    if (w.hurtFlash > 0) w.hurtFlash -= dt;
    if (w.attackCd > 0) w.attackCd -= dt;
    if (w.howlCd > 0) {
      w.howlCd -= dt;
      if (w.howlCd <= 0) {
        events.push('howl');
        w.howlCd = rng.range(9, 18);
      }
    }

    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const fire = G.world.structures.find(
      (s) => s.kind === 'campfire' && Math.hypot(s.x - w.x, s.y - w.y) < 130,
    );
    // A wolf will not charge through a campfire's light.
    if (fire && d > 90) {
      const away = Math.atan2(w.y - fire.y, w.x - fire.x);
      w.x += Math.cos(away) * w.speed * 0.6 * dt;
      w.y += Math.sin(away) * w.speed * 0.6 * dt;
      continue;
    }

    if (d > 26) {
      const ang = Math.atan2(p.y - w.y, p.x - w.x);
      // Wolves weave as they close in, so they do not run in a straight line.
      const weave = Math.sin(G.world.time * 2.2 + w.seed * 9) * 0.35;
      const nx = w.x + Math.cos(ang + weave) * w.speed * dt;
      const ny = w.y + Math.sin(ang + weave) * w.speed * dt;
      if (isWalkable(G.world, nx, w.y)) w.x = nx;
      if (isWalkable(G.world, w.x, ny)) w.y = ny;
    } else if (w.attackCd <= 0) {
      w.attackCd = 1.1;
      p.health = Math.max(0, p.health - 12);
      p.hurtFlash = 0.35;
      // Knock the player back from the bite.
      const ang = Math.atan2(p.y - w.y, p.x - w.x);
      p.x += Math.cos(ang) * 18;
      p.y += Math.sin(ang) * 18;
      events.push('hurt');
    }

    if (w.hp <= 0) {
      G.wolves.splice(i, 1);
      p.kills += 1;
      p.inv.meat = (p.inv.meat || 0) + 1;
      events.push(`wolfdown:${w.x}:${w.y}`);
    }
  }

  // Daylight sends the pack back to the treeline.
  if (G.light > 0.6) {
    for (const w of G.wolves) {
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(ang) * w.speed * 1.4 * dt;
      w.y += Math.sin(ang) * w.speed * 1.4 * dt;
    }
    G.wolves = G.wolves.filter((w) => Math.hypot(w.x - p.x, w.y - p.y) < 900);
  }
  return events;
}

// The player's spear swing: hits wolves in an arc in front of the player.
export function playerAttack(G) {
  const p = G.player;
  if (p.swing > 0) return [];
  p.swing = 0.32;
  const reach = p.hasSpear ? 78 : 46;
  const damage = p.hasSpear ? 2 : 1;
  const ang = Math.atan2(p.faceY, p.faceX);
  p.swingAngle = ang;
  const events = [];
  for (const w of G.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > reach + w.r) continue;
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(a - ang);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.1) continue;
    w.hp -= damage;
    w.hurtFlash = 0.25;
    const kb = 26;
    w.x += Math.cos(a) * kb;
    w.y += Math.sin(a) * kb;
    events.push('wolfHit');
  }
  return events;
}
