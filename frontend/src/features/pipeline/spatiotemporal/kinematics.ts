/**
 * Per-slot hand kinematics (Agent 3).
 *
 * Velocities are windowed finite differences: position now minus the oldest sample no older than
 * `velocityWindowMs` (or the previous sample when frames are further apart), divided by the real elapsed time.
 * This is exact for constant motion at any frame rate, averages tracker jitter over a fixed time span (so the
 * noise floor does not grow with fps), and copes with irregular frame timing (6-60 fps). A gap longer than
 * `maxGapMs`, a clock going backwards, or a slot whose age did not grow (a new hand) resets the slot.
 *
 * Units: positions are aspect-corrected image heights divided by the frame's scale (shoulder width), so all
 * speeds are shoulder-widths per second in the image plane. Fixed-size ring buffers; no per-frame allocation
 * apart from the returned object.
 */
import type { HandKinematics } from "@/features/pipeline/contracts";
import type { Landmark } from "@/types/recognition";

export type KinematicsConfig = {
  /** Span of the velocity finite difference (ms). Default 100. */
  velocityWindowMs: number;
  /** A gap between samples longer than this resets the slot (ms). Default 300. */
  maxGapMs: number;
  /** Time constant of the acceleration smoothing (ms). Default 100. */
  accelTauMs: number;
  /** Samples closer than this to the previous one are ignored (duplicate timestamps) (ms). Default 1. */
  minDtMs: number;
  /**
   * Stability radius for `stableMs` (shoulder widths): wrist displacement + stillFingerWeight x mean fingertip
   * displacement (relative to the wrist) from the current frame. Default 0.06 (≈ 2 cm; over a 130 ms hold that
   * is a mean speed below ~0.45 shoulder-widths/s).
   */
  stillRadius: number;
  /** Weight of fingertip displacement in the stability test. Default 1. */
  stillFingerWeight: number;
};

export const DEFAULT_KINEMATICS_CONFIG: KinematicsConfig = {
  velocityWindowMs: 100,
  maxGapMs: 300,
  accelTauMs: 100,
  minDtMs: 1,
  stillRadius: 0.06,
  stillFingerWeight: 1,
};

/**
 * HandKinematics plus: whether a velocity could be measured yet (false on a slot's first frame), and how long
 * (ms, looking back from this frame) the hand has stayed within `stillRadius` of its current position and shape.
 * `stableMs` is retroactive, so a hold is recognised ~holdMs after the hand physically stops, without waiting for
 * smoothed speeds to decay. It is capped by the buffer span (>= 250 ms at 120 fps).
 */
export type HandKinematicsSample = HandKinematics & { valid: boolean; stableMs: number };

const CAP = 32; // covers the velocity window and a hold at up to 120 fps
const TIPS = [4, 8, 12, 16, 20] as const;
const WINDOW_TOLERANCE_MS = 0.5;

class SlotState {
  readonly t = new Float64Array(CAP);
  readonly wx = new Float64Array(CAP);
  readonly wy = new Float64Array(CAP);
  /** Fingertip positions relative to the wrist, 5 tips x (x, y). */
  readonly tips = new Float64Array(CAP * 10);
  head = -1;
  count = 0;
  lastAge = -1;
  vx = 0;
  vy = 0;
  accel = 0;
  valid = false;
  speed = 0;
  fingerSpeed = 0;
  stableMs = 0;

  clear(): void {
    this.head = -1;
    this.count = 0;
    this.lastAge = -1;
    this.vx = this.vy = this.accel = this.speed = this.fingerSpeed = this.stableMs = 0;
    this.valid = false;
  }
}

export class KinematicsTracker {
  readonly config: KinematicsConfig;
  private readonly slots: [SlotState, SlotState] = [new SlotState(), new SlotState()];

  constructor(config: Partial<KinematicsConfig> = {}) {
    this.config = { ...DEFAULT_KINEMATICS_CONFIG, ...config };
  }

  reset(slot?: 0 | 1): void {
    if (slot === undefined) {
      this.slots[0].clear();
      this.slots[1].clear();
    } else this.slots[slot].clear();
  }

