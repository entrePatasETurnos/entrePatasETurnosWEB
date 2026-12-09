/** Reconnection pacing (research R4): 1, 2, 4, 8, 16 s (±20 %), giving up after 60 s. */

export const GIVE_UP_AFTER_MS = 60_000;
const BASE_MS = 1_000;
const MAX_MS = 16_000;
const JITTER = 0.2;

export function nextDelay(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(MAX_MS, BASE_MS * 2 ** Math.max(0, attempt));
  return Math.round(base * (1 - JITTER + 2 * JITTER * random()));
}

export function shouldGiveUp(startedAt: number, now: number): boolean {
  return now - startedAt >= GIVE_UP_AFTER_MS;
}
