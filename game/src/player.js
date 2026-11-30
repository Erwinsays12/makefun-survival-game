// The survivor: movement, gathering, eating, warmth, hunger and health.
// Inventory is a plain object of resource counts shown in the HUD bar.
import { isWalkable, nearestGatherable, nearestCampfire } from './world.js';

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, key: '1', hint: 'light + warmth, scares wolves' },
  { id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, key: '2', hint: 'light in your hand at night' },
  { id: 'spear', name: 'Spear', cost: { wood: 3, stone: 2 }, key: '3', hint: 'fight back: click to strike' },
  { id: 'bandage', name: 'Bandage', cost: { fiber: 2 }, key: '4', hint: 'heal 25 health' },
];

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    r: 14,
    speed: 165,
    faceX: 0,
    faceY: 1,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    warmth: 100,
    maxWarmth: 100,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    hasSpear: false,
    hasTorch: false,
    torchLit: false,
    swing: 0, // attack animation timer, seconds remaining
    swingAngle: 0,
    gatherTarget: null,
    gatherProgress: 0,
    hurtFlash: 0,
    walkCycle: 0,
    moving: false,
    kills: 0,
    gathered: 0,
    crafted: 0,
  };
}

export function addItem(player, item, n) {
  player.inv[item] = (player.inv[item] || 0) + n;
}

export function canAfford(player, cost) {
  return Object.entries(cost).every(([k, v]) => (player.inv[k] || 0) >= v);
}

export function payCost(player, cost) {
  for (const [k, v] of Object.entries(cost)) player.inv[k] -= v;
}

// One simulation step for the player. Returns event strings the main loop
// turns into sounds and floating text.
export function updatePlayer(G, dt) {
  const p = G.player;
  const events = [];
  const input = G.input;

  // Movement, blocked by water, trees and rocks.
  const { x: ax, y: ay } = input.axis();
  p.moving = ax !== 0 || ay !== 0;
  if (p.moving) {
    p.faceX = ax;
    p.faceY = ay;
    p.walkCycle += dt * 10;
    const nx = p.x + ax * p.speed * dt;
    const ny = p.y + ay * p.speed * dt;
    if (isWalkable(G.world, nx, p.y)) p.x = nx;
    if (isWalkable(G.world, p.x, ny)) p.y = ny;
  }

  // Hunger drains slowly; starving drains health.
  p.hunger = Math.max(0, p.hunger - dt * 0.55);
  if (p.hunger <= 0) {
    p.health = Math.max(0, p.health - dt * 1.6);
    if (Math.random() < dt * 0.2) events.push('starving');
  } else if (p.hunger > 60 && p.health < p.maxHealth) {
    p.health = Math.min(p.maxHealth, p.health + dt * 0.8);
  }

  // Warmth: at night it falls unless the player is near fire or holds a torch.
  const night = G.light < 0.45;
  const nearFire = nearestCampfire(G.world, p.x, p.y, 170) !== null;
  if (night) {
    if (nearFire) p.warmth = Math.min(p.maxWarmth, p.warmth + dt * 14);
    else if (p.hasTorch && p.torchLit) p.warmth = Math.max(0, p.warmth - dt * 1.2);
    else p.warmth = Math.max(0, p.warmth - dt * 3.2);
    if (p.warmth <= 0) {
      p.health = Math.max(0, p.health - dt * 2.2);
      if (Math.random() < dt * 0.2) events.push('freezing');
    }
  } else {
    p.warmth = Math.min(p.maxWarmth, p.warmth + dt * 6);
  }

  // Torch lights itself at dusk and goes out at dawn.
  p.torchLit = p.hasTorch && night;

  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // Gathering: hold E (or click a resource) near it to work it down.
  const target = nearestGatherable(G.world, p.x, p.y, 64);
  if (target && (input.keys.has('e') || G.pendingGatherClick)) {
    G.pendingGatherClick = false;
    if (p.gatherTarget !== target) {
      p.gatherTarget = target;
      p.gatherProgress = 0;
    }
    p.gatherProgress += dt / 0.7;
    if (Math.random() < dt * 8) events.push('chop');
    if (p.gatherProgress >= 1) {
      p.gatherProgress = 0;
      p.gatherTarget = null;
      target.hp -= 1;
      const yieldOf = { tree: 'wood', rock: 'stone', berry: 'berry', mushroom: 'fiber' };
      const item = yieldOf[target.kind];
      const amount = target.kind === 'berry' ? 2 : 1;
      addItem(p, item, amount);
      p.gathered += amount;
      events.push(`gather:${item}:${amount}:${target.x}:${target.y}`);
      if (target.kind === 'berry') {
        target.berries = Math.max(0, (target.berries || 0) - 1);
      }
      if (target.hp <= 0) {
        const idx = G.world.objects.indexOf(target);
        if (idx >= 0) G.world.objects.splice(idx, 1);
        events.push('harvested');
      }
    }
  } else {
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }

  return events;
}

export function eatBerry(G) {
  const p = G.player;
  if ((p.inv.berry || 0) <= 0) return false;
  p.inv.berry -= 1;
  p.hunger = Math.min(p.maxHunger, p.hunger + 22);
  p.health = Math.min(p.maxHealth, p.health + 4);
  return true;
}

export function eatMeat(G) {
  const p = G.player;
  if ((p.inv.meat || 0) <= 0) return false;
  p.inv.meat -= 1;
  p.hunger = Math.min(p.maxHunger, p.hunger + 34);
  return true;
}

export function craft(G, recipeId) {
  const p = G.player;
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canAfford(p, recipe.cost)) return null;
  payCost(p, recipe.cost);
  p.crafted += 1;
  if (recipeId === 'campfire') {
    G.world.structures.push({
      kind: 'campfire',
      x: p.x + p.faceX * 34,
      y: p.y + p.faceY * 34,
      lit: true,
    });
  } else if (recipeId === 'torch') {
    p.hasTorch = true;
  } else if (recipeId === 'spear') {
    p.hasSpear = true;
  } else if (recipeId === 'bandage') {
    p.health = Math.min(p.maxHealth, p.health + 25);
  }
  return recipe;
}
