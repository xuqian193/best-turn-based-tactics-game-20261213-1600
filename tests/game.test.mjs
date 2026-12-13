// Headless rule tests: maps are well-formed, movement respects terrain,
// forecasts match resolved damage, skills fire, the tide floods, the enemy
// AI telegraphs real intent, and full auto-played battles end with a winner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, COLS, ROWS } from '../game/src/config.js';
import { newBattle, turnOrder, heroesAlive, foesAlive, unitAt } from '../game/src/state.js';
import { movementRange, attackTilesFrom, targetsFrom, forecast, attack, heal, applyTide, tideTilesNext, finishRound, checkEnd, moveUnit, undoMove } from '../game/src/rules.js';
import { planFoe, enemyIntents, takeFoeTurn, demoHeroTurn } from '../game/src/ai.js';
import { stageScene } from '../game/src/scenes.js';

test('all three maps are 11x8 with five heroes and a real enemy force', () => {
  MAPS.forEach((map, i) => {
    assert.equal(map.rows.length, ROWS);
    map.rows.forEach(row => assert.equal(row.length, COLS, row));
    const s = newBattle(i, 7);
    assert.equal(heroesAlive(s).length, 5);
    assert.ok(foesAlive(s).length >= 6, `map ${i} foes`);
    for (const u of s.units) assert.ok(s.terrain[u.y][u.x] !== '~' && s.terrain[u.y][u.x] !== '#', `${u.name} on passable tile`);
    const seen = new Set(s.units.map(u => `${u.x},${u.y}`));
    assert.equal(seen.size, s.units.length, 'no stacked units');
  });
  assert.ok(newBattle(2, 7).units.some(u => u.key === 'boss'), 'boss on map 3');
});

test('movement range respects terrain costs, water and enemy bodies', () => {
  const s = newBattle(0, 7);
  const knight = s.units.find(u => u.key === 'knight');
  const range = movementRange(s, knight);
  assert.ok(range.size > 8, 'knight can move');
  for (const key of range.keys()) {
    const [x, y] = key.split(',').map(Number);
    assert.ok(s.terrain[y][x] !== '~' && s.terrain[y][x] !== '#');
    assert.ok(range.get(key).cost <= knight.move);
  }
  const before = { x: knight.x, y: knight.y };
  const dest = [...range.keys()].map(k => k.split(',').map(Number)).find(([x, y]) => x !== knight.x || y !== knight.y);
  assert.ok(moveUnit(s, knight, dest[0], dest[1]));
  assert.ok(undoMove(s));
  assert.deepEqual({ x: knight.x, y: knight.y }, before);
});

test('attack range ring matches weapon min/max', () => {
  const s = newBattle(0, 7);
  const archer = s.units.find(u => u.key === 'archer');
  const tiles = attackTilesFrom(archer, 5, 4);
  for (const t of tiles) {
    const d = Math.abs(t.x - 5) + Math.abs(t.y - 4);
    assert.ok(d >= 2 && d <= 3);
  }
  assert.ok(!tiles.some(t => t.x === 5 && t.y === 4), 'archer cannot shoot point blank');
});

test('forecast damage is the damage dealt, counter included', () => {
  const s = newBattle(0, 7);
  const knight = s.units.find(u => u.key === 'knight');
  const imp = s.units.find(u => u.key === 'imp');
  knight.x = 5; knight.y = 4; imp.x = 6; imp.y = 4; // ruin tile under imp
  const f = forecast(s, knight, imp);
  const hpBefore = imp.hp, knightHp = knight.hp;
  attack(s, knight, imp);
  assert.equal(imp.hp, hpBefore - f.damage);
  assert.equal(knight.hp, knightHp - f.counter);
  assert.ok(f.notes.some(n => n.includes('ruin')), 'terrain defense explained');
});

