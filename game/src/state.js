// Battle state: one plain object the rules mutate and the renderer reads.
// No DOM here, so Node tests can play whole battles headlessly.
import { COLS, ROWS, HEROES, FOES, MAPS, TERRAIN } from './config.js';
import { makeRng } from './random.js';

let nextId = 1;
export function makeUnit(template, side, x, y) {
  return {
    id: nextId++, key: template.key, name: template.name, title: template.title || template.skill,
    side, x, y, hp: template.hp, maxHp: template.hp, atk: template.atk, def: template.def,
    move: template.move, range: [...template.range], speed: template.speed,
    skill: template.skill, skillText: template.skillText || '', color: template.color,
    accent: template.accent, acted: false, moved: false, alive: true, flash: 0, lunge: 0,
  };
}

export function newBattle(mapIndex = 0, seed = 20261213, carryHp = null) {
  const map = MAPS[mapIndex];
  const terrain = [];
  const units = [];
  let heroIdx = 0;
  for (let y = 0; y < ROWS; y++) {
    terrain.push([]);
    const row = map.rows[y].padEnd(COLS, '~').slice(0, COLS);
    for (let x = 0; x < COLS; x++) {
      let ch = row[x];
      if (ch === 'H') {
        const hero = makeUnit(HEROES[heroIdx], 'hero', x, y);
        if (carryHp && carryHp[hero.key]) hero.hp = Math.max(1, Math.min(hero.maxHp, carryHp[hero.key]));
        units.push(hero); heroIdx++; ch = '.';
      } else if (map.foes[ch]) {
        units.push(makeUnit(FOES[map.foes[ch]], 'foe', x, y)); ch = '.';
      }
      terrain[y].push(TERRAIN[ch] ? ch : '.');
    }
  }
  for (const f of map.extraFoes || []) units.push(makeUnit(FOES[f.key], 'foe', f.x, f.y));
  const state = {
    mapIndex, map, terrain, units, seed, rng: makeRng(seed + mapIndex * 7919),
    round: 1, phase: 'hero', // hero | foe | won | lost | campaign-won
    selectedId: null, cursor: { x: 2, y: 3 }, hover: null,
    log: ['The tide is coming. Hold the light.'],
    floaters: [], effects: [], tideRing: 0, tideWarned: false,
    kills: 0, losses: 0, damageDealt: 0, healsDone: 0, startedRound: 1,
    banner: null, undoStack: [], muted: false, time: 0,
  };
  state.selectedId = units.find(u => u.side === 'hero')?.id ?? null;
  return state;
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const tileAt = (state, x, y) => (inBounds(x, y) ? state.terrain[y][x] : '~');
export const terrainAt = (state, x, y) => TERRAIN[tileAt(state, x, y)];
export const unitAt = (state, x, y) => state.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const byId = (state, id) => state.units.find(u => u.id === id) || null;
export const heroesAlive = state => state.units.filter(u => u.alive && u.side === 'hero');
export const foesAlive = state => state.units.filter(u => u.alive && u.side === 'foe');
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// The turn order ribbon: heroes first (the player commands them in any
// order; Tab walks them fastest-first), then foes fastest-first — the
// exact order the enemy phase executes in. Acted units are dimmed.
export function turnOrder(state) {
  return state.units.filter(u => u.alive)
    .sort((a, b) => (a.side === b.side ? b.speed - a.speed || a.id - b.id : a.side === 'hero' ? -1 : 1));
}

export function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}
export function addFloater(state, x, y, text, color, big = false) {
  state.floaters.push({ x, y, text, color, big, born: state.time, life: 1.5 });
}
