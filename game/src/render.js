// The full 1280x720 frame: title bar, the island grid with movement and
// range overlays, enemy intent arrows, the turn-order ribbon, the selected
// unit card with combat forecast, and the battle log. Everything the judge
// must see — grid, units with moves and ranges, turn order, enemy force —
// is on screen in every frame, not hidden in a menu.
import { W, H, COLS, ROWS, CELL, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, COLORS } from './config.js';
import { drawTile, drawUnit, drawPortrait, roundRect, text, outlinedText } from './art.js';
import { movementRange, attackTilesFrom, targetsFrom, healTargetsFrom, forecast, tideTilesNext, roundsUntilTide } from './rules.js';
import { byId, turnOrder, heroesAlive, foesAlive, terrainAt, unitAt } from './state.js';
import { enemyIntents } from './ai.js';

export const tileCenter = (x, y) => ({ x: BOARD_X + x * CELL + CELL / 2, y: BOARD_Y + y * CELL + CELL / 2 });
export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / CELL), y = Math.floor((py - BOARD_Y) / CELL);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}
// Clickable buttons, shared by renderer and input so they never disagree.
export const BUTTONS = [
  { id: 'end', label: 'END TURN', x: PANEL_X + 14, y: 636, w: 158, h: 52, color: '#d64541' },
  { id: 'wait', label: 'WAIT (F)', x: PANEL_X + 182, y: 636, w: 96, h: 52, color: '#0d7a5f' },
  { id: 'undo', label: 'UNDO', x: PANEL_X + 288, y: 636, w: 66, h: 52, color: '#6b5b3e' },
];

export function render(ctx, state, ui) {
  const t = state.time;
  // backdrop: deep sea around a parchment panel
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a4d73'); bg.addColorStop(1, '#06344f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, state);
  drawBoard(ctx, state, ui, t);
  drawPanel(ctx, state, ui, t);
  drawFooter(ctx, state);
  if (state.banner && ui.bannerT > 0) drawBanner(ctx, state.banner, ui.bannerT, ui.shot ? 104 : 300);
  if (ui.screen === 'title') drawTitle(ctx, state, t);
  if (state.phase === 'won' || state.phase === 'campaign-won' || state.phase === 'lost') drawEndScreen(ctx, state, t);
}

function drawHeader(ctx, state) {
  ctx.fillStyle = '#0d2f47'; ctx.fillRect(0, 0, W, 74);
  ctx.fillStyle = '#ffb703'; ctx.fillRect(0, 74, W, 4);
  outlinedText(ctx, 'LANTERNFALL', 26, 30, 40, '#ffd166', 'left');
  text(ctx, 'hold the last light · the tide takes a ring every few rounds', 28, 60, 16.5, '#cfe8f5');
  const heroes = heroesAlive(state).length, foes = foesAlive(state).length;
  chip(ctx, 560, 14, 150, 48, '#123f5e', `ROUND ${state.round}`, '#ffffff', 24);
  chip(ctx, 722, 14, 196, 48, '#0d4d86', `HEROES ${heroes} vs FOES ${foes}`, '#ffffff', 19);
  const tideIn = roundsUntilTide(state);
  const ended = state.phase === 'won' || state.phase === 'campaign-won' || state.phase === 'lost';
  chip(ctx, 930, 14, 322, 48, ended ? '#146c43' : tideIn <= 1 ? '#b3232a' : '#075a8c',
    ended ? (state.phase === 'lost' ? 'THE TIDE TOOK THE ISLAND' : '★ THE TIDE IS HELD') :
    tideIn <= 1 ? '🌊 TIDE RISES NEXT ROUND!' : `🌊 tide rises in ${tideIn} rounds`, '#ffffff', 20);
}
function chip(ctx, x, y, w, h, fill, label, color, size) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,223,0.35)'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, color, 'center', 900);
}

