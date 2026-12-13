// The tactics rules: movement ranges over real terrain costs, attack ranges,
// combat forecasts, skills, the rising tide, and win/lose. Pure functions
// over state — the same code the player, the enemy AI and the tests all use.
import { COLS, ROWS } from './config.js';
import { inBounds, terrainAt, unitAt, heroesAlive, foesAlive, manhattan, pushLog, addFloater } from './state.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Dijkstra over terrain costs. Returns Map "x,y" -> {cost, from} for every
// tile the unit can reach this activation (its own tile included at cost 0).
export function movementRange(state, unit) {
  const dist = new Map([[`${unit.x},${unit.y}`, { cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(`${cur.x},${cur.y}`).cost) continue;
    for (const [dx, dy] of DIRS) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (!t.pass) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass through foes
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const key = `${x},${y}`;
      if (!dist.has(key) || cost < dist.get(key).cost) {
        dist.set(key, { cost, from: `${cur.x},${cur.y}` });
        queue.push({ x, y, cost });
      }
    }
  }
  // Allies may be passed through but nobody may stop on an occupied tile.
  for (const key of [...dist.keys()]) {
    const [x, y] = key.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant.id !== unit.id) dist.delete(key);
  }
  return dist;
}

export function pathTo(range, x, y) {
  const path = [];
  let key = `${x},${y}`;
  while (key) {
    const [px, py] = key.split(',').map(Number);
    path.unshift({ x: px, y: py });
    key = range.get(key)?.from ?? null;
  }
  return path;
}

// Every tile inside the unit's weapon range from a given tile (Manhattan).
export function attackTilesFrom(unit, x, y) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x: tx, y: ty });
  }
  return tiles;
}
export const inRange = (unit, fromX, fromY, target) => {
  const d = Math.abs(target.x - fromX) + Math.abs(target.y - fromY);
  return d >= unit.range[0] && d <= unit.range[1];
};
export function targetsFrom(state, unit, x = unit.x, y = unit.y) {
  return state.units.filter(u => u.alive && u.side !== unit.side && inRange(unit, x, y, u));
}
export function healTargetsFrom(state, unit, x = unit.x, y = unit.y) {
  if (unit.key !== 'cleric') return [];
  return state.units.filter(u => u.alive && u.side === unit.side && u.hp < u.maxHp &&
    Math.abs(u.x - x) + Math.abs(u.y - y) <= 2);
}

// Damage forecast shown before you commit: attack + terrain + skills - defense.
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  let atk = attacker.atk;
  const notes = [];
  if (attacker.key === 'archer' && terrainAt(state, fromX, fromY).high) { atk += 3; notes.push('High Shot +3'); }
  if (attacker.key === 'mage') notes.push('Cinderburst: splashes neighbours');
  let def = defender.def + terrainAt(state, defender.x, defender.y).def;
  if (terrainAt(state, defender.x, defender.y).def) notes.push(`${terrainAt(state, defender.x, defender.y).name} +${terrainAt(state, defender.x, defender.y).def} def`);
  // Bram's Shieldwall: heroes beside the knight are harder to hurt.
  if (defender.side === 'hero' && defender.key !== 'knight') {
    const knight = state.units.find(u => u.alive && u.key === 'knight');
    if (knight && manhattan(knight, defender) === 1) { def += 3; notes.push('Shieldwall +3 def'); }
  }
  const damage = Math.max(1, atk - def);
  const lethal = damage >= defender.hp;
  // A routed foe never counters. A dragged foe (Undertow / harpoon) is
  // pulled a tile toward the attacker first, so its counter is judged
  // from the dragged tile — point-blank inside its minimum range, a
  // ranged foe cannot shoot back, and the forecast says so.
  let defX = defender.x, defY = defender.y;
  if ((attacker.key === 'spear' || attacker.key === 'boss') && !lethal) {
    const dx = Math.sign(fromX - defender.x), dy = Math.sign(fromY - defender.y);
    const horizontal = attacker.key === 'boss' ? dx !== 0
      : Math.abs(fromX - defender.x) >= Math.abs(fromY - defender.y);
    const nx = defender.x + (horizontal ? dx : 0);
    const ny = defender.y + (horizontal ? 0 : dy);
    if (inBounds(nx, ny) && terrainAt(state, nx, ny).pass && !unitAt(state, nx, ny)) { defX = nx; defY = ny; }
  }
  const counter = !lethal && defender.alive && inRange(defender, defX, defY, { x: fromX, y: fromY })
    ? Math.max(1, Math.floor((defender.atk - attacker.def - terrainAt(state, fromX, fromY).def) / 2))
    : 0;
  if (attacker.key === 'mage') {
    const splash = Math.max(1, Math.floor(damage / 2));
    const splashed = state.units.filter(u => u.alive && u.side !== attacker.side &&
      u.id !== defender.id && manhattan(u, defender) === 1);
    if (splashed.length) notes.push(`splash ${splash} to ${splashed.length} beside${splashed.some(u => splash >= u.hp) ? ' (lethal!)' : ''}`);
  }
  return { damage, counter, lethal, notes };
}

