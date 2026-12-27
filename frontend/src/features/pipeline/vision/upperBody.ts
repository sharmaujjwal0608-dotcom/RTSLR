/**
 * Upper-body points from the 33-point MediaPipe pose (pure). Indices follow the PoseLandmarker topology;
 * "left"/"right" are the subject's sides, as MediaPipe reports them.
 */
import type { FrameFeatures, Landmark } from "@/types/recognition";
import type { FaceRegions, HolisticFrame, UpperBody } from "../contracts";

type BodyKey = Exclude<keyof UpperBody, "visibility">;

export const UPPER_BODY_INDICES: Readonly<Record<BodyKey, number>> = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
};

/** Points less visible than this are reported as null. */
export const MIN_VISIBILITY = 0.5;

export function toUpperBody(poseLandmarks: readonly Landmark[], visibility: readonly number[]): UpperBody {
  const body = { visibility: {} } as UpperBody;
  for (const key of Object.keys(UPPER_BODY_INDICES) as BodyKey[]) {
    const i = UPPER_BODY_INDICES[key];
    const p = poseLandmarks[i];
    const v = visibility[i];
    const vis = typeof v === "number" && Number.isFinite(v) ? v : 0;
    body.visibility[key] = vis;
    body[key] = p && vis >= MIN_VISIBILITY ? { x: p.x, y: p.y, z: p.z ?? 0 } : null;
  }
  return body;
}

/** Hands from the tracker (unchanged), body from `features.frame.raw?.pose`, face from the face augmenter. */
export function toHolisticFrame(features: FrameFeatures, face: FaceRegions | null): HolisticFrame {
  const pose = features.frame.raw?.pose ?? null;
  return {
    timestamp: features.timestamp,
    hands: features.frame.hands,
    body: pose ? toUpperBody(pose.landmarks, pose.visibility) : null,
    face,
  };
}