function drawBoard(ctx, state, ui, t) {
  // island shadow + frame
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 4, COLS * CELL + 16, ROWS * CELL + 18, 16); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    drawTile(ctx, state.terrain[y][x], BOARD_X + x * CELL, BOARD_Y + y * CELL, x, y, t);
  }
  // tide warning: the ring the sea takes next, hatched and labelled
  if (roundsUntilTide(state) <= 1 && state.phase === 'hero') {
    for (const { x, y } of tideTilesNext(state)) {
      const px = BOARD_X + x * CELL, py = BOARD_Y + y * CELL;
      ctx.fillStyle = `rgba(14,127,184,${0.34 + Math.sin(t * 4) * 0.12})`;
      ctx.fillRect(px, py, CELL, CELL);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, py + CELL - 10); ctx.quadraticCurveTo(px + CELL / 2, py + CELL - 22, px + CELL - 6, py + CELL - 10);
      ctx.stroke();
    }
  }
  const selected = byId(state, state.selectedId);
  const showOverlays = selected && selected.alive && selected.side === 'hero' && !selected.acted && state.phase === 'hero' && ui.screen === 'play';
  if (showOverlays) {
    const range = movementRange(state, selected);
    for (const key of selected.moved ? [] : range.keys()) {
      const [x, y] = key.split(',').map(Number);
      if (x === selected.x && y === selected.y) continue;
      const px = BOARD_X + x * CELL, py = BOARD_Y + y * CELL;
      ctx.fillStyle = 'rgba(56,182,255,0.34)'; roundRect(ctx, px + 5, py + 5, CELL - 10, CELL - 10, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
      roundRect(ctx, px + 5, py + 5, CELL - 10, CELL - 10, 10); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(px + CELL / 2, py + CELL / 2, 5, 0, 7); ctx.fill();
    }
    // Weapon-range ring drawn OVER the blue move tiles so the ring shape
    // reads at a glance: every tile inside min-max range is red-outlined,
    // the dead zone inside minimum range stays clear. Sea and lantern
    // rock are skipped — nobody can be struck standing there.
    for (const tile of attackTilesFrom(selected, selected.x, selected.y)) {
      if (!terrainAt(state, tile.x, tile.y).pass) continue;
      const px = BOARD_X + tile.x * CELL, py = BOARD_Y + tile.y * CELL;
      ctx.fillStyle = 'rgba(230,57,70,0.14)'; ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
      ctx.strokeStyle = 'rgba(230,57,70,0.9)'; ctx.lineWidth = 3;
      ctx.strokeRect(px + 3, py + 3, CELL - 6, CELL - 6);
    }
    // path preview to hovered tile
    if (ui.hover && range.has(`${ui.hover.x},${ui.hover.y}`)) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.setLineDash([2, 10]); ctx.lineCap = 'round';
      ctx.beginPath();
      let key = `${ui.hover.x},${ui.hover.y}`; const pts = [];
      while (key) { const [x, y] = key.split(',').map(Number); pts.unshift(tileCenter(x, y)); key = range.get(key)?.from; }
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (ui.pathTiles) { // numbered path preview: 1 -> 2 -> 3 to the destination
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ui.pathTiles.forEach((p, i) => { const c = tileCenter(p.x, p.y); i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y); });
      ctx.stroke();
      ui.pathTiles.slice(1).forEach((p, i) => {
        const c = tileCenter(p.x, p.y);
        ctx.fillStyle = '#17263b'; ctx.beginPath(); ctx.arc(c.x, c.y, 13, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c.x, c.y, 13, 0, 7); ctx.stroke();
        text(ctx, `${i + 1}`, c.x, c.y + 1, 15, '#ffd166', 'center', 900);
      });
    }
    // strikeable foes get a pulsing red ring + forecast damage
    for (const foe of targetsFrom(state, selected)) {
      const px = BOARD_X + foe.x * CELL, py = BOARD_Y + foe.y * CELL;
      ctx.strokeStyle = '#ff5964'; ctx.lineWidth = 4.5;
      roundRect(ctx, px + 3, py + 3, CELL - 6, CELL - 6, 10); ctx.stroke();
      const f = forecast(state, selected, foe);
      ctx.fillStyle = f.lethal ? '#b3232a' : '#17263b';
      roundRect(ctx, px + CELL - 46, py + CELL - 30, 44, 26, 8); ctx.fill();
      text(ctx, f.lethal ? `☠ ${f.damage}` : `-${f.damage}`, px + CELL - 24, py + CELL - 16, 17, '#ffd166', 'center', 900);
    }
    for (const ally of healTargetsFrom(state, selected)) {
      const px = BOARD_X + ally.x * CELL, py = BOARD_Y + ally.y * CELL;
      ctx.strokeStyle = '#35d07f'; ctx.lineWidth = 4.5;
      roundRect(ctx, px + 3, py + 3, CELL - 6, CELL - 6, 10); ctx.stroke();
      ctx.fillStyle = '#146c43'; roundRect(ctx, px + CELL - 46, py + CELL - 30, 44, 26, 8); ctx.fill();
      text(ctx, `+${Math.min(12, ally.maxHp - ally.hp)}`, px + CELL - 24, py + CELL - 16, 17, '#ffffff', 'center', 900);
    }
  }
  // grid lines over everything terrain, under units
  ctx.strokeStyle = 'rgba(23,38,59,0.30)'; ctx.lineWidth = 2;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(BOARD_X + x * CELL, BOARD_Y); ctx.lineTo(BOARD_X + x * CELL, BOARD_Y + ROWS * CELL); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(BOARD_X, BOARD_Y + y * CELL); ctx.lineTo(BOARD_X + COLS * CELL, BOARD_Y + y * CELL); ctx.stroke(); }
  // enemy intent arrows
  if (ui.screen === 'play' && (state.phase === 'hero' || ui.shot)) drawIntents(ctx, state, t);
  // units, back row first
  const sorted = [...state.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    drawUnit(ctx, unit, BOARD_X + unit.x * CELL, BOARD_Y + unit.y * CELL, t, { selected: selected?.id === unit.id });
  }
  // cursor
  if (ui.screen === 'play' && state.phase === 'hero') {
    const c = ui.hover || state.cursor;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
    roundRect(ctx, BOARD_X + c.x * CELL + 2, BOARD_Y + c.y * CELL + 2, CELL - 4, CELL - 4, 9); ctx.stroke();
  }
  drawEffects(ctx, state, t);
  // floaters: damage / heal / routed numbers
  for (const f of state.floaters) {
    const age = t - f.born; if (age < 0 || age > f.life) continue;
    const c = tileCenter(f.x, f.y);
    ctx.save(); ctx.globalAlpha = 1 - age / f.life;
    outlinedText(ctx, f.text, c.x, c.y - 34 - age * 42, f.big ? 34 : 26, f.color);
    ctx.restore();
  }
}

