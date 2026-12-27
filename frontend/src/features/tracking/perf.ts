/**
 * Per-stage frame timings for the TrackingEngine (`engine.getPerfStats()`).
 *
 * Every stage keeps the last `capacity` samples in a preallocated ring buffer,
 * so recording a sample never allocates. Percentiles are computed only when
 * stats are requested (a copy is sorted then), never per frame.
 */

export const PERF_STAGES = [
  /** Main-thread cost of grabbing the frame for the detector worker (worker mode only). */
  "capture",
  /** Hand landmark detection (main thread, or inside the worker in worker mode). */
  "hands",
  /** Body pose detection (only while TrackingSettings.withPose). */
  "pose",
  /** Frame handed to the worker until its result arrived (worker mode only). */
  "latency",
  /** All augmenters that ran on the frame, together. */
  "augmenters",
  /** Association + smoothing of hand identities. */
  "track",
  /** extractFrameFeatures. */
  "features",
  /** All onFrame listeners (models, recognisers, UI sinks). */
  "listeners",
  /** Canvas overlay drawing (≈0 when skipped). */
  "overlay",
  /** Whole main-thread frame handler. In worker mode detection is not included (see `latency`). */
  "total",
] as const;

export type PerfStage = (typeof PERF_STAGES)[number];

export type StageStats = { p50: number; p95: number; mean: number; samples: number };

export class RingBuffer {
  private readonly data: Float64Array;
  private next = 0;
  private count = 0;

  constructor(readonly capacity: number) {
    this.data = new Float64Array(capacity);
  }

  push(value: number): void {
    this.data[this.next] = value;
    this.next = (this.next + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  get size(): number {
    return this.count;
  }

  clear(): void {
    this.next = 0;
    this.count = 0;
  }

  /** Oldest sample still held. */
  oldest(): number {
    return this.data[(this.next - this.count + this.capacity) % this.capacity];
  }

  newest(): number {
    return this.data[(this.next - 1 + this.capacity) % this.capacity];
  }

  /** Copies the held samples (unordered) into a new array. */
  values(): Float64Array {
    return this.data.slice(0, this.count);
  }
}

/** Nearest-rank percentile of an ascending array (q in 0..1). */
export function percentile(sorted: ArrayLike<number>, q: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[rank];
}

export function summarize(ring: RingBuffer): StageStats {
  const values = ring.values().sort();
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return {
    p50: round(percentile(values, 0.5)),
    p95: round(percentile(values, 0.95)),
    mean: values.length ? round(sum / values.length) : 0,
    samples: values.length,
  };
}

export class PerfRecorder {
  private readonly stages = new Map<string, RingBuffer>();
  private readonly frameTimes: RingBuffer;
  private frameCount = 0;

  constructor(private readonly capacity = 120) {
    for (const stage of PERF_STAGES) this.stages.set(stage, new RingBuffer(capacity));
    this.frameTimes = new RingBuffer(capacity);
  }

  /** Records one sample; `stage` may also be a custom key such as `augmenter:face`. */
  record(stage: PerfStage | (string & {}), ms: number): void {
    if (!Number.isFinite(ms)) return;
    let ring = this.stages.get(stage);
    if (!ring) {
      ring = new RingBuffer(this.capacity);
      this.stages.set(stage, ring);
    }
    ring.push(ms);
  }

  /** Marks a delivered frame (for fps). */
  frame(now: number): void {
    this.frameTimes.push(now);
    this.frameCount++;
  }

  /** Frames per second over the buffered frame times. */
  fps(): number {
    const n = this.frameTimes.size;
    if (n < 2) return 0;
    const span = this.frameTimes.newest() - this.frameTimes.oldest();
    return span > 0 ? Math.round(((n - 1) * 10000) / span) / 10 : 0;
  }

  get frames(): number {
    return this.frameCount;
  }

  /** Stages with at least one sample (custom keys included). */
  stats(): Record<string, StageStats> {
    const out: Record<string, StageStats> = {};
    for (const [stage, ring] of this.stages) if (ring.size > 0) out[stage] = summarize(ring);
    return out;
  }

  reset(): void {
    for (const ring of this.stages.values()) ring.clear();
    this.frameTimes.clear();
    this.frameCount = 0;
  }
}

export const now: () => number =
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? () => performance.now()
    : () => Date.now();
