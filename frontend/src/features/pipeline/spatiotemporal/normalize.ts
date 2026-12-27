/**
 * Body-centred spatial normalisation (Agent 3).
 *
 * Coordinates are first aspect-corrected exactly like the model features (docs/MODEL_CONTRACTS.md section 1):
 * x' = x * (w / h), y' = y, z' = z * (w / h), i.e. everything is measured in image heights. Then:
 *
 *   origin = mid-shoulder (pose 11/12, both with visibility >= minShoulderVisibility)
 *   unit   = shoulder width (2-D distance between the shoulders; pose z is too noisy)
 *
 * Fallbacks, in order: the last good shoulder reference for up to `shoulderHoldMs`; then an estimated shoulder
 * width from palm size (wrist -> middle MCP, 3-D) times `palmToShoulder`, with the origin at the last known
 * mid-shoulder or the image centre. Estimating a shoulder width (rather than using raw palm size) keeps every
 * downstream threshold in the same unit, shoulder-widths, whichever reference is available.
 *
 * Only reads its inputs; never modifies `FrameFeatures` (the models' inputs are unchanged).
 */
import type { SpatialFrame } from "@/features/pipeline/contracts";
import type { HandFrame, Landmark, RawFrameLandmarks } from "@/types/recognition";

export type Vec3 = [number, number, number];

export type NormalizeConfig = {
  /** Both shoulders need at least this pose visibility to be used. Default 0.5. */
  minShoulderVisibility: number;
  /** Keep using the last good shoulder reference this long after the shoulders are lost (ms). Default 500. */
  shoulderHoldMs: number;
  /** Shoulder width / palm length (wrist -> middle MCP) for the no-shoulder fallback. Adult average ~3.4. */
  palmToShoulder: number;
  /** Time constant of the scale smoothing (ms); 0 disables smoothing. Default 150. */
  scaleTauMs: number;
  /** Smallest allowed scale (image heights). Default 1e-3. */
  minScale: number;
};

export const DEFAULT_NORMALIZE_CONFIG: NormalizeConfig = {
  minShoulderVisibility: 0.5,
  shoulderHoldMs: 500,
  palmToShoulder: 3.4,
  scaleTauMs: 150,
  minScale: 1e-3,
};

export type ScaleSource = "shoulders" | "held_shoulders" | "palm" | "none";

export type NormalizeResult = {
  spatial: SpatialFrame | null;
  /** Smoothed scale in image heights (shoulder width or its palm estimate); NaN when nothing is known. */
  scale: number;
  /** Origin (aspect-corrected) used this frame. */
  origin: [number, number];
  source: ScaleSource;
  /** Image aspect ratio w / h (1 when unknown). */
  aspect: number;
  /** Raw shoulder width this frame (image heights) when shoulders were visible, else NaN. */
  shoulderWidth: number;
};

const L_SHOULDER = 11;
const R_SHOULDER = 12;
const WRIST = 0;
const MIDDLE_MCP = 9;

export function aspectOf(frame: Pick<HandFrame, "imageWidth" | "imageHeight">): number {
  return frame.imageWidth > 0 && frame.imageHeight > 0 ? frame.imageWidth / frame.imageHeight : 1;
}

/** Mid-shoulder and shoulder width (aspect-corrected) or null when the shoulders are not reliably visible. */
export function shoulderReference(
  pose: RawFrameLandmarks["pose"] | null | undefined,
  aspect: number,
  minVisibility = DEFAULT_NORMALIZE_CONFIG.minShoulderVisibility,
): { x: number; y: number; width: number } | null {
  if (!pose || pose.landmarks.length <= R_SHOULDER) return null;
  const vl = pose.visibility[L_SHOULDER] ?? 0;
  const vr = pose.visibility[R_SHOULDER] ?? 0;
  if (!(vl >= minVisibility && vr >= minVisibility)) return null;
  const l = pose.landmarks[L_SHOULDER];
  const r = pose.landmarks[R_SHOULDER];
  const width = Math.hypot((l.x - r.x) * aspect, l.y - r.y);
  if (!Number.isFinite(width) || width <= 0) return null;
  return { x: ((l.x + r.x) / 2) * aspect, y: (l.y + r.y) / 2, width };
}