  /**
   * Adds one sample for `slot` and returns its kinematics.
   * @param aspect image width / height
   * @param scale shoulder width in image heights (from the SpatialNormalizer)
   * @param ageFrames TrackedHand.ageFrames; when it does not grow the slot holds a new hand and is reset.
   */
  update(
    slot: 0 | 1,
    landmarks: readonly Landmark[],
    aspect: number,
    scale: number,
    t: number,
    ageFrames?: number,
  ): HandKinematicsSample {
    const c = this.config;
    const s = this.slots[slot];
    if (s.count > 0) {
      const lastT = s.t[s.head];
      const gap = t - lastT;
      const newHand = ageFrames !== undefined && ageFrames <= s.lastAge;
      if (gap < 0 || gap > c.maxGapMs || newHand) s.clear();
      else if (gap < c.minDtMs) return this.snapshot(slot, s);
    }
    if (ageFrames !== undefined) s.lastAge = ageFrames;

    // push
    s.head = (s.head + 1) % CAP;
    if (s.count < CAP) s.count++;
    const h = s.head;
    const w = landmarks[0];
    const wx = w.x * aspect;
    const wy = w.y;
    s.t[h] = t;
    s.wx[h] = wx;
    s.wy[h] = wy;
    for (let k = 0; k < 5; k++) {
      const p = landmarks[TIPS[k]];
      s.tips[h * 10 + k * 2] = p.x * aspect - wx;
      s.tips[h * 10 + k * 2 + 1] = p.y - wy;
    }
    const unit = scale > 0 && Number.isFinite(scale) ? scale : 1;
    if (s.count < 2) {
      s.valid = false;
      s.vx = s.vy = s.accel = s.speed = s.fingerSpeed = s.stableMs = 0;
      return this.snapshot(slot, s);
    }

    // Stability: walk back while every sample stays within the radius of the current pose.
    const radius = c.stillRadius * unit;
    let oldest = t;
    for (let n = 1; n < s.count; n++) {
      const j = (h - n + CAP) % CAP;
      let tipDev = 0;
      for (let k = 0; k < 10; k += 2) {
        tipDev += Math.hypot(s.tips[h * 10 + k] - s.tips[j * 10 + k], s.tips[h * 10 + k + 1] - s.tips[j * 10 + k + 1]);
      }
      const dev = Math.hypot(wx - s.wx[j], wy - s.wy[j]) + (c.stillFingerWeight * tipDev) / 5;
      if (dev > radius) break;
      oldest = s.t[j];
    }
    s.stableMs = t - oldest;

    // Reference sample: oldest within the window, else the previous one.
    let ref = (h - 1 + CAP) % CAP;
    for (let n = 2; n < s.count; n++) {
      const j = (h - n + CAP) % CAP;
      if (t - s.t[j] <= c.velocityWindowMs + WINDOW_TOLERANCE_MS) ref = j;
      else break;
    }
    const span = (t - s.t[ref]) / 1000;
    const inv = 1 / (span * unit);
    const vx = (wx - s.wx[ref]) * inv;
    const vy = (wy - s.wy[ref]) * inv;
    let finger = 0;
    for (let k = 0; k < 10; k += 2) {
      finger += Math.hypot(s.tips[h * 10 + k] - s.tips[ref * 10 + k], s.tips[h * 10 + k + 1] - s.tips[ref * 10 + k + 1]);
    }
    finger = (finger / 5) * inv;

    const prev = (h - 1 + CAP) % CAP;
    const dt = t - s.t[prev];
    if (s.valid && dt > 0) {
      const rawAccel = Math.hypot(vx - s.vx, vy - s.vy) / (dt / 1000);
      const k = c.accelTauMs > 0 ? 1 - Math.exp(-dt / c.accelTauMs) : 1;
      s.accel += k * (rawAccel - s.accel);
    } else s.accel = 0;
    s.vx = vx;
    s.vy = vy;
    s.speed = Math.hypot(vx, vy);
    s.fingerSpeed = finger;
    s.valid = true;
    return this.snapshot(slot, s);
  }

  private snapshot(slot: 0 | 1, s: SlotState): HandKinematicsSample {
    return { slot, velocity: [s.vx, s.vy], speed: s.speed, acceleration: s.accel, fingerSpeed: s.fingerSpeed, valid: s.valid, stableMs: s.stableMs };
  }
}
