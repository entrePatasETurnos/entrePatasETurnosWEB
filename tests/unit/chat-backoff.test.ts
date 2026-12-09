import { describe, expect, it } from "vitest";
import { nextDelay, shouldGiveUp } from "@/lib/chat/backoff";

describe("nextDelay", () => {
  it("doubles from 1 s and stops at 16 s", () => {
    const middle = () => 0.5;
    expect([0, 1, 2, 3, 4, 5, 9].map((n) => nextDelay(n, middle))).toEqual([1000, 2000, 4000, 8000, 16000, 16000, 16000]);
  });

  it("adds ±20 % jitter", () => {
    expect(nextDelay(0, () => 0)).toBe(800);
    expect(nextDelay(0, () => 1)).toBe(1200);
    expect(nextDelay(4, () => 0)).toBe(12800);
    expect(nextDelay(4, () => 1)).toBe(19200);
  });
});

describe("shouldGiveUp", () => {
  it("gives up after 60 s", () => {
    expect(shouldGiveUp(0, 59_999)).toBe(false);
    expect(shouldGiveUp(0, 60_000)).toBe(true);
  });
});
