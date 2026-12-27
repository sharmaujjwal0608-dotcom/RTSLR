import { describe, expect, it } from "vitest";
import type { Landmark } from "@/types/recognition";
import {
  LEFT_EYE_INDICES,
  LIPS_INDICES,
  headPoseFromLandmarks,
  headPoseFromMatrix,
  toFaceRegions,
} from "./faceRegions";

/** Frontal synthetic mesh: every point at the face centre except the ones the estimates read. */
function mesh(opts: { eyeGap?: number; mouthGap?: number; browY?: number } = {}): Landmark[] {
  const eyeGap = opts.eyeGap ?? 0.018;
  const mouthGap = opts.mouthGap ?? 0.004;
  const browY = opts.browY ?? 0.35;
  const pts: Landmark[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const set = (i: number, x: number, y: number, z = 0) => (pts[i] = { x, y, z });
  // Right eye (subject's right, image left): corners 33/133, lids 159/145.
  set(33, 0.4, 0.4);
  set(133, 0.46, 0.4);
  set(159, 0.43, 0.4 - eyeGap / 2);
  set(145, 0.43, 0.4 + eyeGap / 2);
  // Left eye: corners 362/263, lids 386/374.
  set(362, 0.54, 0.4);
  set(263, 0.6, 0.4);
  set(386, 0.57, 0.4 - eyeGap / 2);
  set(374, 0.57, 0.4 + eyeGap / 2);
  // Brows, forehead, chin, mouth.
  set(105, 0.43, browY);
  set(334, 0.57, browY);
  set(10, 0.5, 0.2);
  set(152, 0.5, 0.8);
  set(78, 0.46, 0.65);
  set(308, 0.54, 0.65);
  set(13, 0.5, 0.65 - mouthGap / 2);
  set(14, 0.5, 0.65 + mouthGap / 2);
  return pts;
}

/** Column-major 4x4 from a 3x3 row-major rotation, with scale and translation. */
function matrix(r: number[][], s = 1, t: [number, number, number] = [0, 0, -40]): number[] {
  const d = new Array<number>(16).fill(0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) d[j * 4 + i] = r[i][j] * s;
  d[12] = t[0];
  d[13] = t[1];
  d[14] = t[2];
  d[15] = 1;
  return d;
}
const rad = (deg: number) => (deg * Math.PI) / 180;
const ry = (a: number) => [
  [Math.cos(a), 0, Math.sin(a)],
  [0, 1, 0],
  [-Math.sin(a), 0, Math.cos(a)],
];
const rx = (a: number) => [
  [1, 0, 0],
  [0, Math.cos(a), -Math.sin(a)],
  [0, Math.sin(a), Math.cos(a)],
];
const rz = (a: number) => [
  [Math.cos(a), -Math.sin(a), 0],
  [Math.sin(a), Math.cos(a), 0],
  [0, 0, 1],
];
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

describe("toFaceRegions", () => {
  it("extracts the standard index subsets", () => {
    const f = toFaceRegions(mesh(), null);
    expect(f.leftEye).toHaveLength(LEFT_EYE_INDICES.length);
    expect(f.rightEye).toHaveLength(16);
    expect(f.leftEyebrow).toHaveLength(10);
    expect(f.rightEyebrow).toHaveLength(10);
    expect(f.lips).toHaveLength(LIPS_INDICES.length);
    expect(new Set(LIPS_INDICES).size).toBe(LIPS_INDICES.length);
  });

  it("open eyes score high, closed eyes low", () => {
    const open = toFaceRegions(mesh({ eyeGap: 0.018 }), null);
    const closed = toFaceRegions(mesh({ eyeGap: 0.001 }), null);
    expect(open.eyeOpenness.left).toBeCloseTo(1, 5);
    expect(open.eyeOpenness.right).toBeCloseTo(1, 5);
    expect(closed.eyeOpenness.left).toBeLessThan(0.1);
    expect(closed.eyeOpenness.right).toBeLessThan(0.1);
  });

  it("mouth openness and brow raise respond to the mesh", () => {
    const shut = toFaceRegions(mesh({ mouthGap: 0.002 }), null);
    const open = toFaceRegions(mesh({ mouthGap: 0.05 }), null);
    expect(open.mouthOpenness).toBeGreaterThan(shut.mouthOpenness);
    expect(open.mouthOpenness).toBeCloseTo(1, 5); // 0.05/0.08 > 0.6
    const neutral = toFaceRegions(mesh({ browY: 0.36 }), null);
    const raised = toFaceRegions(mesh({ browY: 0.32 }), null);
    expect(raised.browRaise).toBeGreaterThan(neutral.browRaise);
  });

  it("identity matrix gives a 0° head", () => {
    const f = toFaceRegions(mesh(), IDENTITY);
    expect(f.head?.yaw).toBeCloseTo(0, 6);
    expect(f.head?.pitch).toBeCloseTo(0, 6);
    expect(f.head?.roll).toBeCloseTo(0, 6);
  });

  it("returns empty regions for an incomplete mesh but still reads the matrix", () => {
    const f = toFaceRegions([], IDENTITY);
    expect(f.lips).toEqual([]);
    expect(f.head).not.toBeNull();
    expect(toFaceRegions([], null).head).toBeNull();
  });
});

describe("headPoseFromMatrix", () => {
  it("recovers yaw from a Y rotation, ignoring scale and translation", () => {
    const p = headPoseFromMatrix({ data: matrix(ry(rad(30)), 2.5, [3, -2, -50]) });
    expect(p?.yaw).toBeCloseTo(30, 6);
    expect(p?.pitch).toBeCloseTo(0, 6);
    expect(p?.roll).toBeCloseTo(0, 6);
  });

  it("recovers pitch (+ = down) and roll (+ = clockwise)", () => {
    expect(headPoseFromMatrix(matrix(rx(rad(20))))?.pitch).toBeCloseTo(20, 6);
    // Rz(+θ) is counter-clockwise in a y-up camera frame, i.e. roll −θ.
    expect(headPoseFromMatrix(matrix(rz(rad(15))))?.roll).toBeCloseTo(-15, 6);
  });

  it("rejects short or degenerate input", () => {
    expect(headPoseFromMatrix([1, 2, 3])).toBeNull();
    expect(headPoseFromMatrix(new Array(16).fill(0))).toBeNull();
  });
});

describe("headPoseFromLandmarks (fallback)", () => {
  it("frontal mesh gives ~0°", () => {
    const p = headPoseFromLandmarks(mesh());
    expect(p?.yaw).toBeCloseTo(0, 6);
    expect(p?.pitch).toBeCloseTo(0, 6);
    expect(p?.roll).toBeCloseTo(0, 6);
  });

  it("a mesh rotated 25° about the vertical axis gives yaw ≈ 25°", () => {
    const a = rad(25);
    const rotated = mesh().map((l) => {
      // To camera space (y up, z towards viewer), rotate about the face centre, back to landmark space.
      const X = l.x - 0.5;
      const Z = -l.z;
      const X2 = Math.cos(a) * X + Math.sin(a) * Z;
      const Z2 = -Math.sin(a) * X + Math.cos(a) * Z;
      return { x: X2 + 0.5, y: l.y, z: -Z2 };
    });
    const p = headPoseFromLandmarks(rotated);
    expect(p?.yaw).toBeCloseTo(25, 6);
    expect(p?.pitch).toBeCloseTo(0, 6);
    expect(p?.roll).toBeCloseTo(0, 6);
    // And toFaceRegions uses it when no matrix is given.
    expect(toFaceRegions(rotated, null).head?.yaw).toBeCloseTo(25, 6);
  });
});
