/**
 * Word features of the trial model ("flat-nodepth-1"): the same two steps, in the same order, as RTSLR-V2
 * training/islconnect/flat.py and nodepth.py. ISL-Connect gives no 3D hand points and no body depth, so for word signs
 *   1. hand shape is measured on the flat image points, with the 16:9 stretch taken out;
 *   2. movement is measured across and up/down only.
 * Input and output: one 509-value row of frameFeatures(). Checked against Python in unified.test.ts.
 */
import { handShape, type Points, type Vec3 } from "../fingerspelling/features";

const ASPECT = 9 / 16;
const HAND = 112, LOCAL = 49;
const TIPS_AT = 442, MOTION_AT = 472, PER_SIDE = 14;

export function flatWordRow(row: Float32Array): Float32Array {
  const r = Float32Array.from(row);
  for (const at of [0, HAND]) {
    const h: Points = [];
    let size = 0;
    for (let i = 0; i < 21; i++) {
      const p = [0, 1, 2].map((a) => row[at + LOCAL + i * 3 + a]) as Vec3;
      size += Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]);
      h.push([p[0], p[1] * ASPECT, p[2]]);
    }
    if (!Number.isFinite(size) || size === 0) continue; // no hand: stays as it was
    handShape(h).forEach((v, k) => { r[at + k] = v; });
  }
  for (let k = TIPS_AT + 2; k < MOTION_AT; k += 3) r[k] = 0; // fingertip depth
  for (const m of [MOTION_AT, MOTION_AT + PER_SIDE]) {
    const vx = row[m], vy = row[m + 1], ax = row[m + 3], ay = row[m + 4];
    const speed = Math.sqrt(vx * vx + vy * vy);
    r[m + 2] = 0; r[m + 5] = 0;
    r[m + 6] = speed;
    r[m + 7] = speed > 1e-8 ? vx / speed : NaN;
    r[m + 8] = speed > 1e-8 ? vy / speed : NaN;
    r[m + 9] = 0;
    r[m + 10] = speed > 1e-3 ? Math.min(6e4, Math.abs(vx * ay - vy * ax) / speed ** 3) : NaN;
    r[m + 12] = 0; // hand shape change
  }
  for (let k = MOTION_AT + 2 * PER_SIDE; k < MOTION_AT + 2 * PER_SIDE + 3; k++) r[k] = 0; // symmetry of both hands, boundary score
  return r;
}
