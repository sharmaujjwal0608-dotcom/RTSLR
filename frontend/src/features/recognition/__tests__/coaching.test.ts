import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HINT_MIN_MS, signingHint, useSigningHint } from "../coaching";
import { unifiedLive, type UnifiedLive } from "../models/unified";

const live = (patch: Partial<UnifiedLive> = {}): UnifiedLive => ({
  t: 10_000, hands: 2, body: "full", handHeight: 0.4, raised: true, moving: false, speed: 0, segment: null,
  letters: [], lastCheck: null, wordSegmentStart: null, ...patch,
});
const check = (outcome: NonNullable<UnifiedLive["lastCheck"]>["outcome"], t: number) =>
  ({ t, outcome, ms: 900, words: [], none: 0.6, letter: 0.1, needed: 0.15 });

describe("signingHint", () => {
  it("asks first for what the model cannot work without", () => {
    expect(signingHint(null)).toBeNull();
    expect(signingHint(live({ hands: 0, raised: false, body: "none" }))).toBe("show_hands");
    expect(signingHint(live({ body: "none" }))).toBe("show_shoulders");
    expect(signingHint(live({ hands: 0, raised: false }))).toBe("show_hands");
  });

  it("tells still hands to hold and moving hands to finish, and is quiet when a letter is clear", () => {
    expect(signingHint(live())).toBe("hold_still");
    expect(signingHint(live({ moving: true }))).toBe("finish_word");
    expect(signingHint(live({ letters: [{ name: "A", score: 0.8 }] }))).toBeNull();
  });

  it("mentions a sign that matched nothing for a short while only", () => {
    expect(signingHint(live({ raised: false, lastCheck: check("no_word", 9000) }))).toBe("not_known");
    expect(signingHint(live({ raised: false, lastCheck: check("no_word", 5000) }))).toBe("show_hands");
    expect(signingHint(live({ raised: false, lastCheck: check("word", 9900) }))).toBe("show_hands");
  });
});

describe("useSigningHint", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    unifiedLive.current = null;
  });

  it("keeps each hint long enough to read", () => {
    unifiedLive.current = live();
    const { result, rerender } = renderHook(({ on }) => useSigningHint(on), { initialProps: { on: true } });
    act(() => void vi.advanceTimersByTime(250));
    expect(result.current).toBe("hold_still");
    unifiedLive.current = live({ moving: true });
    act(() => void vi.advanceTimersByTime(HINT_MIN_MS - 400));
    expect(result.current).toBe("hold_still");
    act(() => void vi.advanceTimersByTime(600));
    expect(result.current).toBe("finish_word");
    rerender({ on: false });
    expect(result.current).toBeNull();
  });
});
