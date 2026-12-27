import { describe, expect, it } from "vitest";
import { percentile, PerfRecorder, RingBuffer } from "./perf";

describe("RingBuffer", () => {
  it("keeps only the newest samples", () => {
    const ring = new RingBuffer(3);
    for (const v of [1, 2, 3, 4, 5]) ring.push(v);
    expect(ring.size).toBe(3);
    expect(Array.from(ring.values()).sort()).toEqual([3, 4, 5]);
    expect(ring.oldest()).toBe(3);
    expect(ring.newest()).toBe(5);
  });
});

describe("PerfRecorder", () => {
  it("reports nearest-rank p50/p95 and fps", () => {
    const perf = new PerfRecorder(100);
    for (let i = 1; i <= 100; i++) {
      perf.record("hands", i);
      perf.frame(i * 50);
    }
    const stats = perf.stats();
    expect(stats.hands).toEqual({ p50: 50, p95: 95, mean: 50.5, samples: 100 });
    expect(perf.fps()).toBe(20);
    expect(stats.pose).toBeUndefined();
    perf.reset();
    expect(perf.stats()).toEqual({});
    expect(perf.fps()).toBe(0);
  });

  it("ignores non-finite samples", () => {
    const perf = new PerfRecorder(4);
    perf.record("total", Number.NaN);
    expect(perf.stats()).toEqual({});
    expect(percentile([], 0.5)).toBe(0);
  });
});