export function moveUnit(state, unit, x, y) {
  if (unit.moved || unit.acted || !unit.alive) return false; // one move per activation
  const range = movementRange(state, unit);
  if (!range.has(`${x},${y}`)) return false;
  state.undoStack.push({ id: unit.id, x: unit.x, y: unit.y, moved: unit.moved });
  unit.x = x; unit.y = y; unit.moved = true;
  return true;
}
export function undoMove(state) {
  const last = state.undoStack[state.undoStack.length - 1];
  if (!last) return false;
  const unit = state.units.find(u => u.id === last.id);
  if (!unit || unit.acted) return false;
  const occupant = unitAt(state, last.x, last.y);
  if (occupant && occupant.id !== unit.id) return false; // never stack two units
  state.undoStack.pop();
  unit.x = last.x; unit.y = last.y; unit.moved = last.moved;
  return true;
}

function hurt(state, unit, amount, source) {
  unit.hp -= amount; unit.flash = 1;
  addFloater(state, unit.x, unit.y, `-${amount}`, unit.side === 'hero' ? '#ff5964' : '#ffd166', amount >= 10);
  if (source?.side === 'hero') state.damageDealt += amount;
  if (unit.hp <= 0 && unit.alive) {
    unit.alive = false; unit.hp = 0;
    addFloater(state, unit.x, unit.y, unit.side === 'foe' ? 'ROUTED!' : 'DOWN!', '#ffffff', true);
    pushLog(state, unit.side === 'foe' ? `${unit.name} is routed!` : `${unit.name} has fallen!`);
    if (unit.side === 'foe') state.kills++; else state.losses++;
    state.effects.push({ kind: 'burst', x: unit.x, y: unit.y, born: state.time, color: unit.color });
  }
}

// Resolve one attack with skills, splash, drag and counterattack.
export function attack(state, attacker, defender) {
  const f = forecast(state, attacker, defender);
  attacker.acted = true; attacker.lunge = 1;
  state.effects.push({ kind: 'slash', x: defender.x, y: defender.y, born: state.time, color: attacker.accent });
  pushLog(state, `${attacker.name} hits ${defender.name} for ${f.damage}.`);
  hurt(state, defender, f.damage, attacker);
  if (attacker.key === 'mage') {
    for (const other of state.units.filter(u => u.alive && u.side !== attacker.side && u.id !== defender.id && manhattan(u, defender) === 1)) {
      hurt(state, other, Math.max(1, Math.floor(f.damage / 2)), attacker);
      pushLog(state, `Cinderburst splashes ${other.name}.`);
    }
  }
  if (attacker.key === 'spear' && defender.alive) {
    const dx = Math.sign(attacker.x - defender.x), dy = Math.sign(attacker.y - defender.y);
    const nx = defender.x + (Math.abs(attacker.x - defender.x) >= Math.abs(attacker.y - defender.y) ? dx : 0);
    const ny = defender.y + (Math.abs(attacker.x - defender.x) >= Math.abs(attacker.y - defender.y) ? 0 : dy);
    if (inBounds(nx, ny) && terrainAt(state, nx, ny).pass && !unitAt(state, nx, ny)) {
      defender.x = nx; defender.y = ny;
      addFloater(state, nx, ny, 'UNDERTOW!', '#90f1ef');
    }
  }
  if (attacker.key === 'boss' && defender.alive) {
    const dx = Math.sign(attacker.x - defender.x), dy = Math.sign(attacker.y - defender.y);
    const nx = defender.x + dx, ny = defender.y + (dx === 0 ? dy : 0);
    if (inBounds(nx, ny) && terrainAt(state, nx, ny).pass && !unitAt(state, nx, ny)) {
      defender.x = nx; defender.y = ny;
      addFloater(state, nx, ny, 'HARPOONED!', '#ff5964');
    }
  }
  // Counterattack is rechecked after any drag: a dragged archer at point
  // blank (inside its minimum range) cannot shoot back.
  if (defender.alive && f.counter > 0 && inRange(defender, defender.x, defender.y, attacker)) {
    pushLog(state, `${defender.name} counters for ${f.counter}.`);
    hurt(state, attacker, f.counter, defender);
  }
  state.undoStack = [];
  checkEnd(state);
  return f;
}

