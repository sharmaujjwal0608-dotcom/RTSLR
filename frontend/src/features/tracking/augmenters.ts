/**
 * Runs the optional FrameAugmenters (frame quality, face, …) beside hand tracking.
 *
 * - `init()` is called lazily, the first time an augmenter could run.
 * - Each augmenter runs at most every `everyMs`; between runs its last result is reused.
 * - An augmenter that throws (from init or process) or whose init resolves false is disabled and
 *   disposed. It never stops the camera or the other augmenters.
 */
import type { FrameAugmenter, FrameExtras, StageTimings } from "@/features/pipeline/contracts";
import { now as perfNow } from "./perf";

export type AugmenterStatus = "idle" | "loading" | "ready" | "disabled";

type Entry = {
  augmenter: FrameAugmenter;
  status: AugmenterStatus;
  /** Engine time of the last run, or -Infinity. */
  lastRun: number;
  last: unknown;
  hasResult: boolean;
  removed: boolean;
  error: string | null;
};

export type AugmenterInfo = { status: AugmenterStatus; error: string | null };

function describe(err: unknown): string {
  return err instanceof Error ? err.message : typeof err === "string" ? err : "unknown error";
}

function safeDispose(augmenter: FrameAugmenter): void {
  try {
    augmenter.dispose();
  } catch {
    // Disposing is best effort.
  }
}

export class AugmenterRunner {
  private entries: Entry[] = [];

  /** Replaces the list. Augmenters no longer listed are disposed; ones kept keep their state. */
  set(list: readonly FrameAugmenter[]): void {
    const keep = new Set(list);
    for (const entry of this.entries) {
      if (keep.has(entry.augmenter)) continue;
      entry.removed = true;
      // A loading one is disposed once its init settles.
      if (entry.status !== "loading") safeDispose(entry.augmenter);
    }
    const previous = new Map(this.entries.map((e) => [e.augmenter, e]));
    this.entries = list.map(
      (augmenter) =>
        previous.get(augmenter) ?? {
          augmenter,
          status: "idle",
          lastRun: -Infinity,
          last: null,
          hasResult: false,
          removed: false,
          error: null,
        },
    );
  }

  get size(): number {
    return this.entries.length;
  }

  /**
   * Runs due augmenters on the current frame and attaches every available result (fresh or cached) to
   * `extras[name]`. Returns the time spent in `process` calls, in ms.
   */
  run(
    video: HTMLVideoElement,
    timestamp: number,
    now: number,
    extras: FrameExtras,
    timings: StageTimings | undefined,
    onSample?: (name: string, ms: number) => void,
  ): number {
    let spent = 0;
    for (const entry of this.entries) {
      if (entry.status === "idle") this.startInit(entry);
      if (entry.status === "ready" && now - entry.lastRun >= entry.augmenter.everyMs) {
        entry.lastRun = now;
        const t0 = perfNow();
        try {
          entry.last = entry.augmenter.process(video, timestamp) ?? null;
          entry.hasResult = true;
        } catch (err) {
          this.disable(entry, err);
        }
        const ms = perfNow() - t0;
        spent += ms;
        onSample?.(entry.augmenter.name, ms);
        const name: string = entry.augmenter.name;
        if (timings && (name === "face" || name === "quality")) timings[name] = ms;
      }
      if (entry.status === "ready" && entry.hasResult) {
        (extras as Record<string, unknown>)[entry.augmenter.name] = entry.last;
      }
    }
    return spent;
  }

  /** Forgets cached results (new session or camera); loaded models stay loaded. */
  resetResults(): void {
    for (const entry of this.entries) {
      entry.lastRun = -Infinity;
      entry.last = null;
      entry.hasResult = false;
    }
  }

  info(): Record<string, AugmenterInfo> {
    const out: Record<string, AugmenterInfo> = {};
    for (const e of this.entries) out[e.augmenter.name] = { status: e.status, error: e.error };
    return out;
  }

  dispose(): void {
    this.set([]);
  }

  private startInit(entry: Entry): void {
    entry.status = "loading";
    let pending: Promise<boolean>;
    try {
      pending = Promise.resolve(entry.augmenter.init());
    } catch (err) {
      pending = Promise.reject(err);
    }
    pending.then(
      (ok) => {
        if (entry.removed) {
          safeDispose(entry.augmenter);
          return;
        }
        if (ok) entry.status = "ready";
        else this.disable(entry, "unavailable");
      },
      (err) => {
        if (entry.removed) {
          safeDispose(entry.augmenter);
          return;
        }
        this.disable(entry, err);
      },
    );
  }

  private disable(entry: Entry, err: unknown): void {
    entry.status = "disabled";
    entry.error = describe(err);
    entry.last = null;
    entry.hasResult = false;
    safeDispose(entry.augmenter);
  }
}
