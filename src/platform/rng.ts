import type { RngState } from '../types';
/** Deterministic, non-security game randomness. State is plain JSON. */
export function createRng(seed: number): RngState {
  return { algorithm: 'mulberry32-v1', value: seed >>> 0, draws: 0 };
}
export function random(rng: RngState): number {
  rng.value = (rng.value + 0x6d2b79f5) >>> 0;
  rng.draws++;
  let word = Math.imul(rng.value ^ (rng.value >>> 15), rng.value | 1);
  word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
  return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
}
export function randomInt(rng: RngState, maxExclusive: number): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive <= 0) throw new RangeError('Expected a positive integer bound');
  return Math.floor(random(rng) * maxExclusive);
}
export function shuffled<T>(rng: RngState, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
export function createStreams(seed: number) {
  return { combat: createRng(seed ^ 0x85ebca6b), reward: createRng(seed ^ 0xc2b2ae35), cast: createRng(seed ^ 0x27d4eb2f) };
}
