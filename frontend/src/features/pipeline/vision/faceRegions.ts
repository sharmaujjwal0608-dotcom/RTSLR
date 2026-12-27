/**
 * Face regions and non-manual-marker estimates from the MediaPipe FaceLandmarker 478-point mesh (pure).
 *
 * Index sources (all standard MediaPipe Face Mesh topology; the 478-point model adds iris points 468..477
 * after the 468-point mesh and keeps these indices):
 * - Eye, eyebrow and lip sets: `FACEMESH_LEFT_EYE`, `FACEMESH_RIGHT_EYE`, `FACEMESH_LEFT_EYEBROW`,
 *   `FACEMESH_RIGHT_EYEBROW`, `FACEMESH_LIPS` in mediapipe/python/solutions/face_mesh_connections.py
 *   (the same sets as `FaceLandmarker.FACE_LANDMARKS_*` in @mediapipe/tasks-vision), de-duplicated in
 *   contour order.
 * - Eyelid / corner points (159/145/33/133 right, 386/374/362/263 left), inner-lip points (13/14/78/308),
 *   forehead 10, chin 152 and nose tip 1: the canonical face model landmarks used by MediaPipe's own
 *   eye-aspect / mouth examples.
 * "Left"/"right" are the subject's sides (MediaPipe convention): the subject's left eye appears on the
 * image's right in an unmirrored frame.
 */
import type { Landmark } from "@/types/recognition";
import type { FaceRegions } from "../contracts";

export const LEFT_EYE_INDICES = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466] as const;
export const RIGHT_EYE_INDICES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246] as const;
export const LEFT_EYEBROW_INDICES = [276, 283, 282, 295, 285, 300, 293, 334, 296, 336] as const;
export const RIGHT_EYEBROW_INDICES = [46, 53, 52, 65, 55, 70, 63, 105, 66, 107] as const;
export const LIPS_INDICES = [
  // Outer contour.
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185,
  // Inner contour.
  78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191,
] as const;

const EYE = {
  right: { upper: 159, lower: 145, outer: 33, inner: 133, brow: 105 },
  left: { upper: 386, lower: 374, outer: 263, inner: 362, brow: 334 },
} as const;
const MOUTH = { upper: 13, lower: 14, left: 308, right: 78 } as const;
const FOREHEAD = 10;
const CHIN = 152;

/** Eyelid gap / eye width of a fully open eye; maps to openness 1. */
export const EYE_OPEN_RATIO = 0.3;
/** Inner-lip gap / mouth width of a wide-open mouth; maps to openness 1. */
export const MOUTH_OPEN_RATIO = 0.6;

/** Accepts MediaPipe's `Matrix` ({ data }) or a flat 16-element array. Column-major (MediaPipe MatrixData default). */
export type TransformMatrix = { data: ArrayLike<number> } | ArrayLike<number>;

const RAD2DEG = 180 / Math.PI;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

type Vec3 = [number, number, number];

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm(a: Vec3): number {
  return Math.sqrt(dot(a, a));
}
function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/**
 * Euler angles in degrees from a rotation given by its columns (x, y, z axes of the face in camera space,
 * camera space: x right, y up, z towards the viewer). Decomposition R = Rz·Ry·Rx.
 * yaw + = face turned towards image +x; pitch + = face down; roll + = clockwise as seen in the image.
 */
function eulerFromColumns(cx: Vec3, cy: Vec3, cz: Vec3): { yaw: number; pitch: number; roll: number } | null {
  const nx = norm(cx);
  const ny = norm(cy);
  const nz = norm(cz);
  if (!(nx > 1e-9 && ny > 1e-9 && nz > 1e-9)) return null;
  // r[row][col]; column c is axis c. Normalising removes any uniform scale in the transform.
  const r00 = cx[0] / nx;
  const r10 = cx[1] / nx;
  const r20 = cx[2] / nx;
  const r21 = cy[2] / ny;
  const r22 = cz[2] / nz;
  const yaw = Math.asin(clamp(-r20, -1, 1)) * RAD2DEG;
  const pitch = Math.atan2(r21, r22) * RAD2DEG;
  const roll = -Math.atan2(r10, r00) * RAD2DEG;
  if (![yaw, pitch, roll].every(Number.isFinite)) return null;
  // `+ 0` turns -0 into 0.
  return { yaw: yaw + 0, pitch: pitch + 0, roll: roll + 0 };
}

/** Head pose from MediaPipe's 4x4 facial transformation matrix (column-major). */
export function headPoseFromMatrix(matrix: TransformMatrix): { yaw: number; pitch: number; roll: number } | null {
  const d = "data" in (matrix as object) ? (matrix as { data: ArrayLike<number> }).data : (matrix as ArrayLike<number>);
  if (!d || d.length < 16) return null;
  // Column-major: element (row i, col j) = d[j * 4 + i].
  const col = (j: number): Vec3 => [d[j * 4], d[j * 4 + 1], d[j * 4 + 2]];
  return eulerFromColumns(col(0), col(1), col(2));
}

