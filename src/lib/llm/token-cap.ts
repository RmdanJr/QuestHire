/** In-memory per-guest token budget. Resets when the server restarts, which is enough for cost control in a demo. */
export class TokenCap {
  private readonly used = new Map<string, number>();

  constructor(private readonly cap: number) {}

  remaining(key: string): number {
    return Math.max(0, this.cap - (this.used.get(key) ?? 0));
  }

  allows(key: string): boolean {
    return this.remaining(key) > 0;
  }

  record(key: string, tokens: number): void {
    this.used.set(key, (this.used.get(key) ?? 0) + Math.max(0, tokens));
  }
}

export function parseCap(value: string | undefined, fallback = 60_000): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}