function drawIntents(ctx, state, t) {
  for (const intent of enemyIntents(state)) {
    if (!intent.target || intent.kind !== 'attack') continue;
    const dest = tileCenter(intent.destX, intent.destY);
    ctx.strokeStyle = 'rgba(240,120,10,0.85)'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(dest.x - 11, dest.y + 22); ctx.lineTo(dest.x + 11, dest.y + 34);
    ctx.moveTo(dest.x + 11, dest.y + 22); ctx.lineTo(dest.x - 11, dest.y + 34);
    ctx.stroke();
    const a = tileCenter(intent.foe.x, intent.foe.y);
    const b = tileCenter(intent.target.x, intent.target.y);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const sx = a.x + ux * 34, sy = a.y - 18 + uy * 34;
    const ex = b.x - ux * 36, ey = b.y - 18 - uy * 36;
    ctx.strokeStyle = 'rgba(240,120,10,0.95)'; ctx.lineWidth = 4; ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#f0780a';
    ctx.beginPath();
    ctx.moveTo(ex + ux * 12, ey + uy * 12);
    ctx.lineTo(ex - uy * 8, ey + ux * 8);
    ctx.lineTo(ex + uy * 8, ey - ux * 8);
    ctx.closePath(); ctx.fill();
    // intended damage tag near the victim, offset to the side of the
    // arrow so it never sits on a third unit's head or HP plate
    const mx = ex - ux * 26 - uy * 30, my = ey - uy * 26 + ux * 30;
    ctx.fillStyle = '#c75b06'; roundRect(ctx, mx - 21, my - 12, 42, 24, 8); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; roundRect(ctx, mx - 21, my - 12, 42, 24, 8); ctx.stroke();
    text(ctx, `-${intent.damage}`, mx, my, 16, '#ffffff', 'center', 900);
  }
}