/**
 * Coarse head pose from the mesh itself (fallback when no matrix is available): face x-axis from the outer
 * eye corners, y-axis from chin to forehead, in camera space (image y and landmark z flipped).
 */
export function headPoseFromLandmarks(
  landmarks: readonly Landmark[],
  aspect = 1,
): { yaw: number; pitch: number; roll: number } | null {
  const p = (i: number): Vec3 | null => {
    const l = landmarks[i];
    return l ? [l.x * aspect, -l.y, -(l.z ?? 0) * aspect] : null;
  };
  const rightOuter = p(EYE.right.outer);
  const leftOuter = p(EYE.left.outer);
  const forehead = p(FOREHEAD);
  const chin = p(CHIN);
  if (!rightOuter || !leftOuter || !forehead || !chin) return null;
  const xAxis = sub(leftOuter, rightOuter);
  const nx = norm(xAxis);
  if (nx < 1e-9) return null;
  const ex = scale(xAxis, 1 / nx);
  const up = sub(forehead, chin);
  const ey0 = sub(up, scale(ex, dot(up, ex)));
  const ny = norm(ey0);
  if (ny < 1e-9) return null;
  const ey = scale(ey0, 1 / ny);
  const ez = cross(ex, ey);
  return eulerFromColumns(ex, ey, ez);
}

function dist(a: Landmark, b: Landmark, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

function pick(landmarks: readonly Landmark[], indices: readonly number[]): Landmark[] {
  const out: Landmark[] = [];
  for (const i of indices) {
    const l = landmarks[i];
    if (l) out.push({ x: l.x, y: l.y, z: l.z ?? 0 });
  }
  return out;
}

function eyeOpenness(landmarks: readonly Landmark[], side: "left" | "right", aspect: number): number {
  const e = EYE[side];
  const width = dist(landmarks[e.outer], landmarks[e.inner], aspect);
  if (!(width > 1e-9)) return 0;
  const gap = dist(landmarks[e.upper], landmarks[e.lower], aspect);
  return clamp(gap / width / EYE_OPEN_RATIO, 0, 1);
}

/**
 * @param landmarks the 478 (or 468) FaceLandmarker points, normalised image coordinates.
 * @param transformationMatrix `facialTransformationMatrixes[i]` (column-major 4x4), or null for the landmark fallback.
 * @param aspect image width / height, so x and y distances are comparable. Default 1.
 */
export function toFaceRegions(
  landmarks: readonly Landmark[],
  transformationMatrix: TransformMatrix | null,
  aspect = 1,
): FaceRegions {
  const head =
    (transformationMatrix ? headPoseFromMatrix(transformationMatrix) : null) ??
    (landmarks.length >= 468 ? headPoseFromLandmarks(landmarks, aspect) : null);

  if (landmarks.length < 468) {
    return {
      leftEye: [],
      rightEye: [],
      leftEyebrow: [],
      rightEyebrow: [],
      lips: [],
      head,
      eyeOpenness: { left: 0, right: 0 },
      mouthOpenness: 0,
      browRaise: 0,
    };
  }

  const mouthWidth = dist(landmarks[MOUTH.left], landmarks[MOUTH.right], aspect);
  const mouthGap = dist(landmarks[MOUTH.upper], landmarks[MOUTH.lower], aspect);
  const mouthOpenness = mouthWidth > 1e-9 ? clamp(mouthGap / mouthWidth / MOUTH_OPEN_RATIO, 0, 1) : 0;

  const faceHeight = dist(landmarks[FOREHEAD], landmarks[CHIN], aspect);
  const browGap =
    (dist(landmarks[EYE.left.brow], landmarks[EYE.left.upper], aspect) +
      dist(landmarks[EYE.right.brow], landmarks[EYE.right.upper], aspect)) /
    2;
  const browRaise = faceHeight > 1e-9 ? browGap / faceHeight : 0;

  return {
    leftEye: pick(landmarks, LEFT_EYE_INDICES),
    rightEye: pick(landmarks, RIGHT_EYE_INDICES),
    leftEyebrow: pick(landmarks, LEFT_EYEBROW_INDICES),
    rightEyebrow: pick(landmarks, RIGHT_EYEBROW_INDICES),
    lips: pick(landmarks, LIPS_INDICES),
    head,
    eyeOpenness: { left: eyeOpenness(landmarks, "left", aspect), right: eyeOpenness(landmarks, "right", aspect) },
    mouthOpenness,
    browRaise,
  };
}