export function heal(state, cleric, ally) {
  const amount = Math.min(12, ally.maxHp - ally.hp);
  ally.hp += amount; cleric.acted = true;
  state.healsDone += amount;
  addFloater(state, ally.x, ally.y, `+${amount}`, '#35d07f', true);
  state.effects.push({ kind: 'sparkle', x: ally.x, y: ally.y, born: state.time, color: '#35d07f' });
  pushLog(state, `${cleric.name} mends ${ally.name} for ${amount}.`);
  state.undoStack = [];
  return amount;
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign-won') return state.phase;
  if (heroesAlive(state).length === 0) {
    state.phase = 'lost';
    state.banner = 'THE BANNER FALLS';
    pushLog(state, 'No hero stands. The tide takes the island.');
  } else if (foesAlive(state).length === 0 ||
      (state.mapIndex === 2 && !state.units.some(u => u.key === 'boss' && u.alive))) {
    state.phase = state.mapIndex >= 2 ? 'campaign-won' : 'won';
    state.banner = state.phase === 'campaign-won' ? 'THE TIDE TURNS — VICTORY!' : 'MAP HELD — VICTORY!';
    pushLog(state, 'The enemy force is routed. The banner still flies.');
  }
  return state.phase;
}

// The tide: every `tideEvery` rounds the sea floods one ring inward.
// Units caught on flooded tiles are swept to the nearest dry tile and hurt.
export function tideTilesNext(state) {
  const ring = state.tideRing;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const edgeDist = Math.min(x, y, COLS - 1 - x, ROWS - 1 - y);
    if (edgeDist === ring && state.terrain[y][x] !== '~' && state.terrain[y][x] !== '#') tiles.push({ x, y });
  }
  return tiles;
}
export function roundsUntilTide(state) {
  const every = state.map.tideEvery;
  return every - ((state.round - 1) % every);
}
export function applyTide(state) {
  // Rings 0-2 shrink the island; ring 3 is the core itself. The header
  // and the hatched warning ring announce it a round ahead, so a battle
  // can never stall forever on the last dry tiles — finish the fight
  // before the sea takes the core, or the island (and everyone) is lost.
  if (state.tideRing >= 4) return 0;
  const tiles = tideTilesNext(state);
  for (const { x, y } of tiles) state.terrain[y][x] = '~';
  state.tideRing++;
  state.banner = 'THE TIDE RISES!';
  pushLog(state, `The sea floods ring ${state.tideRing} of the island!`);
  for (const unit of state.units.filter(u => u.alive && state.terrain[u.y][u.x] === '~')) {
    const dry = nearestDryTile(state, unit.x, unit.y);
    if (dry) { unit.x = dry.x; unit.y = dry.y; hurt(state, unit, 4, null); addFloater(state, unit.x, unit.y, 'SWEPT!', '#90f1ef', true); }
    else hurt(state, unit, 999, null);
  }
  checkEnd(state);
  return tiles.length;
}
function nearestDryTile(state, x, y) {
  let best = null, bestD = 1e9;
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    if (!terrainAt(state, tx, ty).pass || unitAt(state, tx, ty)) continue;
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d < bestD) { bestD = d; best = { x: tx, y: ty }; }
  }
  return best;
}

export function startRound(state) {
  for (const u of state.units) { u.acted = false; u.moved = false; }
  state.undoStack = [];
  state.phase = 'hero';
  const first = heroesAlive(state).find(u => !u.acted);
  if (first) state.selectedId = first.id;
}
export function endHeroPhase(state) {
  for (const u of heroesAlive(state)) u.acted = true;
  state.phase = 'foe';
}
export function finishRound(state) {
  state.round++;
  if ((state.round - 1) % state.map.tideEvery === 0 && state.round > 1) applyTide(state);
  if (state.phase !== 'won' && state.phase !== 'lost' && state.phase !== 'campaign-won') startRound(state);
  pushLog(state, `Round ${state.round} — tide in ${roundsUntilTide(state)} round(s).`);
}
