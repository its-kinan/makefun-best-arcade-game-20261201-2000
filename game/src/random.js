// Starforge Salvage — the only randomness in the game.
// A mulberry32 generator seeded once per run: the same seed plays the
// same field, so a run is reproducible tick for tick. Nothing here reads
// the clock or Math.random.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] from a generator.
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Float in [min, max) from a generator.
export function rangeFloat(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one element of an array from a generator.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
