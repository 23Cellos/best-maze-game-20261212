// Deterministic randomness: one seeded generator per run and per level, so a seed always
// builds the same maze, places the same gems and sends the same ghosts down the same corridors.

export function createRandom(seed) {
  let state = (seed | 0) || 1;
  return function random() {
    state = (state + 0x9e3779b9) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 16), 0x45d9f3b);
    t = Math.imul(t ^ (t >>> 16), 0x45d9f3b);
    t = t ^ (t >>> 16);
    return (t >>> 0) / 4294967296;
  };
}

export function randomInt(random, min, maxInclusive) {
  return min + Math.floor(random() * (maxInclusive - min + 1));
}

export function pickRandom(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** Stable 0..1 hash of a tile coordinate, for wall texture that never flickers between frames. */
export function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 962287) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
