// Demo scenes: each scene is a real battle state built with the game's
// own rules (units placed, damage dealt through attack(), tide applied),
// frozen at the most readable instant. ?shot=cover|strike|tide|victory
import { newBattle, pushLog } from './state.js';
import { attack, applyTide } from './rules.js';

function place(state, key, x, y, hp = null) {
  const unit = state.units.find(u => u.key === key && u.alive);
  if (unit) { unit.x = x; unit.y = y; if (hp !== null) unit.hp = hp; }
  return unit;
}
function placeNth(state, key, n, x, y, hp = null) {
  const unit = state.units.filter(u => u.key === key)[n];
  if (unit) { unit.x = x; unit.y = y; if (hp !== null) unit.hp = hp; }
  return unit;
}

// Cover: round 3, the lines have met. Wren the archer is selected with her
// blue move tiles and red range ring up, a foe forecast under the cursor,
// enemy intent arrows drawn, damage numbers still in the air.
export function sceneCover(seed) {
  const s = newBattle(0, seed);
  s.round = 3; s.time = 10;
  place(s, 'knight', 5, 4, 24);
  const wren = place(s, 'archer', 4, 2, 20);
  place(s, 'mage', 4, 5, 15);
  place(s, 'spear', 6, 4, 19);
  place(s, 'cleric', 3, 4, 21);
  placeNth(s, 'imp', 0, 7, 2, 9);
  placeNth(s, 'imp', 1, 8, 3, 14);
  placeNth(s, 'imp', 2, 8, 5, 6);
  place(s, 'hound', 7, 5, 11);
  placeNth(s, 'sling', 0, 8, 4, 15);
  placeNth(s, 'sling', 1, 9, 3, 12);
  const routed = s.units.filter(u => u.key === 'imp')[2]; routed.alive = false; routed.hp = 0;
  s.selectedId = wren.id;
  s.kills = 1; s.damageDealt = 47;
  // Tova (fastest hero) has already acted this round — her portrait in
  // the turn-order ribbon is ticked, Wren is NOW.
  s.units.find(u => u.key === 'spear').acted = true;
  pushLog(s, 'Tova drags the Hound in.');
  pushLog(s, 'Wren lines up the shot.');
  // path preview ends two tiles from the imp — inside Wren's 2-3 range
  return { state: s, hover: { x: 7, y: 2 }, screen: 'play', pathTiles: [{ x: 4, y: 2 }, { x: 5, y: 2 }] };
}

// Strike: Solace's Cinderburst lands on a clustered enemy line — splash
// numbers, burst ring, the mage selected with her range ring still showing.
export function sceneStrike(seed) {
  const s = newBattle(1, seed);
  s.round = 3; s.time = 20;
  const bram = place(s, 'knight', 6, 4, 21);
  place(s, 'archer', 4, 2, 14);
  const solace = place(s, 'mage', 6, 3, 18);
  place(s, 'spear', 6, 6, 17);
  place(s, 'cleric', 4, 5, 18);
  const brute = place(s, 'brute', 7, 4, 19);
  placeNth(s, 'imp', 0, 7, 3, 7);
  placeNth(s, 'imp', 1, 9, 5, 14);
  place(s, 'hound', 8, 4, 9);
  place(s, 'sling', 9, 3, 15);
  place(s, 'shaman', 9, 2, 13);
  placeNth(s, 'hound', 1, 9, 6, 12);
  // real attack through the rules so numbers, splash and log are genuine;
  // Solace stays acted (ticked in the ribbon) and Bram is up next, his
  // forecast on the wounded brute — the burst and the next decision in
  // one frame, no repeated strike promised.
  attack(s, solace, brute);
  s.effects.push({ kind: 'burst', x: brute.x, y: brute.y, born: s.time - 0.18, color: '#ff8c00' });
  const routed = s.units.filter(u => u.key === 'imp')[1]; routed.alive = false; routed.hp = 0;
  s.selectedId = bram.id;
  s.kills = 1;
  s.banner = 'CINDERBURST!';
  return { state: s, hover: { x: 7, y: 4 }, screen: 'play', banner: true };
}

// Tide: the boss map after the sea has taken the outer ring, the next ring
// hatched with the warning, Captain Rustwake's harpoon intent on Bram.
export function sceneTide(seed) {
  const s = newBattle(2, seed);
  s.round = 4; s.time = 30;
  applyTide(s); // outer ring floods for real
  s.banner = null; s.floaters = []; s.log = [];
  const bram = place(s, 'knight', 5, 4, 18);
  place(s, 'archer', 4, 2, 12);
  place(s, 'mage', 4, 5, 11);
  place(s, 'spear', 6, 2, 15);
  place(s, 'cleric', 3, 4, 9);
  place(s, 'boss', 7, 4, 25);
  place(s, 'brute', 8, 5, 22);
  placeNth(s, 'imp', 0, 8, 3, 8);
  place(s, 'hound', 8, 2, 10);
  place(s, 'sling', 9, 5, 15);
  place(s, 'shaman', 9, 6, 19);
  placeNth(s, 'hound', 1, 9, 3, 16);
  const routed = s.units.find(u => u.key === 'imp'); routed.alive = false; routed.hp = 0;
  s.selectedId = bram.id;
  s.kills = 1; s.damageDealt = 54; s.healsDone = 20;
  pushLog(s, 'The sea floods ring 1!');
  pushLog(s, 'Tova hits Captain Rustwake for 5.');
  s.banner = 'THE TIDE RISES!';
  return { state: s, hover: { x: 7, y: 4 }, screen: 'play', banner: true };
}

// Victory: campaign won on the boss island, stats card over the held map.
export function sceneVictory(seed) {
  const s = newBattle(2, seed);
  s.round = 9; s.time = 40;
  // round 9 means two rings have flooded (rounds 4 and 7); the heroes
  // stand on the dry core, left of the stats card, all five in frame
  applyTide(s); applyTide(s); s.banner = null; s.floaters = []; s.log = [];
  place(s, 'knight', 3, 3, 14);
  place(s, 'archer', 4, 3, 12);
  place(s, 'mage', 3, 4, 9);
  place(s, 'spear', 4, 4, 16);
  place(s, 'cleric', 5, 4, 15);
  for (const foe of s.units.filter(u => u.side === 'foe')) { foe.alive = false; foe.hp = 0; }
  s.phase = 'campaign-won';
  s.kills = 7; s.damageDealt = 128; s.healsDone = 40; s.losses = 0;
  s.selectedId = s.units.find(u => u.key === 'knight').id;
  pushLog(s, 'Captain Rustwake is routed!');
  pushLog(s, 'The banner still flies.');
  return { state: s, hover: null, screen: 'play' };
}

export function stageScene(name, seed) {
  switch (name) {
    case 'cover': return sceneCover(seed);
    case 'strike': return sceneStrike(seed);
    case 'tide': return sceneTide(seed);
    case 'victory': return sceneVictory(seed);
    default: return null;
  }
}
