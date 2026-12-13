// LANTERNFALL — a turn-based tactics game where the sea takes a ring of the
// island every few rounds. Five banner-heroes hold a shrinking map against the
// Rustwake host: move on the grid, strike inside your range, read the enemy
// intent arrows, and finish the fight before the tide finishes the island.
export const W = 1280;
export const H = 720;
export const COLS = 11;
export const ROWS = 8;
export const CELL = 76;
export const BOARD_X = 28;
export const BOARD_Y = 86;
export const PANEL_X = 884;
export const PANEL_W = 368;

export const COLORS = {
  ink: '#17263b', paper: '#fff6df', cream: '#f7e8c3', gold: '#ffb703',
  hero: '#1d7fd1', heroDark: '#0d4d86', foe: '#d64541', foeDark: '#8e2320',
  move: '#38b6ff', range: '#ff5964', heal: '#35d07f', tide: '#0e7fb8',
  deep: '#075a8c', sand: '#f2d492', grassA: '#8fce62', grassB: '#7cc254',
  forest: '#4e9b47', hill: '#c9a86a', ruin: '#b8b2a7', panel: '#fff3d6',
  panelEdge: '#8a6d3b', muted: '#6b5b3e',
};

// Terrain: move cost to enter, defense bonus while standing, passable or not.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, pass: true },
  'f': { name: 'Pinewood', cost: 2, def: 2, pass: true },
  'h': { name: 'High ground', cost: 2, def: 1, pass: true, high: true },
  'r': { name: 'Old ruin', cost: 1, def: 3, pass: true },
  's': { name: 'Sandbar', cost: 1, def: 0, pass: true },
  '~': { name: 'Sea', cost: 99, def: 0, pass: false },
  '#': { name: 'Lantern rock', cost: 99, def: 0, pass: false },
};

// Hero classes: every unit card, range ring and forecast reads from here.
export const HEROES = [
  { key: 'knight', name: 'Bram', title: 'Banner Knight', hp: 34, atk: 10, def: 4, move: 4, range: [1, 1], speed: 6, skill: 'Shieldwall', skillText: 'allies beside Bram: -3 dmg', color: '#1d7fd1', accent: '#ffd166' },
  { key: 'archer', name: 'Wren', title: 'Gull Archer', hp: 22, atk: 9, def: 1, move: 5, range: [2, 3], speed: 9, skill: 'High Shot', skillText: '+3 dmg from high ground', color: '#2a9d8f', accent: '#ffe8a3' },
  { key: 'mage', name: 'Solace', title: 'Ember Mage', hp: 20, atk: 11, def: 0, move: 4, range: [1, 2], speed: 7, skill: 'Cinderburst', skillText: 'splash beside target', color: '#9b5de5', accent: '#ffb703' },
  { key: 'spear', name: 'Tova', title: 'Tide Spear', hp: 27, atk: 9, def: 2, move: 6, range: [1, 2], speed: 10, skill: 'Undertow', skillText: 'drags struck foe 1 tile in', color: '#ef476f', accent: '#caf0f8' },
  { key: 'cleric', name: 'Moss', title: 'Lantern Cleric', hp: 24, atk: 6, def: 2, move: 5, range: [1, 2], speed: 8, skill: 'Lantern Mend', skillText: 'heal an ally for 12', color: '#f4a261', accent: '#fff3b0' },
];

export const FOES = {
  imp:    { key: 'imp', name: 'Rust Imp', hp: 16, atk: 5, def: 0, move: 5, range: [1, 1], speed: 8, skill: 'Scrap Claws', color: '#d64541', accent: '#ffd166' },
  hound:  { key: 'hound', name: 'Salt Hound', hp: 18, atk: 6, def: 1, move: 7, range: [1, 1], speed: 11, skill: 'Lunge', color: '#b23a48', accent: '#f2d492' },
  sling:  { key: 'sling', name: 'Shell Slinger', hp: 17, atk: 6, def: 0, move: 4, range: [2, 3], speed: 6, skill: 'Shell Shot', color: '#e76f51', accent: '#caf0f8' },
  brute:  { key: 'brute', name: 'Anchor Brute', hp: 28, atk: 9, def: 3, move: 3, range: [1, 1], speed: 4, skill: 'Anchor Slam', color: '#8e2320', accent: '#ffb703' },
  shaman: { key: 'shaman', name: 'Foam Shaman', hp: 19, atk: 8, def: 1, move: 4, range: [1, 2], speed: 7, skill: 'Foam Bolt', color: '#6a4c93', accent: '#90f1ef' },
  boss:   { key: 'boss', name: 'Captain Rustwake', hp: 30, atk: 10, def: 4, move: 4, range: [1, 2], speed: 6, skill: 'Harpoon Drag', color: '#641220', accent: '#ffd166' },
};

// Three hand-built islands. Letters are terrain; H = hero start (in HEROES
// order), digits/letters in `foes` place the enemy force. The tide floods
// one ring inward every `tideEvery` rounds, starting from the map edge.
export const MAPS = [
  {
    name: 'Map 1 · Gullspit Strand',
    objective: 'Rout the Rustwake raiders',
    tideEvery: 3,
    rows: [
      '~~ss....ss~',
      '~s..ff...s~',
      's.H..rr..f.',
      '..H..##..i.',
      '..H..rr..g.',
      '.H..ff...l.',
      's.H.....s..',
      '~~ss....ss~',
    ],
    foes: { i: 'imp', g: 'hound', l: 'sling' },
    extraFoes: [ { key: 'imp', x: 9, y: 2 }, { key: 'imp', x: 8, y: 5 }, { key: 'sling', x: 10, y: 4 } ],
  },
  {
    name: 'Map 2 · The Drowned Court',
    objective: 'Break the court guard',
    tideEvery: 3,
    rows: [
      '~ss..rr..ss',
      's..ff..ff.s',
      '.H..r##r..i',
      '..H....hh.g',
      '..H.hh....l',
      '.H..r##r..b',
      's.H.ff..ff.',
      '~ss..rr..s~',
    ],
    foes: { i: 'imp', g: 'hound', l: 'sling', b: 'brute' },
    extraFoes: [ { key: 'shaman', x: 9, y: 1 }, { key: 'imp', x: 8, y: 6 }, { key: 'hound', x: 10, y: 6 } ],
  },
  {
    name: 'Map 3 · Rustwake Anchorage',
    objective: 'Defeat Captain Rustwake!',
    tideEvery: 3,
    rows: [
      '~~s.rr..s~~',
      '~s.ff..ff.s',
      's.H..hh...i',
      '..H.r##r..g',
      '..H....hh.B',
      '.H..r##r..l',
      's.H.ff...m.',
      '~~ss....ss~',
    ],
    foes: { i: 'imp', g: 'hound', l: 'sling', m: 'shaman', B: 'boss' },
    extraFoes: [ { key: 'brute', x: 8, y: 6 }, { key: 'hound', x: 10, y: 6 } ],
  },
];

export const CONTROLS = [
  'Click a hero, click a blue tile to move',
  'Click a red-ringed foe to strike · Tab next hero',
  'Arrows/WASD move cursor · Enter confirm · Esc clear',
  'Space end turn · F wait · U undo · M mute · R restart',
];
