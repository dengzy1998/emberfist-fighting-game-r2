// EMBERFIST — seeded RNG (mulberry32) so demo scenes are deterministic.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick `n` distinct items from `arr` using `rand`. */
export function pickDistinct(arr, n, rand) {
  const pool = arr.slice();
  const out = [];
  while (pool.length > 0 && out.length < n) {
    out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  return out;
}
