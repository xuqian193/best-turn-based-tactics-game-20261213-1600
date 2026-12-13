// LANTERNFALL — hold the last light. Five heroes, three shrinking islands,
// one rising sea. Click a hero, click a blue tile to move, click a red ring
// to strike; read the enemy intent arrows and rout the Rustwake host before
// the tide takes the map. Keyboard: arrows/WASD + Enter, Tab, Space, U, M.
import { W, H } from './config.js';
import { newBattle, byId, unitAt, heroesAlive, foesAlive, turnOrder } from './state.js';
import { movementRange, targetsFrom, healTargetsFrom, moveUnit, undoMove, attack, heal, endHeroPhase, finishRound, checkEnd } from './rules.js';
import { takeFoeTurn } from './ai.js';
import { render, tileFromPixel, BUTTONS } from './render.js';
import { ensureAudio, setMuted, isMuted, sfx, startMusic } from './audio.js';
import { seedFromQuery } from './random.js';
import { stageScene } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const seed = seedFromQuery(location.search);
const shotName = new URLSearchParams(location.search).get('shot');

let state, ui;
function freshUi(screen) {
  return { screen, hover: null, bannerT: 0, foeQueue: [], foeTimer: 0, shot: false,
    confirmEnd: false, confirmRestart: false, armSelfHeal: false };
}
if (shotName) {
  const staged = stageScene(shotName, seed);
  state = staged.state;
  ui = freshUi(staged.screen);
  ui.hover = staged.hover;
  ui.pathTiles = staged.pathTiles || null;
  if (staged.banner) ui.bannerT = 1;
  ui.shot = true;
} else {
  state = newBattle(0, seed);
  ui = freshUi('title');
}

function announce(text) { if (statusEl) statusEl.textContent = text; }
function selected() { return byId(state, state.selectedId); }
function showBanner(text) { state.banner = text; ui.bannerT = 1.6; }

function selectNextHero() {
  const ready = heroesAlive(state).filter(u => !u.acted);
  if (!ready.length) return;
  const order = turnOrder(state).filter(u => u.side === 'hero' && !u.acted);
  const idx = order.findIndex(u => u.id === state.selectedId);
  const next = order[(idx + 1) % order.length] || ready[0];
  state.selectedId = next.id;
  state.cursor = { x: next.x, y: next.y };
  sfx.select();
  announce(`${next.name}, ${next.title}. Move ${next.move}, range ${next.range[0]} to ${next.range[1]}.`);
}

function afterHeroActs() {
  checkEnd(state);
  if (state.phase === 'won' || state.phase === 'campaign-won') { sfx.victory(); return; }
  if (state.phase === 'lost') { sfx.defeat(); return; }
  if (heroesAlive(state).every(u => u.acted)) { beginFoePhase(); return; }
  selectNextHero();
}

function beginFoePhase() {
  endHeroPhase(state);
  showBanner('ENEMY PHASE');
  sfx.turn();
  ui.foeQueue = turnOrder(state).filter(u => u.side === 'foe' && u.alive);
  ui.foeTimer = 0.55;
  announce('Enemy phase. Watch the orange intent arrows.');
}

function stepFoePhase(dt) {
  ui.foeTimer -= dt;
  if (ui.foeTimer > 0) return;
  const foe = ui.foeQueue.shift();
  if (!foe) {
    const before = state.tideRing;
    finishRound(state);
    if (state.tideRing > before) { showBanner('🌊 THE TIDE RISES!'); sfx.tide(); }
    else showBanner(`ROUND ${state.round} — YOUR MOVE`);
    sfx.turn();
    if (state.phase === 'lost') sfx.defeat();
    announce(`Round ${state.round}. Your move.`);
    return;
  }
  if (foe.alive) {
    const hpBefore = heroesAlive(state).reduce((n, u) => n + u.hp, 0);
    takeFoeTurn(state, foe);
    const hpAfter = heroesAlive(state).reduce((n, u) => n + u.hp, 0);
    if (hpAfter < hpBefore) { sfx.sword(); sfx.hurt(); } else sfx.move();
    checkEnd(state);
    if (state.phase === 'lost') { sfx.defeat(); ui.foeQueue = []; }
  }
  ui.foeTimer = 0.62;
}

