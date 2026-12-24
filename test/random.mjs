/**
 * Repeatable randomness for the tests: the same seed makes the same choices, so
 * a failure can be replayed from the seed it prints.
 */
export function random(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  return list => list[Math.floor(next() * list.length)];
}
