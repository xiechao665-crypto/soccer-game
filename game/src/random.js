// A small seeded random generator (mulberry32). The world draws every
// random choice from one of these, so a match with the same seed and the
// same inputs plays out identically — the logic tests rely on that.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [min, max) drawn from `random`. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** A random integer in [min, max] drawn from `random`. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
