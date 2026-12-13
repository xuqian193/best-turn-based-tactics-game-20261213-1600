// Enemy AI with visible intent: every foe telegraphs who it means to hit,
// so the player plans against arrows, not surprises. The AI scores every
// reachable tile by damage dealt, kill secured, terrain held and tide risk.
import { movementRange, targetsFrom, forecast, attack, inRange } from './rules.js';
import { heroesAlive, terrainAt, manhattan } from './state.js';

// Best (tile, target) a foe can reach this activation, or a move toward the
// nearest hero when nobody is in range yet.
export function planFoe(state, foe, reserved = null) {
  const range = movementRange(state, foe);
  let best = null;
  for (const key of range.keys()) {
    const [x, y] = key.split(',').map(Number);
    if (reserved && reserved.has(key) && !(x === foe.x && y === foe.y)) continue;
    for (const target of targetsFrom(state, foe, x, y)) {
      const f = forecast(state, foe, target, x, y);
      let score = f.damage * 10 - f.counter * 4 + terrainAt(state, x, y).def * 3;
      if (f.lethal) score += 120;
      if (f.counter >= foe.hp) score -= 200; // never suicide into a counter
      const edgeDist = Math.min(x, y, 10 - x, 7 - y);
      if (edgeDist <= state.tideRing) score -= 60; // do not end where the sea is coming
      if (target.key === 'cleric' || target.key === 'mage') score += 14; // hunt the soft heroes
      if (target.hp <= f.damage + 4) score += 25;
      if (!best || score > best.score) best = { x, y, target, score, damage: f.damage };
    }
  }
  if (best) return { ...best, kind: 'attack' };
  // No shot: advance on the nearest hero, preferring cover and dry land.
  const heroes = heroesAlive(state);
  if (!heroes.length) return { kind: 'wait', x: foe.x, y: foe.y };
  let bestMove = { x: foe.x, y: foe.y, score: -1e9 };
  for (const key of range.keys()) {
    const [x, y] = key.split(',').map(Number);
    if (reserved && reserved.has(key) && !(x === foe.x && y === foe.y)) continue;
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - x) + Math.abs(h.y - y)));
    let score = -nearest * 10 + terrainAt(state, x, y).def * 4;
    const edgeDist = Math.min(x, y, 10 - x, 7 - y);
    if (edgeDist <= state.tideRing) score -= 30; // do not stand where the sea is coming
    if (score > bestMove.score) bestMove = { x, y, score };
  }
  const nearestHero = heroes.reduce((a, b) => (manhattan(foe, a) <= manhattan(foe, b) ? a : b));
  return { kind: 'advance', x: bestMove.x, y: bestMove.y, target: nearestHero, damage: 0 };
}

// Intent arrows for the renderer: foe -> intended victim + forecast damage.
export function enemyIntents(state) {
  // Plan in speed order with destinations reserved, mirroring how the
  // foe phase executes. A foe replans on its own activation, so an arrow
  // is honest intent, not a promise: if an earlier foe kills the target
  // or drags it away, later arrows change with the board.
  const reserved = new Set();
  const foes = state.units.filter(u => u.alive && u.side === 'foe')
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
  const intents = [];
  for (const foe of foes) {
    const plan = planFoe(state, foe, reserved);
    reserved.add(`${plan.x},${plan.y}`);
    if (plan.target) intents.push({ foe, target: plan.target, damage: plan.damage || 0, kind: plan.kind, destX: plan.x, destY: plan.y });
  }
  return intents;
}

export function takeFoeTurn(state, foe) {
  if (!foe.alive || foe.acted) return null;
  const plan = planFoe(state, foe);
  foe.x = plan.x; foe.y = plan.y; foe.moved = true;
  let result = null;
  if (plan.kind === 'attack' && plan.target.alive && inRange(foe, foe.x, foe.y, plan.target)) {
    result = attack(state, foe, plan.target);
  }
  foe.acted = true;
  return result;
}

// Auto-play helper for tests and the demo attract mode: heroes take the
// best shot the same scoring brain would pick, then foes answer.
export function demoHeroTurn(state, hero) {
  const range = movementRange(state, hero);
  let best = null;
  for (const key of range.keys()) {
    const [x, y] = key.split(',').map(Number);
    for (const target of targetsFrom(state, hero, x, y)) {
      const f = forecast(state, hero, target, x, y);
      let score = f.damage * 10 - f.counter * 3 + (f.lethal ? 120 : 0);
      if (target.hp <= f.damage + 5) score += 30; // focus fire finishes foes
      if (target.key === 'boss') score += 35; // killing Rustwake wins map 3
      const edgeDist = Math.min(x, y, 10 - x, 7 - y);
      if (edgeDist <= state.tideRing) score -= 45; // never end a turn where the sea is coming
      score += terrainAt(state, x, y).def * 4;
      if (hero.key === 'mage') score += state.units.filter(u => u.alive && u.side === 'foe' && manhattan(u, target) === 1).length * 18;
      if (!best || score > best.score) best = { x, y, target, score };
    }
  }
  if (hero.key === 'cleric') {
    const hurtAlly = state.units.filter(u => u.alive && u.side === 'hero' && u.hp <= u.maxHp - 6)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurtAlly && (!best || hurtAlly.hp <= 8)) {
      // walk into mend range if needed
      for (const key of range.keys()) {
        const [x, y] = key.split(',').map(Number);
        if (Math.abs(hurtAlly.x - x) + Math.abs(hurtAlly.y - y) <= 2) {
          hero.x = x; hero.y = y; hero.moved = true;
          return { heal: hurtAlly };
        }
      }
    }
  }
  if (best) {
    hero.x = best.x; hero.y = best.y; hero.moved = true;
    attack(state, hero, best.target);
    return { attack: best.target };
  }
  // advance toward nearest foe
  const foes = state.units.filter(u => u.alive && u.side === 'foe');
  if (foes.length) {
    let bestMove = { x: hero.x, y: hero.y, score: -1e9 };
    for (const key of range.keys()) {
      const [x, y] = key.split(',').map(Number);
      const nearest = Math.min(...foes.map(f => Math.abs(f.x - x) + Math.abs(f.y - y)));
      let score = -nearest * 10 + terrainAt(state, x, y).def * 3;
      const edgeDist = Math.min(x, y, 10 - x, 7 - y);
      if (edgeDist <= state.tideRing) score -= 45;
      if (score > bestMove.score) bestMove = { x, y, score };
    }
    hero.x = bestMove.x; hero.y = bestMove.y; hero.moved = true;
  }
  hero.acted = true;
  return { advance: true };
}
