/**
 * Sign segmentation from hand kinematics (Agent 3).
 *
 * Motion energy per frame = max over hands of (wrist speed + fingerWeight x fingertip-relative speed), in
 * shoulder-widths per second, smoothed with a time-based EMA (frame-rate independent). Thresholds use
 * hysteresis: motion starts above `moveThreshold` and is over below `stillThreshold`.
 *
 *   idle ──hands appear──▶ settling ──still for holdMs──▶ holding  (evidenceReady rising edge)
 *                            ▲  │ energy > move                │ energy > move
 *                            │  ▼                              ▼
 *                 energy < still ◀── moving ◀──────────────────┘   (new segmentId if the last segment
 *                            ▲         │ path/turn/duration                      produced evidence)
 *                            └──────── dynamic  (J/Z-style stroke; evidenceReady when it stops)
 *
 * A hold is detected from `HandKinematicsSample.stableMs`: how long, in real milliseconds looking back, every
 * hand has stayed within the kinematics `stillRadius` of its current position and shape. Being retroactive and
 * time-based, it fires ~`holdMs` after the hands physically stop, at any fps, without waiting for smoothed speeds
 * to decay. Because frames arrive on the camera's clock, it also fires when within half a (smoothed) frame
 * interval of `holdMs` (at most `frameRoundingMaxMs` early): error within ±half a frame. The smoothed energy is
 * used for the moving/settling phases, for leaving a hold (energy > moveThreshold AND stability broken, so
 * jitter alone cannot end a hold) and for dynamic-stroke completion. Held-over hands never produce a hold.
 */
import type { SegmentPhase, SegmentState } from "@/features/pipeline/contracts";
import type { HandKinematicsSample } from "./kinematics";

export type SegmenterConfig = {
  /** EMA time constant for motion energy (ms). Default 50. */
  smoothingTauMs: number;
  /** Weight of fingertip-relative speed in the energy. Default 1 (handshape changes matter for fingerspelling). */
  fingerWeight: number;
  /** Energy (shoulder-widths/s) below which moving → settling and a dynamic stroke counts as finished. Default 0.35. */
  stillThreshold: number;
  /** Energy (shoulder-widths/s) above which the hands count as moving. Default 0.7. */
  moveThreshold: number;
  /** Stable time (see kinematics stillRadius) before a static hold is evidence (ms). Default 130. */
  holdMs: number;
  /** Largest early-firing allowance used to round the hold to the nearest frame (ms). Default 50. */
  frameRoundingMaxMs: number;
  /** Energy (shoulder-widths/s) that maps to motionEnergy = 1 - 1/e. Default 1. */
  energyScale: number;
  /** A gap without frames longer than this starts over as if the hands just appeared (ms). Default 300. */
  maxGapMs: number;
  /** Dynamic stroke: minimum duration of the movement (ms). Default 200. */
  dynamicMinMs: number;
  /** Dynamic stroke: maximum duration of the movement (ms). Default 1500. */
  dynamicMaxMs: number;
  /** Dynamic stroke: minimum wrist path (shoulder widths). Default 0.3. */
  dynamicMinPath: number;
  /** Dynamic stroke: minimum accumulated change of direction (degrees). Default 100 (J ≈ 120-180, Z ≈ 270). */
  dynamicMinTurnDeg: number;
};

export const DEFAULT_SEGMENTER_CONFIG: SegmenterConfig = {
  smoothingTauMs: 50,
  fingerWeight: 1,
  stillThreshold: 0.35,
  moveThreshold: 0.7,
  holdMs: 130,
  frameRoundingMaxMs: 50,
  energyScale: 1,
  maxGapMs: 300,
  dynamicMinMs: 200,
  dynamicMaxMs: 1500,
  dynamicMinPath: 0.3,
  dynamicMinTurnDeg: 100,
};

/** SegmentState plus diagnostics: smoothed energy (shoulder-widths/s) and the hands' common stable time (ms). */
export type SegmentStateExt = SegmentState & { motionSpeed: number; stableMs: number };

type Stroke = { path: number; turn: number; dx: number; dy: number; hasDir: boolean };
const newStroke = (): Stroke => ({ path: 0, turn: 0, dx: 0, dy: 0, hasDir: false });

const DEG = 180 / Math.PI;

export class GestureSegmenter {
  readonly config: SegmenterConfig;
  private phase: SegmentPhase = "idle";
  private phaseStart = 0;
  private segmentId = 0;
  private evidenceSince: number | null = null;
  private energy = NaN;
  private stableMs = 0;
  private lastT = NaN;
  private dtEma = NaN;
  private moveStart = 0;
  private readonly strokes: [Stroke, Stroke] = [newStroke(), newStroke()];

  constructor(config: Partial<SegmenterConfig> = {}) {
    this.config = { ...DEFAULT_SEGMENTER_CONFIG, ...config };
  }

  reset(): void {
    this.phase = "idle";
    this.phaseStart = 0;
    this.evidenceSince = null;
    this.energy = NaN;
    this.stableMs = 0;
    this.lastT = NaN;
    this.dtEma = NaN;
    this.clearStrokes();
    // segmentId keeps counting so ids stay unique across resets.
  }

