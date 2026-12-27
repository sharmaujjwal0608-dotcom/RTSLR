/**
 * Hand orientation from the 21 hand landmarks (Agent 3).
 *
 * Works in aspect-corrected (or body-normalised, which differs only by translation and uniform scale) space:
 * x right, y down, z away from the camera (MediaPipe: smaller z = closer).
 *
 *   c = cross(indexMCP - wrist, pinkyMCP - wrist)
 *
 * The sign of `c` relative to the palm depends on chirality. Handedness follows the convention of
 * `estimateHandOrientation` in src/features/tracking/features.ts (MediaPipe labels on the unmirrored frame):
 * for a "Right" label the palm normal is `c`, for "Left" it is `-c`; "Unknown" uses the "Right" convention.
 * A wrong handedness label therefore flips the normal (and palmFacingCamera).
 *
 * Angles (degrees):
 *   yaw   = atan2(n.x, -n.z)              0 = palm squarely at the camera, + = palm turned toward image right
 *   pitch = atan2(-n.y, hypot(n.x, n.z))  + = palm tilted up (toward the top of the image)
 *   roll  = atan2(f.x, -f.y)              f = wrist -> middle MCP in the image plane; 0 = fingers up,
 *                                         + = rotated clockwise on screen (fingers toward image right)
 */
import type { HandOrientation } from "@/features/pipeline/contracts";
import type { Handedness, Landmark } from "@/types/recognition";

type P3 = readonly [number, number, number];

const WRIST = 0;
const INDEX_MCP = 5;
const MIDDLE_MCP = 9;
const PINKY_MCP = 17;
const DEG = 180 / Math.PI;

/** |n.z| above this, with n.z < 0, counts as the palm facing the camera (~cos 69°). */
export const PALM_FACING_MIN_Z = 0.35;

/** Orientation from points already in a common Euclidean frame (aspect-corrected or body-normalised). */
export function orientationFromPoints(points: readonly P3[], handedness: Handedness = "Unknown"): HandOrientation {
  const w = points[WRIST];
  const i = points[INDEX_MCP];
  const p = points[PINKY_MCP];
  const m = points[MIDDLE_MCP];
  const ax = i[0] - w[0], ay = i[1] - w[1], az = i[2] - w[2];
  const bx = p[0] - w[0], by = p[1] - w[1], bz = p[2] - w[2];
  let nx = ay * bz - az * by;
  let ny = az * bx - ax * bz;
  let nz = ax * by - ay * bx;
  const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
  const fx = m[0] - w[0], fy = m[1] - w[1];
  const roll = fx === 0 && fy === 0 ? 0 : Math.atan2(fx, -fy) * DEG;
  if (!(len > 1e-12)) {
    return { palmNormal: [0, 0, 0], yaw: 0, pitch: 0, roll, palmFacingCamera: false };
  }
  const sign = handedness === "Left" ? -1 / len : 1 / len;
  nx *= sign;
  ny *= sign;
  nz *= sign;
  return {
    palmNormal: [nx, ny, nz],
    yaw: Math.atan2(nx, -nz) * DEG,
    pitch: Math.atan2(-ny, Math.hypot(nx, nz)) * DEG,
    roll,
    palmFacingCamera: nz < -PALM_FACING_MIN_Z,
  };
}

/** Orientation from raw image landmarks (applies the aspect correction itself; no allocation per point). */
export function handOrientation(
  landmarks: readonly Landmark[],
  aspect: number,
  handedness: Handedness = "Unknown",
): HandOrientation {
  const pick = (k: number): P3 => [landmarks[k].x * aspect, landmarks[k].y, landmarks[k].z * aspect];
  const pts: P3[] = [];
  pts[WRIST] = pick(WRIST);
  pts[INDEX_MCP] = pick(INDEX_MCP);
  pts[MIDDLE_MCP] = pick(MIDDLE_MCP);
  pts[PINKY_MCP] = pick(PINKY_MCP);
  return orientationFromPoints(pts, handedness);
}
