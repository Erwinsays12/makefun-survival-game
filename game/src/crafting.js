// The crafting panel for Ember Isle: open/close state, keyboard selection,
// and the affordability summary the HUD draws. The recipes themselves live
// in player.js; this module is only the panel's behaviour.

import { RECIPES, canAfford } from './player.js';

export function createCrafting() {
  return { open: false, selected: 0 };
}

export function toggleCrafting(G) {
  G.crafting.open = !G.crafting.open;
  if (G.crafting.open) G.crafting.selected = 0;
  return G.crafting.open;
}

// Handle one frame of panel keys. Returns a recipe id to craft, or null.
export function craftingKeys(G) {
  const c = G.crafting;
  if (!c.open) return null;
  const input = G.input;
  if (input.consumePress('arrowup') || input.consumePress('w')) {
    c.selected = (c.selected + RECIPES.length - 1) % RECIPES.length;
  }
  if (input.consumePress('arrowdown') || input.consumePress('s')) {
    c.selected = (c.selected + 1) % RECIPES.length;
  }
  if (input.consumePress('enter') || input.consumePress(' ')) {
    return RECIPES[c.selected].id;
  }
  return null;
}

// One line per recipe for the HUD: name, cost text, affordable?
export function recipeLines(player) {
  return RECIPES.map((r) => {
    const cost = Object.entries(r.cost)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    return {
      id: r.id,
      name: r.name,
      key: r.key,
      hint: r.hint,
      cost,
      affordable: canAfford(player, r.cost),
    };
  });
}