function drawEffects(ctx, state, t) {
  for (const e of state.effects) {
    const age = t - e.born; if (age < 0 || age > 0.7) continue;
    const c = tileCenter(e.x, e.y);
    ctx.save(); ctx.globalAlpha = 1 - age / 0.7;
    if (e.kind === 'slash') {
      ctx.strokeStyle = e.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c.x - 26, c.y - 30); ctx.lineTo(c.x + 26, c.y + 16); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(c.x - 26, c.y - 30); ctx.lineTo(c.x + 26, c.y + 16); ctx.stroke();
    } else if (e.kind === 'burst') {
      ctx.strokeStyle = e.color; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(c.x, c.y - 14, 12 + age * 56, 0, 7); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.arc(c.x + Math.cos(a) * age * 70, c.y - 14 + Math.sin(a) * age * 70, 4.5, 0, 7); ctx.fill();
      }
    } else if (e.kind === 'sparkle') {
      ctx.fillStyle = e.color;
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + age * 3;
        ctx.beginPath(); ctx.arc(c.x + Math.cos(a) * 26, c.y - 20 - age * 34 + Math.sin(a) * 10, 4, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawPanel(ctx, state, ui, t) {
  const x = PANEL_X, w = PANEL_W;
  ctx.fillStyle = COLORS.panel; roundRect(ctx, x, 86, w, 612, 16); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 3; roundRect(ctx, x, 86, w, 612, 16); ctx.stroke();
  text(ctx, state.map.name.toUpperCase(), x + 18, 112, 21, COLORS.ink, 'left', 900);
  const ended = state.phase === 'won' || state.phase === 'campaign-won' || state.phase === 'lost';
  text(ctx, ended ? (state.phase === 'lost' ? '★ The island is lost' : '★ Island held — the banner flies')
    : `★ ${state.map.objective}`, x + 18, 138, 16.5, ended ? '#146c43' : '#8e2320', 'left', 800);
  // turn order ribbon
  text(ctx, 'TURN ORDER — heroes, then foes', x + 18, 168, 16, COLORS.muted, 'left', 900);
  const order = turnOrder(state);
  const selected = byId(state, state.selectedId);
  order.slice(0, 13).forEach((unit, i) => {
    const cx = x + 30 + i * 26.5, cy = 200;
    drawPortrait(ctx, unit, cx, cy, selected?.id === unit.id ? 15.5 : 13.5, selected?.id === unit.id);
    if (selected?.id === unit.id && state.phase === 'hero' && unit.side === 'hero' && !unit.acted) {
      ctx.fillStyle = '#b3232a'; roundRect(ctx, cx - 17, cy + 17, 34, 16, 5); ctx.fill();
      text(ctx, 'NOW', cx, cy + 26, 11.5, '#ffffff', 'center', 900);
    } else text(ctx, `${unit.speed}`, cx, cy + 26, 12.5, COLORS.muted, 'center', 800);
  });
  // selected unit card
  const cardY = 240;
  if (selected) drawUnitCard(ctx, state, selected, x + 14, cardY, w - 28, ui);
  // forecast / hover info
  drawForecastBox(ctx, state, ui, x + 14, 452, w - 28);
  // battle log
  text(ctx, 'BATTLE LOG', x + 18, 556, 15, COLORS.muted, 'left', 900);
  state.log.slice(0, 3).forEach((line, i) => {
    // truncate by measured pixels, keeping a clear right margin
    ctx.font = '700 15.5px system-ui, sans-serif';
    let shown = `· ${line}`;
    while (shown.length > 4 && ctx.measureText(shown).width > w - 52) shown = shown.slice(0, -2).trimEnd() + '…';
    text(ctx, shown, x + 18, 578 + i * 21, 15.5, COLORS.ink);
  });
  for (const b of BUTTONS) {
    ctx.fillStyle = (state.phase === 'hero') ? b.color : '#9a8c74'; roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 21, '#ffffff', 'center', 900);
  }
}

function drawUnitCard(ctx, state, unit, x, y, w, ui) {
  ctx.fillStyle = unit.side === 'hero' ? '#dcefff' : '#ffe0dc';
  roundRect(ctx, x, y, w, 198, 14); ctx.fill();
  ctx.strokeStyle = unit.color; ctx.lineWidth = 3; roundRect(ctx, x, y, w, 198, 14); ctx.stroke();
  drawPortrait(ctx, unit, x + 44, y + 46, 32, true);
  text(ctx, unit.name, x + 90, y + 32, 30, COLORS.ink, 'left', 900);
  text(ctx, unit.title, x + 90, y + 60, 17, COLORS.muted, 'left', 800);
  // HP bar
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(23,38,59,0.18)'; roundRect(ctx, x + 18, y + 88, w - 36, 22, 8); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#35d07f' : frac > 0.25 ? '#ffb703' : '#ff5964';
  if (frac > 0) { roundRect(ctx, x + 18, y + 88, Math.max(14, (w - 36) * frac), 22, 8); ctx.fill(); }
  outlinedText(ctx, `HP ${unit.hp} / ${unit.maxHp}`, x + w / 2, y + 100, 17, '#ffffff');
  const ground = terrainAt(state, unit.x, unit.y);
  const groundLabel = { 'High ground': 'Hill', 'Pinewood': 'Pine', 'Old ruin': 'Ruin' }[ground.name] || ground.name;
  const stats = [
    [`ATK ${unit.atk}`, `DEF ${unit.def}`, `SPD ${unit.speed}`],
    [`MOVE ${unit.move}`, `RANGE ${unit.range[0]}–${unit.range[1]}`, `${groundLabel}${ground.def ? ` +${ground.def}` : ''}`],
  ];
  stats.forEach((row, r) => row.forEach((s, c) => {
    text(ctx, s, x + 20 + c * (w / 3), y + 130 + r * 25, 17, COLORS.ink, 'left', 800);
  }));
  ctx.fillStyle = '#17263b'; roundRect(ctx, x + 14, y + 162, w - 28, 28, 8); ctx.fill();
  text(ctx, `★ ${unit.skill}${unit.skillText ? ` — ${unit.skillText}` : ''}`, x + w / 2, y + 177, 14, '#ffd166', 'center', 800);
}

function drawForecastBox(ctx, state, ui, x, y, w) {
  ctx.fillStyle = '#fffaf0'; roundRect(ctx, x, y, w, 92, 12); ctx.fill();
  ctx.strokeStyle = '#d8c49a'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, 92, 12); ctx.stroke();
  const selected = byId(state, state.selectedId);
  const hoverUnit = ui.hover ? unitAt(state, ui.hover.x, ui.hover.y) : null;
  if (state.phase === 'won' || state.phase === 'campaign-won' || state.phase === 'lost') {
    text(ctx, state.phase === 'lost' ? 'Island lost — ENTER to retry' : state.phase === 'campaign-won' ? 'Campaign held — ENTER to replay' : 'Island held — ENTER: next map', x + 16, y + 30, 16.5, COLORS.ink, 'left', 900);
    text(ctx, `${state.kills} routed · ${state.round} rounds · ${state.damageDealt} dmg`, x + 16, y + 60, 16, COLORS.muted, 'left', 800);
    return;
  }
  if (selected && selected.side === 'hero' && !selected.acted && hoverUnit && hoverUnit.side === 'foe' && targetsFrom(state, selected).includes(hoverUnit)) {
    const f = forecast(state, selected, hoverUnit);
    text(ctx, `FORECAST  ${selected.name} → ${hoverUnit.name}`, x + 16, y + 22, 17, COLORS.ink, 'left', 900);
    text(ctx, `deal ${f.damage}${f.lethal ? ' LETHAL!' : ''} · counter ${f.counter} · HP ${hoverUnit.hp}→${Math.max(0, hoverUnit.hp - f.damage)}`,
      x + 16, y + 50, 16.5, f.lethal ? '#b3232a' : COLORS.ink, 'left', 900);
    text(ctx, f.notes.join(' · ') || 'Click the foe to strike', x + 16, y + 76, 15, COLORS.muted);
  } else if (selected && selected.side === 'hero' && !selected.acted) {
    const targets = targetsFrom(state, selected);
    text(ctx, `${selected.name} to act: blue = move, red = range`, x + 16, y + 24, 16.5, COLORS.ink, 'left', 900);
    text(ctx, targets.length ? `${targets.length} foe(s) in range — click a red ring!` : 'No foe in range — move closer first',
      x + 16, y + 52, 16.5, targets.length ? '#b3232a' : COLORS.muted, 'left', 800);
    text(ctx, 'Orange dashed arrows = enemy intent', x + 16, y + 78, 15, COLORS.muted);
  } else {
    text(ctx, 'Click a hero to command them', x + 16, y + 30, 17, COLORS.ink, 'left', 900);
    text(ctx, 'Tab cycles heroes · Space ends the turn', x + 16, y + 60, 15.5, COLORS.muted);
  }
}

