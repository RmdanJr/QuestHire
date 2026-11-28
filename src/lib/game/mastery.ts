export const CLEAR_THRESHOLD = 70;

const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

/** Blend the old mastery with a new round (ratio 0..1). A good round always helps, a bad one hurts less. */
export function updateMastery(current: number, ratio: number): number {
  const r = Math.min(1, Math.max(0, Number.isNaN(ratio) ? 0 : ratio));
  return clamp(current * 0.4 + r * 100 * 0.6);
}

export function isCleared(mastery: number): boolean {
  return mastery >= CLEAR_THRESHOLD;
}
