/** Cheap abuse limits (research R8): every ask costs a model call. */

export type RateLimiter = {
  /** Records an ask at `now` if allowed and returns 0, or returns how many ms to wait. */
  take(now: number): number;
};

export function createRateLimiter(max = 10, windowMs = 60_000): RateLimiter {
  const times: number[] = [];
  return {
    take(now) {
      while (times.length > 0 && now - times[0] >= windowMs) times.shift();
      if (times.length >= max) return times[0] + windowMs - now;
      times.push(now);
      return 0;
    },
  };
}

/** Open connections per token, across the whole process. */
export class ConnectionCounter {
  private readonly counts = new Map<string, number>();

  constructor(private readonly max = 5) {}

  tryAcquire(key: string): boolean {
    const current = this.counts.get(key) ?? 0;
    if (current >= this.max) return false;
    this.counts.set(key, current + 1);
    return true;
  }

  release(key: string): void {
    const current = this.counts.get(key) ?? 0;
    if (current <= 1) this.counts.delete(key);
    else this.counts.set(key, current - 1);
  }

  count(key: string): number {
    return this.counts.get(key) ?? 0;
  }
}
