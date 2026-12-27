/**
 * Face augmenter (pipeline stage 2, Agent 2): MediaPipe FaceLandmarker (`@mediapipe/tasks-vision` 1.2.3).
 *
 * - Same wasm runtime as the hand landmarker (`/mediapipe/wasm`); the library is imported lazily.
 * - The model comes from NEXT_PUBLIC_FACE_MODEL_URL, else from the site itself (`public/models/mediapipe`, the
 *   unchanged float16 model from Google; fetched at init, not bundled).
 * - GPU delegate first, CPU if GPU creation fails. `init` resolves false on any failure, never rejects.
 * - Runs at most every 100 ms by default: the face is for future non-manual markers and must not slow hands.
 * - Each augmenter owns its landmarker, so the strictly-increasing timestamp rule is enforced per instance.
 */
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import type { Landmark } from "@/types/recognition";
import type { FaceRegions, FrameAugmenter } from "../contracts";
import { toFaceRegions } from "./faceRegions";

export const DEFAULT_FACE_MODEL_URL =
  "/models/mediapipe/float16-1/face_landmarker.task";

/** Same path as `MEDIAPIPE_WASM_PATH` in features/tracking/landmarker.ts. */
const WASM_PATH = "/mediapipe/wasm";

export function getFaceModelUrl(): string {
  return process.env.NEXT_PUBLIC_FACE_MODEL_URL || DEFAULT_FACE_MODEL_URL;
}

export type FaceAugmenterOptions = {
  /** Minimum ms between runs. Default 100. */
  everyMs?: number;
  /** Overrides NEXT_PUBLIC_FACE_MODEL_URL / the default URL. */
  modelUrl?: string;
  /** After this many consecutive detection errors the landmarker is closed and process() returns null. Default 3. */
  maxConsecutiveErrors?: number;
};

export function createFaceAugmenter(opts: FaceAugmenterOptions = {}): FrameAugmenter<FaceRegions> & {
  /** Delegate in use once ready, else null. */
  readonly delegate: "GPU" | "CPU" | null;
} {
  const maxErrors = opts.maxConsecutiveErrors ?? 3;
  let landmarker: FaceLandmarker | null = null;
  let delegate: "GPU" | "CPU" | null = null;
  let loading: Promise<boolean> | null = null;
  let generation = 0;
  let lastTs = -Infinity;
  let errors = 0;

  async function load(gen: number): Promise<boolean> {
    try {
      const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
      const build = (d: "GPU" | "CPU") =>
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: opts.modelUrl || getFaceModelUrl(), delegate: d },
          runningMode: "VIDEO",
          numFaces: 1,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: true,
        });
      let created: FaceLandmarker;
      let used: "GPU" | "CPU" = "GPU";
      try {
        created = await build("GPU");
      } catch {
        used = "CPU";
        created = await build("CPU");
      }
      if (gen !== generation) {
        try {
          created.close();
        } catch {
          // Already closed.
        }
        return false;
      }
      landmarker = created;
      delegate = used;
      lastTs = -Infinity;
      errors = 0;
      return true;
    } catch {
      if (gen === generation) loading = null; // Allow a later retry.
      return false;
    }
  }

  function close(): void {
    if (landmarker) {
      try {
        landmarker.close();
      } catch {
        // Already closed.
      }
    }
    landmarker = null;
    delegate = null;
  }

  return {
    name: "face",
    everyMs: opts.everyMs ?? 100,
    get delegate() {
      return delegate;
    },
    init(): Promise<boolean> {
      if (landmarker) return Promise.resolve(true);
      if (!loading) loading = load(generation);
      return loading;
    },
    process(video: HTMLVideoElement, timestamp: number): FaceRegions | null {
      if (!landmarker) return null;
      try {
        if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
        // MediaPipe VIDEO mode rejects non-increasing timestamps.
        const ts = Number.isFinite(timestamp) && timestamp > lastTs ? timestamp : lastTs + 1;
        lastTs = ts;
        const result = landmarker.detectForVideo(video, ts);
        errors = 0;
        const mesh = result.faceLandmarks?.[0];
        if (!mesh || mesh.length === 0) return null;
        const landmarks: Landmark[] = mesh.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 }));
        const matrix = result.facialTransformationMatrixes?.[0] ?? null;
        return toFaceRegions(landmarks, matrix, video.videoWidth / video.videoHeight);
      } catch {
        errors++;
        if (errors >= maxErrors) {
          // Stop trying on this instance; a new init() reloads (loading is cleared so it can retry).
          generation++;
          loading = null;
          close();
        }
        return null;
      }
    },
    dispose(): void {
      generation++;
      loading = null;
      close();
    },
  };
}