function heroClick(tile) {
  const unit = selected();
  const clicked = unitAt(state, tile.x, tile.y);
  // Healing outranks selection: clicking a green-ringed ally mends them.
  // Self-mend is the one exception — it takes a deliberate second click,
  // so tapping Moss to select her never eats her turn by accident.
  if (unit && clicked && clicked.side === 'hero' && !unit.acted &&
      healTargetsFrom(state, unit).includes(clicked)) {
    if (clicked.id === unit.id && !ui.armSelfHeal) {
      ui.armSelfHeal = true; sfx.select();
      announce(`${unit.name} is hurt. Click her again to mend herself, or click a green-ringed ally.`);
      return;
    }
    ui.armSelfHeal = false;
    heal(state, unit, clicked); sfx.heal();
    announce(`${unit.name} mends ${clicked.name}.`);
    afterHeroActs();
    return;
  }
  ui.armSelfHeal = false;
  if (clicked && clicked.side === 'hero' && !clicked.acted && clicked.id !== unit?.id) {
    state.selectedId = clicked.id; sfx.select();
    announce(`${clicked.name} selected.`);
    return;
  }
  if (!unit || unit.acted || unit.side !== 'hero') { sfx.denied(); return; }
  if (clicked && clicked.side === 'foe' && targetsFrom(state, unit).includes(clicked)) {
    const wasAlive = clicked.alive;
    attack(state, unit, clicked);
    if (unit.key === 'mage') sfx.ember();
    else if (unit.key === 'archer') sfx.bow();
    else if (unit.key === 'spear') sfx.spear();
    else sfx.sword();
    if (wasAlive && !clicked.alive) sfx.routed();
    announce(`${unit.name} strikes ${clicked.name}.`);
    afterHeroActs();
    return;
  }
  const range = movementRange(state, unit);
  if (!unit.moved && range.has(`${tile.x},${tile.y}`) && (tile.x !== unit.x || tile.y !== unit.y)) {
    moveUnit(state, unit, tile.x, tile.y); sfx.move();
    announce(`${unit.name} moves. ${targetsFrom(state, unit).length} foe(s) in range.`);
    return;
  }
  if (clicked) { state.selectedId = clicked.id; sfx.select(); return; }
  sfx.denied();
}

// Ending the turn with heroes still ready, and restarting the map, both
// take a deliberate second press — one stray Space/R never throws a
// round (or a whole map) away.
function requestEndTurn() {
  const ready = heroesAlive(state).filter(u => !u.acted).length;
  if (ready > 0 && !ui.confirmEnd) {
    ui.confirmEnd = true; sfx.select();
    showBanner(`${ready} HERO${ready > 1 ? 'ES' : ''} READY — END TURN?`);
    announce(`${ready} hero(es) can still act. Press Space or END TURN again to end the turn.`);
    return;
  }
  ui.confirmEnd = false;
  beginFoePhase();
}

function waitSelected() {
  const unit = selected();
  if (unit && unit.side === 'hero' && !unit.acted) {
    unit.acted = true; sfx.select(); afterHeroActs();
  }
}

