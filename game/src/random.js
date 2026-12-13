// Deterministic seeded RNG: the same seed always deals the same battle,
// which keeps screenshots reproducible and tests honest.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return ((s >>> 0) % 100000) / 100000;
    },
    int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(this.next() * list.length)]; },
    chance(p) { return this.next() < p; },
    shuffle(list) {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
}
export function seedFromQuery(search) {
  const m = /[?&]seed=(\d+)/.exec(search || '');
  return m ? Number(m[1]) : 20261213;
}