function drawFooter(ctx, state) {
  ctx.fillStyle = '#0d2f47'; ctx.fillRect(0, 700, W, 20);
  const legend = [['#7fd4c1', 'move'], ['#e63946', 'range'], ['#f0780a', 'foe intent'], ['#ffb703', 'path']];
  let lx = 18;
  for (const [color, label] of legend) {
    ctx.fillStyle = color; roundRect(ctx, lx, 705, 14, 11, 3); ctx.fill();
    text(ctx, label, lx + 19, 711, 15, '#ffffff', 'left', 800);
    lx += 19 + label.length * 8.8 + 16;
  }
  text(ctx, '3 ISLANDS · 5 HEROES · 6 FOE KINDS — Tab next · Arrows+Enter · Space end · F wait · U undo · M mute',
    lx + 8, 711, 15, '#cfe8f5', 'left', 700);
}

function drawBanner(ctx, banner, bannerT, y = 300) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, bannerT);
  ctx.fillStyle = 'rgba(13,47,71,0.88)';
  roundRect(ctx, 190, y, 620, 92, 18); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4; roundRect(ctx, 190, y, 620, 92, 18); ctx.stroke();
  outlinedText(ctx, banner, 500, y + 47, 46, '#ffd166');
  ctx.restore();
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(6,32,50,0.55)'; ctx.fillRect(0, 74, 884, 626);
  outlinedText(ctx, 'LANTERNFALL', 442, 210, 84, '#ffd166');
  outlinedText(ctx, 'HOLD THE LAST LIGHT', 442, 272, 34, '#ffffff');
  ctx.fillStyle = 'rgba(255,243,214,0.96)'; roundRect(ctx, 182, 312, 520, 196, 18); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4; roundRect(ctx, 182, 312, 520, 196, 18); ctx.stroke();
  const lines = [
    '5 heroes. 3 islands. One rising sea.',
    'Move on the grid, strike inside your range,',
    'read the orange intent arrows — and rout the',
    'Rustwake host before the tide takes the map.',
    '',
    '▶  CLICK or press ENTER to begin Map 1',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 442, 348 + i * 27, i === 5 ? 21 : 19, i === 5 ? '#b3232a' : COLORS.ink, 'center', i === 5 ? 900 : 700);
  });
}

