/** Small seeded generator (mulberry32), so every match can be replayed exactly. */
export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Bell-shaped error, roughly standard normal and never beyond 3. */
  const spread = () => (next() + next() + next() + next() + next() + next() - 3) * Math.SQRT2;
  return { next, spread };
}
