/**
 * Main-thread client of `detect.worker.ts` (TrackingSettings.detectInWorker, off by default).
 *
 * One shared worker per page (like the shared main-thread landmarker): models load once and survive
 * stop/start. The engine keeps at most one frame in flight and drops camera frames while the worker is
 * busy, so the main thread only pays for grabbing the frame (VideoFrame, or ImageBitmap as a fallback).
 * Any failure rejects; the engine then falls back to main-thread detection.
 */
import type { DetectorFrame, FromWorker, ToWorker } from "./detectorProtocol";
import { getHandModelUrl, MEDIAPIPE_WASM_PATH, prefersCpuDelegate, type LandmarkerDelegate } from "./landmarker";
import { POSE_MODEL_URL, type PoseDetection } from "./pose";
import type { RawHandDetection } from "./types";

/** The subset of `Worker` used here (a fake in tests). */
export type WorkerLike = {
  postMessage(message: ToWorker, transfer?: Transferable[]): void;
  addEventListener(type: "message" | "error" | "messageerror", listener: (event: Event) => void): void;
  terminate(): void;
};

export type WorkerFactory = () => WorkerLike;

export type WorkerDetection = {
  hands: RawHandDetection[];
  pose?: PoseDetection | null;
  handsMs: number;
  poseMs?: number;
  poseDelegate: LandmarkerDelegate | null;
};

/** Ready + model download can be slow on a first visit; a hung worker must not block forever. */
export const WORKER_INIT_TIMEOUT_MS = 60_000;
/** A frame that takes this long means the worker is stuck. */
export const WORKER_FRAME_TIMEOUT_MS = 5_000;

export const defaultWorkerFactory: WorkerFactory = () =>
  new Worker(new URL("./detect.worker.ts", import.meta.url), { type: "module", name: "rtslr-detector" });

/** True when this browser can run detection in a worker (frame transfer + OffscreenCanvas). */
export function workerDetectionSupported(): boolean {
  return (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    (typeof VideoFrame !== "undefined" || typeof createImageBitmap === "function")
  );
}

/** Grabs the current video frame as a transferable object. */
export async function captureFrame(video: HTMLVideoElement, timestamp: number): Promise<DetectorFrame> {
  if (typeof VideoFrame !== "undefined") {
    try {
      return new VideoFrame(video, { timestamp: Math.round(timestamp * 1000) });
    } catch {
      // Fall through to ImageBitmap (e.g. the element is not ready for VideoFrame).
    }
  }
  return createImageBitmap(video);
}

type Pending = {
  resolve: (r: WorkerDetection) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class WorkerDetector {
  private worker: WorkerLike | null;
  private ready: Promise<LandmarkerDelegate> | null = null;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private dead: Error | null = null;
  private onReady: ((d: LandmarkerDelegate) => void) | null = null;
  private onInitError: ((e: Error) => void) | null = null;
  handsDelegate: LandmarkerDelegate | null = null;
  poseDelegate: LandmarkerDelegate | null = null;

  constructor(factory: WorkerFactory) {
    this.worker = factory();
    this.worker.addEventListener("message", (e) => this.onMessage((e as MessageEvent<FromWorker>).data));
    this.worker.addEventListener("error", (e) => {
      const message = (e as ErrorEvent).message || "the detector worker failed";
      this.kill(new Error(message));
    });
    this.worker.addEventListener("messageerror", () => this.kill(new Error("detector worker message error")));
  }

  get busy(): boolean {
    return this.pending.size > 0;
  }

  get failed(): Error | null {
    return this.dead;
  }

  /** Loads the models in the worker. Shared by concurrent callers. */
  init(): Promise<LandmarkerDelegate> {
    if (this.dead) return Promise.reject(this.dead);
    if (this.ready) return this.ready;
    this.ready = new Promise<LandmarkerDelegate>((resolve, reject) => {
      const timer = setTimeout(() => this.kill(new Error("the detector worker did not start in time")), WORKER_INIT_TIMEOUT_MS);
      this.onReady = (d) => {
        clearTimeout(timer);
        resolve(d);
      };
      this.onInitError = (e) => {
        clearTimeout(timer);
        reject(e);
      };
    });
    this.ready.catch(() => undefined);
    this.worker?.postMessage({
      type: "init",
      wasmPath: absoluteUrl(MEDIAPIPE_WASM_PATH),
      handModelUrl: absoluteUrl(getHandModelUrl()),
      poseModelUrl: absoluteUrl(POSE_MODEL_URL),
      preferCpu: prefersCpuDelegate(),
    });
    return this.ready;
  }

  /** Sends one frame (transferred: do not use it afterwards). */
  detect(frame: DetectorFrame, timestamp: number, withPose: boolean, contact: boolean): Promise<WorkerDetection> {
    if (this.dead || !this.worker) {
      closeFrame(frame);
      return Promise.reject(this.dead ?? new Error("detector worker disposed"));
    }
    const id = this.nextId++;
    return new Promise<WorkerDetection>((resolve, reject) => {
      const timer = setTimeout(() => this.kill(new Error("the detector worker stopped answering")), WORKER_FRAME_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.worker!.postMessage({ type: "frame", id, frame, timestamp, withPose, contact }, [frame as unknown as Transferable]);
      } catch (err) {
        closeFrame(frame);
        this.kill(err instanceof Error ? err : new Error("could not send the frame to the worker"));
      }
    });
  }

  dispose(): void {
    this.kill(new Error("detector worker disposed"));
  }

  private onMessage(msg: FromWorker): void {
    switch (msg.type) {
      case "ready":
        this.handsDelegate = msg.handsDelegate;
        this.onReady?.(msg.handsDelegate);
        break;
      case "init_error":
        this.kill(new Error(`detector worker could not load: ${msg.message}`));
        break;
      case "result": {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        clearTimeout(p.timer);
        this.poseDelegate = msg.poseDelegate;
        p.resolve({
          hands: msg.hands,
          ...("pose" in msg ? { pose: msg.pose } : {}),
          handsMs: msg.handsMs,
          ...(msg.poseMs !== undefined ? { poseMs: msg.poseMs } : {}),
          poseDelegate: msg.poseDelegate,
        });
        break;
      }
      case "frame_error":
        this.kill(new Error(`detector worker failed on a frame: ${msg.message}`));
        break;
    }
  }

  /** Terminates the worker and rejects everything outstanding. Idempotent. */
  private kill(err: Error): void {
    if (this.dead) return;
    this.dead = err;
    this.onInitError?.(err);
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
    const worker = this.worker;
    this.worker = null;
    if (worker) {
      try {
        worker.postMessage({ type: "dispose" });
      } catch {
        // Already gone.
      }
      try {
        worker.terminate();
      } catch {
        // Already gone.
      }
    }
  }
}

function closeFrame(frame: DetectorFrame): void {
  try {
    frame.close();
  } catch {
    // Already closed or transferred.
  }
}

/** Worker scripts live under /_next/…: make root-relative model URLs absolute so they resolve the same. */
function absoluteUrl(url: string): string {
  if (typeof location === "undefined") return url;
  try {
    return new URL(url, location.href).href;
  } catch {
    return url;
  }
}

let shared: WorkerDetector | null = null;

/** The page-wide detector worker, created on first use (or again after a failure). */
export function getSharedWorkerDetector(factory: WorkerFactory = defaultWorkerFactory): WorkerDetector {
  if (!shared || shared.failed) shared = new WorkerDetector(factory);
  return shared;
}

export function disposeSharedWorkerDetector(): void {
  shared?.dispose();
  shared = null;
}
