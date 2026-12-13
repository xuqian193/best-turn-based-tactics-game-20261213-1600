// Hand-drawn vector art: every tile, tree, wave and hero is canvas paths —
// no images, no fonts to load, nothing over the network. Chunky silhouettes
// and team-colour base rings keep units readable at contact-sheet size.
import { CELL, COLORS } from './config.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
export function outlinedText(ctx, str, x, y, size, color, align = 'center') {
  ctx.font = `900 ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(23,38,59,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// Deterministic per-tile variation so the island looks hand-placed.
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

export function drawTile(ctx, ch, px, py, x, y, time) {
  const s = CELL;
  const alt = (x + y) % 2 === 0;
  if (ch === '~') {
    const g = ctx.createLinearGradient(px, py, px, py + s);
    g.addColorStop(0, '#1593c9'); g.addColorStop(1, '#075a8c');
    ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    const h = hash(x, y);
    for (let i = 0; i < 2; i++) {
      const wy = py + 20 + i * 30 + ((h >> (i * 4)) % 9);
      const wx = px + 12 + ((h >> (i * 6)) % 18) + Math.sin(time * 1.6 + x + i * 2) * 3;
      ctx.beginPath(); ctx.arc(wx, wy, 9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.beginPath(); ctx.arc(wx + 20, wy, 9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    return;
  }
  const base = ch === 's' ? (alt ? '#f2d492' : '#eccb84')
    : ch === 'h' ? (alt ? '#d9bc7f' : '#cfae6e')
    : ch === 'r' ? (alt ? '#cfc8b8' : '#c2baa8')
    : ch === '#' ? '#8d8577'
    : alt ? COLORS.grassA : COLORS.grassB;
  ctx.fillStyle = base; ctx.fillRect(px, py, s, s);
  const h = hash(x, y);
  if (ch === '.' || ch === 'f') { // grass tufts
    ctx.strokeStyle = 'rgba(46,110,44,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const gx = px + 12 + ((h >> (i * 5)) % 50), gy = py + 16 + ((h >> (i * 7)) % 46);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 5, gy - 9); ctx.stroke();
    }
  }
  if (ch === 's') {
    ctx.fillStyle = 'rgba(180,140,70,0.45)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(px + 14 + ((h >> (i * 4)) % 48), py + 14 + ((h >> (i * 6)) % 48), 2.4, 0, 7);
      ctx.fill();
    }
  }
  if (ch === 'f') { drawPine(ctx, px + 24, py + 52, 1); drawPine(ctx, px + 52, py + 58, 0.8); drawPine(ctx, px + 40, py + 34, 0.62); }
  if (ch === 'h') {
    ctx.fillStyle = 'rgba(146,110,58,0.85)';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 62); ctx.lineTo(px + 38, py + 18); ctx.lineTo(px + 68, py + 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff6df';
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 30); ctx.lineTo(px + 38, py + 18); ctx.lineTo(px + 46, py + 30);
    ctx.lineTo(px + 41, py + 27); ctx.lineTo(px + 38, py + 31); ctx.lineTo(px + 35, py + 27); ctx.closePath(); ctx.fill();
  }
  if (ch === 'r') {
    ctx.fillStyle = '#a89f8d';
    for (const [ox, oh] of [[16, 40], [36, 52], [56, 34]]) {
      ctx.fillRect(px + ox - 6, py + 64 - oh, 12, oh);
      ctx.fillRect(px + ox - 8, py + 60 - oh, 16, 7);
    }
    ctx.fillStyle = 'rgba(90,80,60,0.5)'; ctx.fillRect(px + 10, py + 62, 56, 5);
  }
  if (ch === '#') { // lantern rock: the last light the heroes are holding
    ctx.fillStyle = '#6f675a';
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 72); ctx.lineTo(px + 20, py + 40); ctx.lineTo(px + 56, py + 40); ctx.lineTo(px + 74, py + 72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7e8c3'; ctx.fillRect(px + 30, py + 22, 16, 26);
    ctx.fillStyle = '#d64541'; ctx.fillRect(px + 30, py + 30, 16, 6); ctx.fillRect(px + 30, py + 42, 16, 6);
    const glow = 13 + Math.sin(time * 3 + x) * 2.5;
    ctx.fillStyle = 'rgba(255,190,60,0.38)'; ctx.beginPath(); ctx.arc(px + 38, py + 15, glow + 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#3b2f1a'; roundRect(ctx, px + 29, py + 6, 18, 17, 3); ctx.fill();
    ctx.fillStyle = '#ffd166'; roundRect(ctx, px + 32, py + 9, 12, 11, 2); ctx.fill();
    ctx.fillStyle = '#17263b';
    ctx.beginPath(); ctx.moveTo(px + 26, py + 7); ctx.lineTo(px + 50, py + 7); ctx.lineTo(px + 38, py - 3); ctx.closePath(); ctx.fill();
  }
}
function drawPine(ctx, cx, baseY, scale) {
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(cx - 3 * scale, baseY - 8 * scale, 6 * scale, 9 * scale);
  ctx.fillStyle = '#2f7d3a';
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 6) * scale, y = baseY - 6 * scale - i * 13 * scale;
    ctx.beginPath(); ctx.moveTo(cx - w / 2, y); ctx.lineTo(cx + w / 2, y); ctx.lineTo(cx, y - 18 * scale); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(cx, baseY - 50 * scale); ctx.lineTo(cx + 7 * scale, baseY - 32 * scale); ctx.lineTo(cx, baseY - 32 * scale); ctx.closePath(); ctx.fill();
}

// One unit: team ring, cloak body, head, class weapon, HP bar with number.
export function drawUnit(ctx, unit, px, py, time, opts = {}) {
  const cx = px + CELL / 2;
  const bob = Math.sin(time * 2.4 + unit.id * 1.7) * 1.6;
  const lunge = unit.lunge > 0 ? Math.sin(unit.lunge * Math.PI) * 7 : 0;
  const dir = unit.side === 'hero' ? 1 : -1;
  const ux = cx + dir * lunge;
  const baseY = py + CELL - 9;
  const dim = unit.acted && unit.side === 'hero' && !opts.selected;
  ctx.save();
  const scale = unit.key === 'brute' ? 1.22 : unit.key === 'boss' ? 1.14 : unit.key === 'hound' ? 0.88 : 1;
  if (scale !== 1) { ctx.translate(cx, baseY); ctx.scale(scale, scale); ctx.translate(-cx, -baseY); }
  if (dim) ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = 'rgba(23,38,59,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + 2, 24, 7, 0, 0, 7); ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = unit.side === 'hero' ? '#1d7fd1' : '#d64541';
  if (unit.side === 'hero') { // round base ring for heroes
    ctx.beginPath(); ctx.ellipse(cx, baseY + 2, 25, 8, 0, 0, 7); ctx.stroke();
  } else { // diamond base ring for foes: shape, not just colour, tells sides apart
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 7); ctx.lineTo(cx + 27, baseY + 2); ctx.lineTo(cx, baseY + 11); ctx.lineTo(cx - 27, baseY + 2);
    ctx.closePath(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,246,223,0.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(cx, baseY + 2, 21, 6, 0, 0, 7); ctx.stroke();
  const bodyY = baseY - 2 + bob;
  // cloak / body
  ctx.fillStyle = unit.flash > 0.4 ? '#ffffff' : unit.color;
  ctx.beginPath();
  ctx.moveTo(ux - 17, bodyY);
  ctx.quadraticCurveTo(ux - 19, bodyY - 26, ux - 9, bodyY - 34);
  ctx.lineTo(ux + 9, bodyY - 34);
  ctx.quadraticCurveTo(ux + 19, bodyY - 26, ux + 17, bodyY);
  ctx.quadraticCurveTo(ux, bodyY + 5, ux - 17, bodyY);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.moveTo(ux, bodyY - 40); ctx.lineTo(ux + 9, bodyY - 34);
  ctx.quadraticCurveTo(ux + 19, bodyY - 26, ux + 17, bodyY); ctx.quadraticCurveTo(ux + 8, bodyY + 3, ux, bodyY + 2); ctx.closePath(); ctx.fill();
  // belt + accent sash
  ctx.fillStyle = unit.accent; ctx.fillRect(ux - 13, bodyY - 15, 26, 6);
  // arms
  ctx.strokeStyle = unit.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ux - 12, bodyY - 28); ctx.lineTo(ux - 19, bodyY - 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ux + 12, bodyY - 28); ctx.lineTo(ux + dir * 17, bodyY - 20); ctx.stroke();
  // head
  const headY = bodyY - 43;
  ctx.fillStyle = unit.side === 'foe' && unit.key !== 'boss' ? '#a8c686' : '#f2c79b';
  ctx.beginPath(); ctx.arc(ux, headY, 12.5, 0, 7); ctx.fill();
  drawHeadgear(ctx, unit, ux, headY);
  // eyes
  ctx.fillStyle = '#17263b';
  ctx.beginPath(); ctx.arc(ux - 4 + dir * 2, headY + 1, 1.7, 0, 7); ctx.arc(ux + 4 + dir * 2, headY + 1, 1.7, 0, 7); ctx.fill();
  drawWeapon(ctx, unit, ux, bodyY, dir, time);
  ctx.restore();
  // HP bar + number (always full opacity, readable small)
  const bw = 46, bx = cx - bw / 2, by = py + 2;
  ctx.fillStyle = 'rgba(23,38,59,0.82)'; roundRect(ctx, bx - 2, by - 2, bw + 4, 15, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#35d07f' : frac > 0.25 ? '#ffb703' : '#ff5964';
  if (frac > 0) { roundRect(ctx, bx, by, Math.max(6, bw * frac), 11, 4); ctx.fill(); }
  outlinedText(ctx, `${unit.hp}/${unit.maxHp}`, cx, by + 6, 11.5, '#ffffff');
  if (opts.selected) {
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4;
    const p = 3 + Math.sin(time * 5) * 1.5;
    roundRect(ctx, px + p, py + p, CELL - p * 2, CELL - p * 2, 10); ctx.stroke();
    // bouncing marker
    ctx.fillStyle = '#ffb703';
    const my = py - 2 + Math.abs(Math.sin(time * 4)) * -6;
    ctx.beginPath(); ctx.moveTo(cx - 9, my - 12); ctx.lineTo(cx + 9, my - 12); ctx.lineTo(cx, my); ctx.closePath(); ctx.fill();
  }
  if (unit.acted && unit.side === 'hero') outlinedText(ctx, '✓', px + CELL - 12, py + CELL - 12, 17, '#35d07f');
}

function drawHeadgear(ctx, unit, ux, headY) {
  ctx.fillStyle = unit.accent;
  switch (unit.key) {
    case 'knight': // plumed helm
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(ux, headY - 2, 12, Math.PI, 0); ctx.fill();
      ctx.fillRect(ux - 12, headY - 4, 24, 4);
      ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.ellipse(ux - 2, headY - 15, 11, 4.5, -0.25, 0, 7); ctx.fill();
      break;
    case 'archer': // hood
      ctx.fillStyle = '#1f7a6d'; ctx.beginPath(); ctx.arc(ux, headY - 1, 13, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(ux + 10, headY + 8); ctx.lineTo(ux - 10, headY + 8); ctx.closePath(); ctx.fill();
      break;
    case 'mage': // tall hat
      ctx.fillStyle = '#5e35b1';
      ctx.beginPath(); ctx.moveTo(ux - 14, headY - 6); ctx.lineTo(ux + 14, headY - 6); ctx.lineTo(ux + 4, headY - 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(ux + 4, headY - 34, 4, 0, 7); ctx.fill();
      break;
    case 'spear': // headband + ponytail
      ctx.fillStyle = '#ef476f'; ctx.fillRect(ux - 12, headY - 10, 24, 6);
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ux - 10, headY - 6); ctx.quadraticCurveTo(ux - 20, headY + 8, ux - 16, headY + 20); ctx.stroke();
      break;
    case 'cleric': // lantern hood
      ctx.fillStyle = '#f4a261'; ctx.beginPath(); ctx.arc(ux, headY - 1, 13, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(ux, headY - 14, 4.5, 0, 7); ctx.fill();
      break;
    case 'boss': // captain hat
      ctx.fillStyle = '#17263b'; ctx.beginPath(); ctx.ellipse(ux, headY - 8, 16, 6, 0, 0, 7); ctx.fill();
      ctx.fillRect(ux - 9, headY - 19, 18, 12);
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(ux, headY - 13, 3.4, 0, 7); ctx.fill();
      break;
    case 'brute': // anchor horns
      ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ux - 10, headY - 6); ctx.quadraticCurveTo(ux - 20, headY - 16, ux - 14, headY - 22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ux + 10, headY - 6); ctx.quadraticCurveTo(ux + 20, headY - 16, ux + 14, headY - 22); ctx.stroke();
      break;
    case 'shaman': // foam crest
      ctx.fillStyle = '#90f1ef';
      for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(ux + dx, headY - 12 - (dx === 0 ? 4 : 0), 5.5, 0, 7); ctx.fill(); }
      break;
    case 'hound': // ears
      ctx.fillStyle = '#7f5539';
      ctx.beginPath(); ctx.moveTo(ux - 11, headY - 6); ctx.lineTo(ux - 6, headY - 20); ctx.lineTo(ux - 1, headY - 8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(ux + 11, headY - 6); ctx.lineTo(ux + 6, headY - 20); ctx.lineTo(ux + 1, headY - 8); ctx.closePath(); ctx.fill();
      break;
    default: // imp horns
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.moveTo(ux - 10, headY - 7); ctx.lineTo(ux - 14, headY - 19); ctx.lineTo(ux - 3, headY - 11); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(ux + 10, headY - 7); ctx.lineTo(ux + 14, headY - 19); ctx.lineTo(ux + 3, headY - 11); ctx.closePath(); ctx.fill();
  }
}

function drawWeapon(ctx, unit, ux, bodyY, dir, time) {
  const hx = ux + dir * 16, hy = bodyY - 26;
  ctx.lineCap = 'round';
  switch (unit.key) {
    case 'knight': { // shield + sword
      ctx.fillStyle = '#1d7fd1'; ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ux - 24, bodyY - 38); ctx.lineTo(ux - 8, bodyY - 38);
      ctx.lineTo(ux - 8, bodyY - 16); ctx.quadraticCurveTo(ux - 16, bodyY - 6, ux - 24, bodyY - 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(ux - 16, bodyY - 27, 4, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * 13, hy - 22); ctx.stroke();
      ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(hx - dir * 4, hy - 4); ctx.lineTo(hx + dir * 5, hy + 3); ctx.stroke();
      break;
    }
    case 'archer': { // bow
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(hx, hy - 4, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,246,223,0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(hx + 5, hy - 20); ctx.lineTo(hx - 4, hy - 4); ctx.lineTo(hx + 5, hy + 12); ctx.stroke();
      break;
    }
    case 'mage': { // ember staff
      ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(hx, bodyY - 2); ctx.lineTo(hx + dir * 4, hy - 26); ctx.stroke();
      const glow = 6 + Math.sin(time * 6) * 1.6;
      ctx.fillStyle = 'rgba(255,140,0,0.35)'; ctx.beginPath(); ctx.arc(hx + dir * 4, hy - 30, glow + 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff8c00'; ctx.beginPath(); ctx.arc(hx + dir * 4, hy - 30, glow, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe8a3'; ctx.beginPath(); ctx.arc(hx + dir * 4, hy - 30, 2.6, 0, 7); ctx.fill();
      break;
    }
    case 'spear': case 'boss': { // spear / harpoon
      ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ux - dir * 12, bodyY - 2); ctx.lineTo(ux + dir * 18, bodyY - 52); ctx.stroke();
      ctx.fillStyle = '#e8eef2';
      ctx.beginPath(); ctx.moveTo(ux + dir * 18, bodyY - 52); ctx.lineTo(ux + dir * 25, bodyY - 64); ctx.lineTo(ux + dir * 11, bodyY - 58); ctx.closePath(); ctx.fill();
      break;
    }
    case 'cleric': { // lantern
      ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hx, hy - 8); ctx.lineTo(hx + dir * 6, hy - 16); ctx.stroke();
      ctx.fillStyle = 'rgba(255,220,120,0.4)'; ctx.beginPath(); ctx.arc(hx + dir * 6, hy - 2, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#3b2f1a'; roundRect(ctx, hx + dir * 6 - 7, hy - 14, 14, 20, 3); ctx.fill();
      ctx.fillStyle = '#ffd166'; roundRect(ctx, hx + dir * 6 - 4.5, hy - 11, 9, 14, 2); ctx.fill();
      break;
    }
    case 'sling': {
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + dir * 16, hy - 18, hx + dir * 8, hy - 26); ctx.stroke();
      ctx.fillStyle = '#f2d492'; ctx.beginPath(); ctx.arc(hx + dir * 8, hy - 27, 5, 0, 7); ctx.fill();
      break;
    }
    case 'brute': { // anchor
      ctx.strokeStyle = '#455a64'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(hx, hy - 22); ctx.lineTo(hx, hy + 8); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy + 2, 13, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy - 26, 5, 0, 7); ctx.stroke();
      break;
    }
    case 'shaman': {
      ctx.strokeStyle = '#4a3566'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(hx, bodyY - 2); ctx.lineTo(hx + dir * 3, hy - 24); ctx.stroke();
      ctx.fillStyle = '#90f1ef'; ctx.beginPath(); ctx.arc(hx + dir * 3, hy - 29, 7, 0, 7); ctx.fill();
      break;
    }
    default: { // claws
      ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 3.2;
      for (const dy of [-6, 0, 6]) {
        ctx.beginPath(); ctx.moveTo(hx, hy + dy); ctx.lineTo(hx + dir * 12, hy + dy - 3); ctx.stroke();
      }
    }
  }
}

// Small portrait chip for the turn-order ribbon.
export function drawPortrait(ctx, unit, cx, cy, r, active) {
  ctx.fillStyle = unit.side === 'hero' ? '#dcefff' : '#ffe0dc';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.lineWidth = active ? 4 : 2.5;
  ctx.strokeStyle = active ? '#ffb703' : unit.side === 'hero' ? '#1d7fd1' : '#d64541';
  ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, 7); ctx.clip();
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.72, r * 0.62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = unit.side === 'foe' && unit.key !== 'boss' ? '#a8c686' : '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.12, r * 0.46, 0, 7); ctx.fill();
  ctx.fillStyle = unit.accent;
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.3, r * 0.47, Math.PI, 0); ctx.fill();
  ctx.restore();
  if (r >= 20) outlinedText(ctx, unit.name[0], cx, cy + r * 0.62, r * 0.72, '#ffffff');
  if (unit.acted) {
    ctx.fillStyle = 'rgba(23,38,59,0.45)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    outlinedText(ctx, '✓', cx, cy, r, '#ffffff');
  }
}
