/**
 * Occlusion cues (Agent 3): hand-hand overlap, hand near the face, and held-over hands.
 *
 * - handsIoU: intersection-over-union of the two hands' 2-D landmark bounding boxes (IoU is invariant to the
 *   aspect correction, so raw image coordinates are used).
 * - handNearFace: any landmark of either hand within the face radius of the face centre. Face from, in order:
 *   FaceRegions extras (eye + lip centroid; radius = faceExtrasRadius x the regions' extent), pose nose
 *   (radius = faceRadiusShoulders x shoulder width), pose eye midpoint (radius = faceRadiusEyes x eye distance).
 *   Pose points need visibility >= minVisibility.
 * - heldOver: the tracker reports more hands than the detector found this frame (frame.hands vs frame.raw.hands),
 *   i.e. at least one hand is held over from an earlier frame. False when frame.raw is absent (unknown).
 */
import type { FaceRegions, OcclusionState } from "@/features/pipeline/contracts";
import type { HandFrame, Landmark } from "@/types/recognition";

export type OcclusionConfig = {
  /** Pose visibility needed for the nose / eyes. Default 0.5. */
  minVisibility: number;
  /** Face radius from the nose, in shoulder widths. Default 0.45. */
  faceRadiusShoulders: number;
  /** Face radius from the pose eyes, in eye distances. Default 2.5. */
  faceRadiusEyes: number;
  /** Face radius from FaceRegions, as a multiple of the regions' largest distance from their centroid. Default 1.6. */
  faceExtrasRadius: number;
};

export const DEFAULT_OCCLUSION_CONFIG: OcclusionConfig = {
  minVisibility: 0.5,
  faceRadiusShoulders: 0.45,
  faceRadiusEyes: 2.5,
  faceExtrasRadius: 1.6,
};

const NOSE = 0;
const L_EYE = 2;
const R_EYE = 5;

/** IoU of two hands' 2-D bounding boxes (0 when they do not overlap). */
export function bboxIoU(a: readonly Landmark[], b: readonly Landmark[]): number {
  let ax0 = Infinity, ay0 = Infinity, ax1 = -Infinity, ay1 = -Infinity;
  for (const p of a) {
    if (p.x < ax0) ax0 = p.x;
    if (p.x > ax1) ax1 = p.x;
    if (p.y < ay0) ay0 = p.y;
    if (p.y > ay1) ay1 = p.y;
  }
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const p of b) {
    if (p.x < bx0) bx0 = p.x;
    if (p.x > bx1) bx1 = p.x;
    if (p.y < by0) by0 = p.y;
    if (p.y > by1) by1 = p.y;
  }
  const iw = Math.min(ax1, bx1) - Math.max(ax0, bx0);
  const ih = Math.min(ay1, by1) - Math.max(ay0, by0);
  if (!(iw > 0 && ih > 0)) return 0;
  const inter = iw * ih;
  const union = (ax1 - ax0) * (ay1 - ay0) + (bx1 - bx0) * (by1 - by0) - inter;
  return union > 0 ? inter / union : 0;
}

/** Face centre and radius in aspect-corrected units, or null. `shoulderWidth` in image heights (NaN if unknown). */
export function faceZone(
  frame: HandFrame,
  face: FaceRegions | null | undefined,
  shoulderWidth: number,
  aspect: number,
  config: OcclusionConfig = DEFAULT_OCCLUSION_CONFIG,
): { x: number; y: number; r: number } | null {
  if (face) {
    let n = 0, sx = 0, sy = 0;
    for (const region of [face.leftEye, face.rightEye, face.lips]) {
      for (const p of region) {
        sx += p.x * aspect;
        sy += p.y;
        n++;
      }
    }
    if (n > 0) {
      const cx = sx / n, cy = sy / n;
      let maxD = 0;
      for (const region of [face.leftEye, face.rightEye, face.lips]) {
        for (const p of region) maxD = Math.max(maxD, Math.hypot(p.x * aspect - cx, p.y - cy));
      }
      if (maxD > 0) return { x: cx, y: cy, r: maxD * config.faceExtrasRadius };
    }
  }
  const pose = frame.raw?.pose;
  if (!pose || pose.landmarks.length <= R_EYE) return null;
  const vis = (k: number) => (pose.visibility[k] ?? 0) >= config.minVisibility;
  const lm = pose.landmarks;
  if (vis(NOSE) && Number.isFinite(shoulderWidth) && shoulderWidth > 0) {
    return { x: lm[NOSE].x * aspect, y: lm[NOSE].y, r: config.faceRadiusShoulders * shoulderWidth };
  }
  if (vis(L_EYE) && vis(R_EYE)) {
    const d = Math.hypot((lm[L_EYE].x - lm[R_EYE].x) * aspect, lm[L_EYE].y - lm[R_EYE].y);
    if (d > 0) {
      return { x: ((lm[L_EYE].x + lm[R_EYE].x) / 2) * aspect, y: (lm[L_EYE].y + lm[R_EYE].y) / 2, r: config.faceRadiusEyes * d };
    }
  }
  return null;
}

export function computeOcclusion(
  frame: HandFrame,
  face: FaceRegions | null | undefined,
  shoulderWidth: number,
  aspect: number,
  config: OcclusionConfig = DEFAULT_OCCLUSION_CONFIG,
): OcclusionState {
  const hands = frame.hands;
  const handsIoU = hands.length >= 2 ? bboxIoU(hands[0].landmarks, hands[1].landmarks) : 0;

  let handNearFace = false;
  if (hands.length > 0) {
    const zone = faceZone(frame, face, shoulderWidth, aspect, config);
    if (zone) {
      const r2 = zone.r * zone.r;
      outer: for (const h of hands) {
        for (const p of h.landmarks) {
          const dx = p.x * aspect - zone.x, dy = p.y - zone.y;
          if (dx * dx + dy * dy <= r2) {
            handNearFace = true;
            break outer;
          }
        }
      }
    }
  }

  const heldOver = !!frame.raw && hands.length > frame.raw.hands.length;
  return { handsOverlap: handsIoU > 0, handsIoU, handNearFace, heldOver };
}
