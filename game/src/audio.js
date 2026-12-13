// Synthesized WebAudio: sword swishes, bow twangs, ember booms, lantern
// chimes, tide swells and a soft harbour-bell loop. No audio files at all.
let ctx = null;
let muted = false;
let musicTimer = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  return ctx;
}
export function setMuted(value) { muted = value; if (muted) stopMusic(); }
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noise(dur, gain = 0.1, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noise(0.12, 0.05, 700); tone(220, 0.1, 'sine', 0.04, 180); },
  sword() { noise(0.16, 0.14, 2600); tone(180, 0.12, 'square', 0.05, 90); },
  bow() { tone(900, 0.14, 'sawtooth', 0.05, 240); noise(0.08, 0.06, 3400); },
  ember() { noise(0.4, 0.18, 500); tone(120, 0.4, 'sine', 0.16, 45); },
  spear() { noise(0.14, 0.1, 1900); tone(520, 0.12, 'triangle', 0.07, 300); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, null, i * 0.09)); },
  hurt() { tone(160, 0.16, 'square', 0.08, 80); },
  routed() { tone(392, 0.16, 'triangle', 0.1); tone(587, 0.24, 'triangle', 0.1, null, 0.1); },
  tide() { noise(0.9, 0.16, 420); tone(98, 0.9, 'sine', 0.12, 65); },
  turn() { tone(440, 0.1, 'triangle', 0.07); tone(587, 0.12, 'triangle', 0.07, null, 0.08); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, null, i * 0.18)); },
  denied() { tone(140, 0.12, 'square', 0.06); },
};

// Harbour bells: a slow pentatonic pattern under the battle.
const BELLS = [392, 440, 523, 587, 523, 440, 349, 440];
let bellStep = 0;
export function startMusic() {
  if (!ctx || muted || musicTimer) return;
  musicTimer = setInterval(() => {
    if (muted) return;
    tone(BELLS[bellStep % BELLS.length], 1.4, 'sine', 0.028);
    if (bellStep % 4 === 0) tone(196, 2.2, 'sine', 0.03);
    bellStep++;
  }, 1150);
}
export function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
