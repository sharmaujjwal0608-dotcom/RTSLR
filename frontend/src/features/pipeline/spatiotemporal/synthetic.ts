/**
 * Deterministic synthetic landmarks for the spatiotemporal tests and timing measurement.
 * Geometric test shapes only, not depictions of any sign.
 */
import { FEATURE_SCHEMA_VERSION, type FrameFeatures, type HandFrame, type Handedness, type Landmark, type TrackedHand } from "@/types/recognition";

export const IMAGE = { imageWidth: 640, imageHeight: 480 } as const;
export const ASPECT = IMAGE.imageWidth / IMAGE.imageHeight;

/** Open upright hand, palm toward the camera for a "Left" MediaPipe label (see orientation.ts). Units: image heights. */
const OPEN_HAND: [number, number, number][] = [
  [0, 0, 0],
  [-0.08, -0.08, -0.02], [-0.13, -0.17, -0.03], [-0.17, -0.2, -0.04], [-0.19, -0.27, -0.05],
  [-0.07, -0.26, 0], [-0.07, -0.37, -0.01], [-0.07, -0.47, -0.01], [-0.07, -0.56, -0.02],
  [0, -0.28, 0], [0, -0.39, -0.01], [0, -0.49, -0.01], [0, -0.58, -0.02],
  [0.07, -0.26, 0], [0.07, -0.37, -0.01], [0.07, -0.47, -0.01], [0.07, -0.56, -0.02],
  [0.13, -0.22, 0], [0.14, -0.33, -0.01], [0.15, -0.43, -0.01], [0.16, -0.52, -0.02],
];

export type HandPose = {
  /** Wrist position in image coordinates 0..1. */
  wristX: number;
  wristY: number;
  /** Size multiplier (palm length = 0.28 * size image heights). */
  size?: number;
  yawDeg?: number;
  pitchDeg?: number;
  rollDeg?: number;
  /** Curl of the four fingers 0..1 (moves tips toward the palm), for finger-speed tests. */
  curl?: number;
};

export function makeHand(p: HandPose, aspect = ASPECT): Landmark[] {
  const s = p.size ?? 0.35;
  const yaw = ((p.yawDeg ?? 0) * Math.PI) / 180;
  const pitch = ((p.pitchDeg ?? 0) * Math.PI) / 180;
  const roll = ((p.rollDeg ?? 0) * Math.PI) / 180;
  const curl = p.curl ?? 0;
  return OPEN_HAND.map(([x0, y0, z0], i) => {
    let x = x0, y = y0, z = z0;
    if (curl && i >= 6 && i % 4 !== 1) {
      // pull PIP/DIP/tip of fingers 2-5 toward their MCP
      const mcp = OPEN_HAND[i - ((i - 5) % 4)];
      x = x + (mcp[0] - x) * curl;
      y = y + (mcp[1] - y) * curl;
    }
    x *= s; y *= s; z *= s;
    // pitch about x: y' = y cos + z sin, z' = -y sin + z cos
    [y, z] = [y * Math.cos(pitch) + z * Math.sin(pitch), -y * Math.sin(pitch) + z * Math.cos(pitch)];
    // yaw about y: x' = x cos - z sin, z' = x sin + z cos
    [x, z] = [x * Math.cos(yaw) - z * Math.sin(yaw), x * Math.sin(yaw) + z * Math.cos(yaw)];
    // roll in the image plane (clockwise on screen)
    [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
    return { x: p.wristX + x / aspect, y: p.wristY + y, z: z / aspect };
  });
}

/** 33-point pose with shoulders `shoulderWidth` (image-x units) apart centred at (cx, cy). */
export function makePose(cx = 0.5, cy = 0.75, shoulderWidth = 0.3, visibility = 0.99) {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: cx, y: cy, z: 0 }));
  landmarks[0] = { x: cx, y: cy - 0.3, z: 0 }; // nose
  landmarks[2] = { x: cx + 0.03, y: cy - 0.33, z: 0 };
  landmarks[5] = { x: cx - 0.03, y: cy - 0.33, z: 0 };
  landmarks[11] = { x: cx + shoulderWidth / 2, y: cy, z: 0 }; // subject's left = image right (unmirrored)
  landmarks[12] = { x: cx - shoulderWidth / 2, y: cy, z: 0 };
  return { landmarks, visibility: landmarks.map(() => visibility) };
}

export type HandSpec = { slot: 0 | 1; landmarks: Landmark[]; handedness?: Handedness; ageFrames?: number };

export function makeFrame(
  t: number,
  hands: HandSpec[],
  opts: { pose?: ReturnType<typeof makePose> | null; rawHands?: number } = {},
): FrameFeatures {
  const tracked: TrackedHand[] = hands.map((h) => ({
    slot: h.slot,
    handedness: h.handedness ?? "Left",
    handednessScore: 0.9,
    landmarks: h.landmarks,
    ageFrames: h.ageFrames ?? 1,
  }));
  const frame: HandFrame = { timestamp: t, ...IMAGE, hands: tracked };
  if (opts.pose !== undefined || opts.rawHands !== undefined) {
    const n = opts.rawHands ?? hands.length;
    frame.raw = {
      hands: tracked.slice(0, n).map((h) => ({ landmarks: h.landmarks, worldLandmarks: null, handedness: h.handedness })),
      pose: opts.pose ?? null,
    };
  }
  // The spatiotemporal stage reads only `frame`; the vectors are not needed here.
  return { schema: FEATURE_SCHEMA_VERSION, timestamp: t, handCount: hands.length as 0 | 1 | 2, perHand: [], dual: null, motion: [], frame };
}

/** Seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Adds uniform ±amp jitter (image units) to every coordinate. */
export function jitter(lm: Landmark[], amp: number, rand: () => number): Landmark[] {
  return lm.map((p) => ({ x: p.x + (rand() * 2 - 1) * amp, y: p.y + (rand() * 2 - 1) * amp, z: p.z + (rand() * 2 - 1) * amp }));
}
