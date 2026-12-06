/** mulberry32：可播种、跨平台一致 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rng = () => number;

export function shuffle<T>(input: readonly T[], rng: Rng): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sample<T>(input: readonly T[], count: number, rng: Rng): T[] {
  if (input.length <= count) return shuffle(input, rng);
  return shuffle(input, rng).slice(0, count);
}

export function pick<T>(input: readonly T[], rng: Rng): T {
  return input[Math.floor(rng() * input.length)];
}

export function weightedPick<T>(input: readonly T[], weight: (item: T) => number, rng: Rng): T {
  let total = 0;
  for (const item of input) total += Math.max(0.0001, weight(item));
  let r = rng() * total;
  for (const item of input) {
    r -= Math.max(0.0001, weight(item));
    if (r <= 0) return item;
  }
  return input[input.length - 1];
}
