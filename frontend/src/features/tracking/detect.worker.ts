/**
 * Detector worker (TrackingSettings.detectInWorker): runs the MediaPipe hand and pose landmarkers off the
 * main thread. Frames arrive as transferred VideoFrame/ImageBitmap objects; only landmark numbers go back,
 * converted by the same functions the main-thread path uses, so frame.raw is identical for the same
 * detections.
 *
 * Next.js bundles this as a module worker. MediaPipe loads its wasm loader with `importScripts`, which
 * module workers refuse with a TypeError; it then calls `self.import(url)` when defined. We define it with
 * a bundler-ignored dynamic import and ask for the ES-module build of the loader
 * (`forVisionTasks(path, true)` → `vision_wasm_module_internal.js`).
 */
import type { HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";
import type { FromWorker, ToWorker } from "./detectorProtocol";
import {
  CONTACT_HAND_THRESHOLDS,
  DEFAULT_HAND_THRESHOLDS,
  handLandmarkerOptions,
  toDetections,
  type LandmarkerDelegate,
} from "./landmarker";
import { POSE_OPTIONS, toPoseDetection } from "./pose";

type Ctx = {
  postMessage(message: FromWorker): void;
  addEventListener(type: "message", listener: (event: MessageEvent<ToWorker>) => void): void;
  close(): void;
  import?: (url: string) => Promise<unknown>;
};
const ctx = self as unknown as Ctx;

ctx.import = (url: string) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);

type Vision = typeof import("@mediapipe/tasks-vision");
type Fileset = Awaited<ReturnType<Vision["FilesetResolver"]["forVisionTasks"]>>;

let vision: Vision | null = null;
let fileset: Fileset | null = null;
let hands: HandLandmarker | null = null;
let contact = false;
let poseModelUrl = "";
let pose: PoseLandmarker | null = null;
let poseDelegate: LandmarkerDelegate | null = null;
let poseLoading = false;
let poseFailed = false;
let lastTs = 0;

function describe(err: unknown): string {
  return err instanceof Error ? err.message : typeof err === "string" ? err : "unknown error";
}

async function withFallback<T>(preferCpu: boolean, build: (d: LandmarkerDelegate) => Promise<T>) {
  const first: LandmarkerDelegate = preferCpu ? "CPU" : "GPU";
  try {
    return { value: await build(first), delegate: first };
  } catch (err) {
    if (first === "CPU") throw err;
    return { value: await build("CPU"), delegate: "CPU" as LandmarkerDelegate };
  }
}

async function init(msg: Extract<ToWorker, { type: "init" }>): Promise<void> {
  try {
    vision = await import("@mediapipe/tasks-vision");
    fileset = await vision.FilesetResolver.forVisionTasks(msg.wasmPath, true);
    const v = vision;
    const fs = fileset;
    const built = await withFallback(msg.preferCpu, (delegate) =>
      v.HandLandmarker.createFromOptions(fs, handLandmarkerOptions(msg.handModelUrl, delegate)),
    );
    hands = built.value;
    poseModelUrl = msg.poseModelUrl;
    ctx.postMessage({ type: "ready", handsDelegate: built.delegate });
  } catch (err) {
    ctx.postMessage({ type: "init_error", message: describe(err) });
  }
}

/** Starts loading the pose model once; frames carry `pose: null` until it is ready (as on the main thread). */
function ensurePose(): PoseLandmarker | null {
  if (pose || poseLoading || poseFailed || !vision || !fileset) return pose;
  poseLoading = true;
  const v = vision;
  const fs = fileset;
  withFallback(false, (delegate) =>
    v.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: poseModelUrl, delegate }, ...POSE_OPTIONS }),
  ).then(
    (built) => {
      pose = built.value;
      poseDelegate = built.delegate;
      poseLoading = false;
    },
    () => {
      poseFailed = true;
      poseLoading = false;
    },
  );
  return null;
}

async function detect(msg: Extract<ToWorker, { type: "frame" }>): Promise<void> {
  const frame = msg.frame;
  try {
    if (!hands) throw new Error("hand landmarker is not loaded");
    if (msg.contact !== contact) {
      await hands.setOptions(msg.contact ? CONTACT_HAND_THRESHOLDS : DEFAULT_HAND_THRESHOLDS);
      contact = msg.contact;
    }
    const timestamp = Math.max(msg.timestamp, lastTs + 0.01);
    lastTs = timestamp;
    const t0 = performance.now();
    const detections = toDetections(hands.detectForVideo(frame, timestamp));
    const handsMs = performance.now() - t0;
    let poseResult: FromWorker & { type: "result" } = {
      type: "result",
      id: msg.id,
      hands: detections,
      poseDelegate,
      handsMs,
    };
    if (msg.withPose) {
      const landmarker = ensurePose();
      let detected = null;
      let poseMs: number | undefined;
      if (landmarker) {
        const t1 = performance.now();
        try {
          detected = toPoseDetection(landmarker.detectForVideo(frame, timestamp));
        } catch {
          detected = null;
        }
        poseMs = performance.now() - t1;
      }
      poseResult = { ...poseResult, pose: detected, poseDelegate, ...(poseMs !== undefined ? { poseMs } : {}) };
    }
    ctx.postMessage(poseResult);
  } catch (err) {
    ctx.postMessage({ type: "frame_error", id: msg.id, message: describe(err) });
  } finally {
    try {
      frame.close();
    } catch {
      // Already closed.
    }
  }
}

function dispose(): void {
  for (const task of [hands, pose]) {
    try {
      task?.close();
    } catch {
      // Already closed.
    }
  }
  hands = null;
  pose = null;
  ctx.close();
}

// Messages are handled strictly in order: the engine keeps at most one frame in flight.
let queue: Promise<void> = Promise.resolve();
ctx.addEventListener("message", (event) => {
  const msg = event.data;
  queue = queue.then(() => {
    if (msg.type === "init") return init(msg);
    if (msg.type === "frame") return detect(msg);
    dispose();
  });
});