test('mage Cinderburst splashes neighbours, spear Undertow drags, cleric mends', () => {
  const s = newBattle(1, 7);
  const mage = s.units.find(u => u.key === 'mage');
  const brute = s.units.find(u => u.key === 'brute');
  const imp = s.units.find(u => u.key === 'imp');
  mage.x = 6; mage.y = 4; brute.x = 7; brute.y = 4; imp.x = 7; imp.y = 3;
  const impHp = imp.hp;
  attack(s, mage, brute);
  assert.ok(imp.hp < impHp, 'splash hit the neighbour');

  const s2 = newBattle(0, 7);
  const spear = s2.units.find(u => u.key === 'spear');
  const foe = s2.units.find(u => u.key === 'imp');
  spear.x = 4; spear.y = 4; foe.x = 6; foe.y = 4;
  attack(s2, spear, foe);
  assert.equal(foe.x, 5, 'dragged one tile toward Tova');

  const cleric = s2.units.find(u => u.key === 'cleric');
  const knight = s2.units.find(u => u.key === 'knight');
  knight.hp = 10;
  assert.equal(heal(s2, cleric, knight), 12);
  assert.equal(knight.hp, 22);
});

test('turn order is heroes then foes by speed, and the tide floods ring by ring', () => {
  const s = newBattle(2, 7);
  const order = turnOrder(s);
  // ribbon tells the truth: heroes first, then foes fastest-first
  assert.ok(order.slice(0, 5).every(u => u.side === 'hero'));
  assert.ok(order.slice(5).every(u => u.side === 'foe'));
  for (let i = 6; i < order.length; i++) assert.ok(order[i - 1].speed >= order[i].speed);
  assert.equal(order[0].key, 'spear', 'fastest hero leads the ribbon');
  const warn = tideTilesNext(s);
  assert.ok(warn.length > 0);
  const flooded = applyTide(s);
  assert.equal(flooded, warn.length);
  for (const { x, y } of warn) assert.equal(s.terrain[y][x], '~');
  assert.equal(s.tideRing, 1);
});

test('enemy intent telegraphs a reachable victim with honest damage', () => {
  const { state } = stageScene('cover', 20261213);
  const intents = enemyIntents(state);
  assert.ok(intents.length >= 3);
  const attacks = intents.filter(i => i.kind === 'attack');
  assert.ok(attacks.length >= 1, 'at least one foe means to strike');
  const dests = new Set();
  for (const intent of attacks) {
    assert.equal(intent.target.side, 'hero');
    assert.ok(intent.damage > 0);
    const dest = `${intent.destX},${intent.destY}`;
    assert.ok(!dests.has(dest), 'no two foes promise the same tile');
    dests.add(dest);
  }
});

test('screenshot stages are legal battle states', () => {
  for (const name of ['cover', 'strike', 'tide', 'victory']) {
    const { state } = stageScene(name, 20261213);
    const seen = new Set();
    for (const u of state.units.filter(u => u.alive)) {
      assert.ok(state.terrain[u.y][u.x] !== '~' && state.terrain[u.y][u.x] !== '#', `${name}: ${u.name} on ${state.terrain[u.y][u.x]}`);
      const key = `${u.x},${u.y}`;
      assert.ok(!seen.has(key), `${name}: stacked at ${key}`);
      seen.add(key);
    }
  }
  assert.equal(stageScene('victory', 1).state.phase, 'campaign-won');
  assert.equal(stageScene('tide', 1).state.tideRing, 1);
});

function autoBattle(mapIndex, seed, order = null) {
  const s = newBattle(mapIndex, seed);
  for (let round = 0; round < 40; round++) {
    const heroes = heroesAlive(s);
    if (order) heroes.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    for (const hero of heroes) {
      if (!hero.alive || hero.acted) continue;
      const result = demoHeroTurn(s, hero);
      if (result.heal) heal(s, hero, result.heal);
      hero.acted = true;
      if (checkEnd(s) !== 'hero' && s.phase !== 'hero') break;
    }
    if (s.phase === 'won' || s.phase === 'campaign-won' || s.phase === 'lost') break;
    s.phase = 'foe';
    for (const foe of foesAlive(s).sort((a, b) => b.speed - a.speed)) takeFoeTurn(s, foe);
    if (s.phase === 'won' || s.phase === 'campaign-won' || s.phase === 'lost') break;
    finishRound(s);
    if (s.phase === 'won' || s.phase === 'campaign-won' || s.phase === 'lost') break;
  }
  return s;
}