function nextMapOrRetry() {
  if (state.phase === 'won') {
    const carry = {};
    for (const hero of state.units.filter(u => u.side === 'hero')) {
      carry[hero.key] = hero.alive ? Math.min(hero.maxHp, hero.hp + 12) : Math.ceil(hero.maxHp / 2);
    }
    state = newBattle(state.mapIndex + 1, seed, carry);
    showBanner(state.map.name.toUpperCase());
  } else {
    state = newBattle(state.phase === 'campaign-won' ? 0 : state.mapIndex, seed);
    showBanner(state.map.name.toUpperCase());
  }
  ui.screen = 'play'; ui.foeQueue = [];
  sfx.turn();
}

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
}
function onPointerMove(event) {
  const p = pointerPos(event);
  ui.hover = tileFromPixel(p.x, p.y);
  if (ui.hover) state.cursor = { ...ui.hover };
}
canvas.addEventListener('pointermove', onPointerMove);
function onPointerDown(event) {
  ensureAudio(); startMusic();
  const p = pointerPos(event);
  if (ui.screen === 'title') { ui.screen = 'play'; showBanner('ROUND 1 — YOUR MOVE'); sfx.turn(); return; }
  if (state.phase === 'won' || state.phase === 'campaign-won' || state.phase === 'lost') { nextMapOrRetry(); return; }
  for (const b of BUTTONS) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id === 'end' && state.phase === 'hero') requestEndTurn();
      if (b.id === 'wait' && state.phase === 'hero') waitSelected();
      if (b.id === 'undo' && state.phase === 'hero') { if (undoMove(state)) sfx.move(); else sfx.denied(); }
      return;
    }
  }
  // any board click disarms the end-turn / restart confirmations, so a
  // stray Space or R can never be completed by an unrelated click later
  ui.confirmEnd = false; ui.confirmRestart = false;
  const tile = tileFromPixel(p.x, p.y);
  if (tile && state.phase === 'hero') heroClick(tile);
}
canvas.addEventListener('pointerdown', onPointerDown);

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) event.preventDefault();
  ensureAudio(); startMusic();
  if (key === 'm') { setMuted(!isMuted()); if (!isMuted()) startMusic(); announce(isMuted() ? 'Muted.' : 'Sound on.'); return; }
  if (ui.screen === 'title') {
    if (key === 'enter' || key === ' ') { ui.screen = 'play'; showBanner('ROUND 1 — YOUR MOVE'); sfx.turn(); }
    return;
  }
  if (state.phase === 'won' || state.phase === 'campaign-won' || state.phase === 'lost') {
    if (key === 'enter' || key === ' ') nextMapOrRetry();
    return;
  }
  if (key !== ' ') ui.confirmEnd = false;
  if (key !== 'r') ui.confirmRestart = false;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[key]) {
    const [dx, dy] = moves[key];
    state.cursor.x = Math.max(0, Math.min(10, state.cursor.x + dx));
    state.cursor.y = Math.max(0, Math.min(7, state.cursor.y + dy));
    ui.hover = { ...state.cursor };
    return;
  }
  if (key === 'tab') { selectNextHero(); return; }
  if (key === 'enter') { if (state.phase === 'hero') heroClick({ ...state.cursor }); return; }
  if (key === ' ') { if (state.phase === 'hero') requestEndTurn(); return; }
  if (key === 'u') { if (undoMove(state)) sfx.move(); else sfx.denied(); return; }
  if (key === 'escape') {
    ui.confirmEnd = false; ui.confirmRestart = false; ui.armSelfHeal = false;
    const unit = selected();
    if (unit) { state.cursor = { x: unit.x, y: unit.y }; ui.hover = { x: unit.x, y: unit.y }; }
    announce('Cleared. Tab next hero, F wait, Space end turn.');
    return;
  }
  if (key === 'f') { waitSelected(); return; }
  if (key === 'r') {
    if (!ui.confirmRestart) {
      ui.confirmRestart = true; sfx.select();
      showBanner('RESTART MAP? PRESS R AGAIN');
      announce('Press R again to restart this map.');
      return;
    }
    ui.confirmRestart = false;
    state = newBattle(state.mapIndex, seed); ui.foeQueue = []; showBanner('MAP RESTARTED');
    return;
  }
}
window.addEventListener('keydown', onKeyDown);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!ui.shot) {
    state.time += dt;
    if (ui.bannerT > 0) ui.bannerT -= dt;
    for (const u of state.units) { u.flash = Math.max(0, u.flash - dt * 2.2); u.lunge = Math.max(0, u.lunge - dt * 2.4); }
    state.floaters = state.floaters.filter(f => state.time - f.born < f.life);
    state.effects = state.effects.filter(e => state.time - e.born < 0.8);
    if (state.phase === 'foe' && ui.screen === 'play') stepFoePhase(dt);
  }
  render(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__lanternfall = true;
if (shotName) window.__shotReady = true;
announce('Lanternfall. Click or press Enter to begin. Five heroes hold three islands against the rising tide.');
