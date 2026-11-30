// Island generation for Ember Isle: one fixed-seed island with a beach ring,
// grassy interior, forest patches, a pond, and scattered gatherables.
// Tile ids: 0 water, 1 sand, 2 grass, 3 deep grass (forest floor).
import { makeRng, hash2 } from './rng.js';

export const TILE = 36;
export const WORLD_TILES = 72;
export const WORLD_PX = WORLD_TILES * TILE;

export const T = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3 };

export function createWorld(seed) {
  const rng = makeRng(seed);
  const cx = WORLD_TILES / 2;
  const cy = WORLD_TILES / 2;
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);
  const shade = new Float32Array(WORLD_TILES * WORLD_TILES);

  for (let y = 0; y < WORLD_TILES; y++) {
    for (let x = 0; x < WORLD_TILES; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      // Wobbly coastline: the island edge breathes with a couple of sine waves.
      const wobble = 0.10 * Math.sin(x * 0.31 + seed) + 0.07 * Math.sin(y * 0.43 + 1.7);
      const d = dist + wobble;
      let t;
      if (d > 0.97) t = T.WATER;
      else if (d > 0.86) t = T.SAND;
      else if (hash2(x, y, seed + 5) < 0.30 && d < 0.78) t = T.FOREST;
      else t = T.GRASS;
      tiles[y * WORLD_TILES + x] = t;
      shade[y * WORLD_TILES + x] = hash2(x, y, seed + 11);
    }
  }

  // A small pond, off-centre, for looks and for the "water" the wolves avoid.
  const pondX = Math.floor(cx + 14);
  const pondY = Math.floor(cy - 12);
  for (let y = pondY - 4; y <= pondY + 4; y++) {
    for (let x = pondX - 5; x <= pondX + 5; x++) {
      const dd = Math.hypot((x - pondX) / 5, (y - pondY) / 4);
      if (dd < 1) tiles[y * WORLD_TILES + x] = T.WATER;
    }
  }

  const objects = [];
  const isLand = (x, y) => {
    if (x < 1 || y < 1 || x >= WORLD_TILES - 1 || y >= WORLD_TILES - 1) return false;
    const t = tiles[y * WORLD_TILES + x];
    return t === T.GRASS || t === T.FOREST;
  };
  const farFromSpawn = (x, y) => Math.hypot(x - cx, y - cy) > 4;

  // Trees cluster in the forest; rocks and berry bushes spread everywhere.
  for (let y = 2; y < WORLD_TILES - 2; y++) {
    for (let x = 2; x < WORLD_TILES - 2; x++) {
      if (!isLand(x, y) || !farFromSpawn(x, y)) continue;
      const t = tiles[y * WORLD_TILES + x];
      const r = rng.next();
      if (t === T.FOREST && r < 0.34) {
        objects.push(makeTree(x, y, rng));
      } else if (t === T.GRASS && r < 0.05) {
        objects.push(makeTree(x, y, rng));
      } else if (r >= 0.34 && r < 0.375) {
        objects.push({ kind: 'rock', x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, hp: 3, maxHp: 3, seed: rng.next() });
      } else if (r >= 0.375 && r < 0.41) {
        objects.push({ kind: 'berry', x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, hp: 2, maxHp: 2, berries: 3, seed: rng.next() });
      } else if (r >= 0.41 && r < 0.425) {
        objects.push({ kind: 'mushroom', x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, hp: 1, maxHp: 1, seed: rng.next() });
      }
    }
  }

  // Clear a small camp clearing around the spawn so the player is not boxed in.
  const spawn = { x: cx * TILE, y: cy * TILE };
  for (let i = objects.length - 1; i >= 0; i--) {
    if (Math.hypot(objects[i].x - spawn.x, objects[i].y - spawn.y) < 90) objects.splice(i, 1);
  }

  return {
    seed,
    tiles,
    shade,
    objects,
    structures: [], // campfires and torches the player builds: {kind, x, y, lit}
    spawn,
    time: 0, // seconds since the run started; drives the day/night cycle
    day: 1,
    rain: 0, // 0..1 rain strength, changes with the weather roll
    rainTimer: 40,
  };
}

function makeTree(tx, ty, rng) {
  const pine = rng.chance(0.55);
  return {
    kind: 'tree',
    pine,
    x: tx * TILE + TILE / 2 + rng.range(-8, 8),
    y: ty * TILE + TILE / 2 + rng.range(-8, 8),
    hp: 3,
    maxHp: 3,
    seed: rng.next(),
  };
}

export function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return T.WATER;
  return world.tiles[ty * WORLD_TILES + tx];
}

export function isWalkable(world, px, py) {
  const t = tileAt(world, px, py);
  if (t === T.WATER) return false;
  // Trees and rocks block movement; bushes and mushrooms do not.
  for (const o of world.objects) {
    if ((o.kind === 'tree' || o.kind === 'rock') && Math.hypot(o.x - px, o.y - py) < 20) return false;
  }
  return true;
}

// Nearest gatherable object within reach of a point, or null.
export function nearestGatherable(world, px, py, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const o of world.objects) {
    if (o.hp <= 0) continue;
    const d = Math.hypot(o.x - px, o.y - py);
    if (d < bestD) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

export function nearestCampfire(world, px, py, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - px, s.y - py);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}
