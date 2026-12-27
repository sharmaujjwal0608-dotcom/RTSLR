/**
 * Messages between the TrackingEngine and `detect.worker.ts` (TrackingSettings.detectInWorker).
 * Only frames go in and only landmark numbers come out.
 */
import type { LandmarkerDelegate } from "./landmarker";
import type { PoseDetection } from "./pose";
import type { RawHandDetection } from "./types";

export type DetectorFrame = ImageBitmap | VideoFrame;

export type ToWorker =
  | {
      type: "init";
      wasmPath: string;
      handModelUrl: string;
      poseModelUrl: string;
      /** Start on the CPU delegate (a GPU failure was reported earlier). */
      preferCpu: boolean;
    }
  | {
      type: "frame";
      id: number;
      /** Transferred; the worker closes it. */
      frame: DetectorFrame;
      timestamp: number;
      withPose: boolean;
      /** Use the contact hand thresholds (see landmarker.ts). */
      contact: boolean;
    }
  | { type: "dispose" };

export type FromWorker =
  | { type: "ready"; handsDelegate: LandmarkerDelegate }
  | { type: "init_error"; message: string }
  | {
      type: "result";
      id: number;
      hands: RawHandDetection[];
      /** Undefined when pose was not requested; null when no body was found or pose is still loading. */
      pose?: PoseDetection | null;
      poseDelegate: LandmarkerDelegate | null;
      handsMs: number;
      poseMs?: number;
    }
  | { type: "frame_error"; id: number; message: string };