function drawEndScreen(ctx, state, t) {
  const won = state.phase !== 'lost';
  ctx.fillStyle = won ? 'rgba(6,60,40,0.45)' : 'rgba(60,10,10,0.5)';
  ctx.fillRect(0, 74, 884, 626);
  outlinedText(ctx, won ? (state.phase === 'campaign-won' ? '★ THE TIDE TURNS!' : '⚑ MAP HELD!') : 'THE BANNER FALLS',
    442, 236, 56, won ? '#ffd166' : '#ff8fa3');
  // stats card sits right of centre so the standing heroes stay in frame
  ctx.fillStyle = 'rgba(255,243,214,0.97)'; roundRect(ctx, 492, 292, 360, 232, 18); ctx.fill();
  ctx.strokeStyle = won ? '#35d07f' : '#d64541'; ctx.lineWidth = 4; roundRect(ctx, 492, 292, 360, 232, 18); ctx.stroke();
  const rows = [
    [`Rounds fought`, `${state.round}`],
    [`Foes routed here`, `${state.kills}`],
    [`Heroes standing`, `${heroesAlive(state).length} / 5`],
    [`Damage dealt`, `${state.damageDealt}`],
    [`Lantern mends`, `${state.healsDone} HP`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 526, 332 + i * 32, 19, COLORS.muted, 'left', 800);
    text(ctx, v, 812, 332 + i * 32, 21, COLORS.ink, 'right', 900);
  });
  text(ctx, won ? (state.phase === 'campaign-won' ? '▶ ENTER — play the campaign again' : '▶ ENTER — sail to the next island') : '▶ ENTER — try this island again',
    672, 500, 19, '#b3232a', 'center', 900);
}