test('one move per activation, and undo never stacks units', () => {
  const s = newBattle(0, 7);
  const knight = s.units.find(u => u.key === 'knight');
  assert.ok(moveUnit(s, knight, knight.x + 2, knight.y));
  assert.equal(moveUnit(s, knight, knight.x + 2, knight.y), false, 'second move refused');
  assert.ok(undoMove(s));
  assert.ok(moveUnit(s, knight, knight.x + 1, knight.y), 'can move again after undo');
});

test('killing Captain Rustwake wins map 3 even with foes standing', () => {
  const s = newBattle(2, 7);
  const boss = s.units.find(u => u.key === 'boss');
  boss.hp = 1;
  const knight = s.units.find(u => u.key === 'knight');
  knight.x = boss.x - 1; knight.y = boss.y;
  attack(s, knight, boss);
  assert.equal(s.phase, 'campaign-won');
});

test('auto-played battles always end, and heroes can win every map', () => {
  for (let map = 0; map < 3; map++) {
    let heroWins = 0, foeWins = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = autoBattle(map, seed * 131 + map);
      assert.ok(['won', 'campaign-won', 'lost'].includes(s.phase), `map ${map} seed ${seed} ended (${s.phase}, round ${s.round})`);
      if (s.phase === 'lost') foeWins++; else heroWins++;
    }
    console.log(`map ${map + 1}: heroes ${heroWins}/12, foes ${foeWins}/12`);
    if (map < 2) assert.ok(heroWins >= 3, `map ${map + 1} is winnable (${heroWins}/12)`);
  }
  // Map 3 is the boss wall: the greedy demo brain only wins with good
  // activation order (a human also reads intent arrows and carries HP in).
  const keys = ['knight', 'archer', 'mage', 'spear', 'cleric'];
  let bossWins = 0;
  for (let i = 0; i < 10; i++) {
    const order = keys.map((_, j) => keys[(j + i) % 5]);
    if (i >= 5) order.reverse();
    if (autoBattle(2, 42, order).phase === 'campaign-won') bossWins++;
  }
  console.log(`map 3 boss wins by activation order: ${bossWins}/10`);
  assert.ok(bossWins >= 2, `map 3 is winnable with good order (${bossWins}/10)`);
});

test('forecast never promises a counter that cannot happen', () => {
  const s = newBattle(0, 7);
  const archer = s.units.find(u => u.key === 'archer');
  const imp = s.units.find(u => u.key === 'imp');
  archer.x = 4; archer.y = 2; imp.x = 7; imp.y = 2; imp.hp = 5;
  const f = forecast(s, archer, imp);
  assert.ok(f.lethal);
  assert.equal(f.counter, 0, 'a routed foe does not counter');
  // Undertow drags a ranged foe inside its minimum range: no counter
  const s2 = newBattle(0, 7);
  const spear = s2.units.find(u => u.key === 'spear');
  const sling = s2.units.find(u => u.key === 'sling');
  spear.x = 4; spear.y = 4; sling.x = 6; sling.y = 4;
  assert.equal(forecast(s2, spear, sling).counter, 0, 'dragged point-blank, the slinger cannot shoot back');
});

test('the tide takes the core, so no battle can stall forever', () => {
  const s = newBattle(0, 7);
  for (let i = 0; i < 4; i++) applyTide(s);
  assert.equal(s.tideRing, 4);
  assert.ok(['won', 'lost', 'campaign-won'].includes(s.phase), `core flood ended the battle (${s.phase})`);
});

test('screenshot scenes keep their numbers honest', () => {
  for (const name of ['cover', 'strike', 'tide', 'victory']) {
    const { state } = stageScene(name, 20261213);
    const foesTotal = state.units.filter(u => u.side === 'foe').length;
    assert.equal(state.kills, foesTotal - foesAlive(state).length, `${name}: kills match routed foes`);
    // round and flooded rings agree: rings flood at rounds 4, 7, 10
    const expectedRings = Math.max(0, Math.floor((state.round - 1) / 3));
    assert.equal(state.tideRing, expectedRings, `${name}: round ${state.round} vs tideRing ${state.tideRing}`);
    for (const u of state.units.filter(u => u.alive)) {
      assert.ok(state.terrain[u.y][u.x] !== '~', `${name}: ${u.name} not standing in the sea`);
    }
  }
});