/** Palm length |wrist -> middle MCP| in image heights (aspect-corrected, 3-D). */
export function palmSize(landmarks: readonly Landmark[], aspect: number): number {
  const w = landmarks[WRIST];
  const m = landmarks[MIDDLE_MCP];
  return Math.hypot((m.x - w.x) * aspect, m.y - w.y, (m.z - w.z) * aspect);
}

/** One hand in body-normalised coordinates: ((x*a - ox) / s, (y - oy) / s, z*a / s). */
export function normalizeHand(
  landmarks: readonly Landmark[],
  aspect: number,
  origin: readonly [number, number],
  scale: number,
): Vec3[] {
  const inv = 1 / scale;
  const out = new Array<Vec3>(landmarks.length);
  for (let i = 0; i < landmarks.length; i++) {
    const p = landmarks[i];
    out[i] = [(p.x * aspect - origin[0]) * inv, (p.y - origin[1]) * inv, p.z * aspect * inv];
  }
  return out;
}

/** Stateful because the reference is held through brief pose dropouts and the scale is smoothed. */
export class SpatialNormalizer {
  readonly config: NormalizeConfig;
  private scale = NaN;
  private lastT = NaN;
  private origin: [number, number] = [NaN, NaN];
  private lastShoulderT = -Infinity;

  constructor(config: Partial<NormalizeConfig> = {}) {
    this.config = { ...DEFAULT_NORMALIZE_CONFIG, ...config };
  }

  reset(): void {
    this.scale = NaN;
    this.lastT = NaN;
    this.origin = [NaN, NaN];
    this.lastShoulderT = -Infinity;
  }

  /**
   * Builds the SpatialFrame for this frame's (smoothed, slot-ordered) hands. `orientation` is left empty;
   * the processor fills it. Returns `spatial: null` when there are no hands.
   */
  process(frame: HandFrame): NormalizeResult {
    const c = this.config;
    const t = frame.timestamp;
    const aspect = aspectOf(frame);
    if (t < this.lastT) this.reset(); // clock restarted
    const dt = Number.isFinite(this.lastT) ? t - this.lastT : 0;
    this.lastT = t;

    const ref = shoulderReference(frame.raw?.pose, aspect, c.minShoulderVisibility);
    let target = NaN;
    let source: ScaleSource = "none";
    if (ref) {
      target = ref.width;
      source = "shoulders";
      this.origin = [ref.x, ref.y];
      this.lastShoulderT = t;
    } else if (t - this.lastShoulderT <= c.shoulderHoldMs && Number.isFinite(this.scale)) {
      target = this.scale;
      source = "held_shoulders";
    } else if (frame.hands.length > 0) {
      let sum = 0;
      for (const h of frame.hands) sum += palmSize(h.landmarks, aspect);
      target = (sum / frame.hands.length) * c.palmToShoulder;
      source = "palm";
      if (!Number.isFinite(this.origin[0])) this.origin = [0.5 * aspect, 0.5];
    }

    if (Number.isFinite(target)) {
      target = Math.max(target, c.minScale);
      if (!Number.isFinite(this.scale) || c.scaleTauMs <= 0 || dt <= 0) this.scale = target;
      else {
        const k = 1 - Math.exp(-dt / c.scaleTauMs);
        this.scale += k * (target - this.scale);
      }
    }
    const origin: [number, number] = Number.isFinite(this.origin[0]) ? this.origin : [0.5 * aspect, 0.5];

    let spatial: SpatialFrame | null = null;
    if (frame.hands.length > 0 && Number.isFinite(this.scale)) {
      const normalizedHands: SpatialFrame["normalizedHands"] = [];
      for (const h of frame.hands) {
        normalizedHands.push({ slot: h.slot, landmarks: normalizeHand(h.landmarks, aspect, origin, this.scale) });
      }
      spatial = { timestamp: t, scale: this.scale, normalizedHands, orientation: [] };
    }
    return { spatial, scale: this.scale, origin, source, aspect, shoulderWidth: ref ? ref.width : NaN };
  }
}