  /**
   * @param hands kinematics of the hands present this frame (empty when none)
   * @param heldOver true when a hand was held over rather than detected (stillness is not accumulated)
   */
  update(t: number, hands: readonly HandKinematicsSample[], heldOver = false): SegmentStateExt {
    const c = this.config;
    let dt = Number.isFinite(this.lastT) ? t - this.lastT : 0;
    const restarted = dt < 0 || dt > c.maxGapMs;
    if (restarted) {
      this.reset();
      dt = 0;
    }
    this.lastT = t;
    if (dt > 0) this.dtEma = Number.isFinite(this.dtEma) ? this.dtEma + 0.2 * (dt - this.dtEma) : dt;

    let fired = false;
    if (hands.length === 0) {
      if (this.phase !== "idle") this.setPhase("idle", t);
      this.evidenceSince = null;
      this.energy = NaN;
      this.stableMs = 0;
      return this.state(t, false);
    }

    if (this.phase === "idle") {
      this.newSegment();
      this.setPhase("settling", t);
      this.stableMs = 0;
      this.energy = NaN;
    }

    let raw = NaN;
    let stable = Infinity;
    for (const h of hands) {
      stable = Math.min(stable, h.valid ? h.stableMs : 0);
      if (!h.valid) continue;
      const e = h.speed + c.fingerWeight * h.fingerSpeed;
      if (!(raw >= e)) raw = e;
    }
    if (Number.isFinite(raw)) {
      if (!Number.isFinite(this.energy) || dt <= 0) this.energy = raw;
      else this.energy += (1 - Math.exp(-dt / c.smoothingTauMs)) * (raw - this.energy);
    }
    const e = this.energy;
    const known = Number.isFinite(e);
    const tol = Math.min(c.frameRoundingMaxMs, Number.isFinite(this.dtEma) ? this.dtEma / 2 : 0);
    // A hold: every hand has stayed within the stability radius for ~holdMs (retroactive, so no smoothing lag),
    // the smoothed energy is not in the moving range, and no hand is a held-over copy.
    const held = known && stable > 0 && stable >= c.holdMs - tol && e <= c.moveThreshold && !heldOver;
    // Leaving a hold needs real displacement (stability broken) as well as energy, so jitter cannot end it.
    const displaced = known && e > c.moveThreshold && stable < c.holdMs;
    this.stableMs = known ? stable : 0;

    switch (this.phase) {
      case "settling":
        if (held) fired = this.enterHolding(t);
        else if (displaced) this.enterMoving(t);
        break;
      case "holding":
        if (displaced) this.enterMoving(t);
        break;
      case "moving":
      case "dynamic": {
        this.accumulateStrokes(hands, dt);
        const dur = t - this.moveStart;
        const dyn = dur >= c.dynamicMinMs && dur <= c.dynamicMaxMs && this.strokeQualifies();
        if (dyn && known && (e < c.stillThreshold || held)) {
          // dynamic sign (J/Z-style stroke) completed
          if (this.evidenceSince === null) {
            this.evidenceSince = t;
            fired = true;
          }
          this.setPhase(held ? "holding" : "settling", t);
        } else if (held) fired = this.enterHolding(t);
        else if (known && e < c.stillThreshold) this.setPhase("settling", t);
        else if (dyn && this.phase === "moving") this.setPhase("dynamic", t);
        else if (!dyn && this.phase === "dynamic") this.setPhase("moving", t);
        break;
      }
      default:
        break;
    }
    return this.state(t, fired);
  }

  /** Returns true when this hold is the segment's first evidence (rising edge). */
  private enterHolding(t: number): boolean {
    this.setPhase("holding", t);
    if (this.evidenceSince !== null) return false;
    this.evidenceSince = t;
    return true;
  }

  private enterMoving(t: number): void {
    // Only a segment that produced evidence is closed; a hand that slows and speeds up again mid-transition
    // stays in the same segment, so jitter cannot mint empty segments.
    if (this.evidenceSince !== null) this.newSegment();
    this.moveStart = t;
    this.clearStrokes();
    this.setPhase("moving", t);
  }

  private newSegment(): void {
    this.segmentId++;
    this.evidenceSince = null;
  }

  private accumulateStrokes(hands: readonly HandKinematicsSample[], dt: number): void {
    const c = this.config;
    for (const h of hands) {
      if (!h.valid) continue;
      const s = this.strokes[h.slot];
      s.path += (h.speed * dt) / 1000;
      if (h.speed > c.moveThreshold) {
        const dx = h.velocity[0] / h.speed, dy = h.velocity[1] / h.speed;
        if (s.hasDir) s.turn += Math.acos(Math.max(-1, Math.min(1, dx * s.dx + dy * s.dy))) * DEG;
        s.dx = dx;
        s.dy = dy;
        s.hasDir = true;
      }
    }
  }

  private strokeQualifies(): boolean {
    const c = this.config;
    for (const s of this.strokes) if (s.path >= c.dynamicMinPath && s.turn >= c.dynamicMinTurnDeg) return true;
    return false;
  }

  private clearStrokes(): void {
    for (const s of this.strokes) {
      s.path = s.turn = s.dx = s.dy = 0;
      s.hasDir = false;
    }
  }

  private setPhase(p: SegmentPhase, t: number): void {
    if (p !== this.phase) {
      this.phase = p;
      this.phaseStart = t;
    }
  }

  private state(t: number, fired: boolean): SegmentStateExt {
    const speed = Number.isFinite(this.energy) ? this.energy : 0;
    return {
      phase: this.phase,
      phaseMs: t - this.phaseStart,
      evidenceReady: fired,
      evidenceSince: this.evidenceSince,
      segmentId: this.segmentId,
      motionEnergy: 1 - Math.exp(-speed / this.config.energyScale),
      motionSpeed: speed,
      stableMs: this.stableMs,
    };
  }
}
