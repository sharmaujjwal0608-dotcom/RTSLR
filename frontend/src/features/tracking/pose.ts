/**
 * Lazy singleton loader for the MediaPipe PoseLandmarker, used only when a
 * sequence model needs the signer's shoulders and wrists (TrackingSettings.withPose).
 *
 * - Same wasm runtime as the hand landmarker (`/mediapipe/wasm`).
 * - The model file is served by this app (`/models/mediapipe/float16-1/pose_landmarker_full.task`);
 *   no third-party request.
 * - Failures never stop hand tracking: frames simply carry `pose: null`.
 */
import type { PoseLandmarker, PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import type { Landmark } from "@/types/recognition";
import { MEDIAPIPE_WASM_PATH } from "./landmarker";

export const POSE_MODEL_URL = "/models/mediapipe/float16-1/pose_landmarker_full.task";

/** Options shared by the main-thread loader and the detector worker. */
export const POSE_OPTIONS = {
  runningMode: "VIDEO",
  numPoses: 1,
  minPoseDetectionConfidence: 0.5,
  minPosePresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
} as const;

export type PoseDetection = { landmarks: Landmark[]; visibility: number[] };

let instance: PoseLandmarker | null = null;
let loading: Promise<PoseLandmarker | null> | null = null;
let failed = false;
let generation = 0;
let delegateUsed: "GPU" | "CPU" | null = null;

/** Delegate the loaded pose landmarker runs on, or null when none is loaded. */
export function getPoseDelegate(): "GPU" | "CPU" | null {
  return instance ? delegateUsed : null;
}

async function create(gen: number): Promise<PoseLandmarker | null> {
  try {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH);
    const build = (delegate: "GPU" | "CPU") =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate },
        ...POSE_OPTIONS,
      });
    let pose: PoseLandmarker;
    let delegate: "GPU" | "CPU" = "GPU";
    try {
      pose = await build("GPU");
    } catch {
      delegate = "CPU";
      pose = await build("CPU");
    }
    if (gen !== generation) {
      pose.close();
      return null;
    }
    instance = pose;
    delegateUsed = delegate;
    return pose;
  } catch {
    if (gen === generation) failed = true;
    return null;
  }
}

/** The ready pose landmarker, or null while it loads (starting the load on first call) or after a failure. */
export function getPoseLandmarker(): PoseLandmarker | null {
  if (instance) return instance;
  if (!loading && !failed) loading = create(generation);
  return null;
}

export function poseLandmarkerFailed(): boolean {
  return failed;
}

export function disposePoseLandmarker(): void {
  generation++;
  loading = null;
  failed = false;
  if (instance) {
    try {
      instance.close();
    } catch {
      // Already closed.
    }
    instance = null;
  }
}

/** Converts a MediaPipe pose result to plain numbers (first pose only), or null when no body was found. */
export function toPoseDetection(r: PoseLandmarkerResult): PoseDetection | null {
  const lm = r.landmarks?.[0];
  if (!lm) return null;
  return {
    landmarks: lm.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
    visibility: lm.map((p) => p.visibility || 0),
  };
}

/** Detects the body pose on the current frame. Returns null when no body is found or detection throws. */
export function detectPose(pose: PoseLandmarker, video: HTMLVideoElement, timestampMs: number): PoseDetection | null {
  try {
    return toPoseDetection(pose.detectForVideo(video, timestampMs));
  } catch {
    return null;
  }
}
