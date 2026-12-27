import { describe, expect, it } from "vitest";
import { KinematicsTracker } from "./kinematics";
import { SpatioTemporalProcessor } from "./fusion";
import { DEFAULT_SEGMENTER_CONFIG } from "./segmentation";
import { ASPECT, jitter, makeFrame, makeHand, makePose, rng, type HandPose } from "./synthetic";

const SW = 0.3 * ASPECT; // shoulder width in image heights for makePose()
const pose = makePose();

/** Runs a scripted single-hand sequence through a fresh processor. */
function run(fps: number, durationMs: number, script: (t: number) => HandPose, opts: { jitterAmp?: number; seed?: number } = {}) {
  const p = new SpatioTemporalProcessor();
  const rand = rng(opts.seed ?? 1);
  const out = [];
  const dt = 1000 / fps;
  for (let i = 0; i * dt <= durationMs + 1e-9; i++) {
    const t = i * dt;
    let lm = makeHand(script(t));
    if (opts.jitterAmp) lm = jitter(lm, opts.jitterAmp, rand);
    out.push(p.process(makeFrame(t, [{ slot: 0, landmarks: lm, ageFrames: i + 1 }], { pose })));
  }
  return out;
}

describe("kinematics", () => {
  it.each([10, 30, 6, 60])("constant motion gives the true speed at %i fps", (fps) => {
    const k = new KinematicsTracker();
    const vImg = 0.2; // image-x units per second
    const expected = (vImg * ASPECT) / SW; // shoulder widths per second
    let last;
    for (let i = 0; i < fps; i++) {
      const t = (i * 1000) / fps;
      const lm = makeHand({ wristX: 0.2 + (vImg * t) / 1000, wristY: 0.6 });
      last = k.update(0, lm, ASPECT, SW, t, i + 1);
    }
    expect(last!.valid).toBe(true);
    expect(last!.speed).toBeCloseTo(expected, 6);
    expect(last!.velocity[0]).toBeCloseTo(expected, 6);
    expect(last!.velocity[1]).toBeCloseTo(0, 6);
    expect(last!.fingerSpeed).toBeCloseTo(0, 6);
    expect(last!.acceleration).toBeCloseTo(0, 6);
  });

  it("is robust to irregular frame timing", () => {
    const k = new KinematicsTracker();
    const rand = rng(7);
    let t = 0;
    let last;
    for (let i = 0; i < 40; i++) {
      t += 17 + rand() * 120; // 7..60 fps
      last = k.update(0, makeHand({ wristX: 0.1 + (0.15 * t) / 1000, wristY: 0.6 }), ASPECT, SW, t, i + 1);
    }
    expect(last!.speed).toBeCloseTo((0.15 * ASPECT) / SW, 6);
  });

  it("measures finger articulation relative to the wrist", () => {
    const k = new KinematicsTracker();
    let last;
    for (let i = 0; i <= 10; i++) {
      last = k.update(0, makeHand({ wristX: 0.5, wristY: 0.6, curl: i / 10 }), ASPECT, SW, i * 33.3, i + 1);
    }
    expect(last!.speed).toBeCloseTo(0, 9);
    expect(last!.fingerSpeed).toBeGreaterThan(0.3);
  });

  it("a frame gap > 300 ms resets the slot", () => {
    const k = new KinematicsTracker();
    k.update(0, makeHand({ wristX: 0.2, wristY: 0.6 }), ASPECT, SW, 0, 1);
    expect(k.update(0, makeHand({ wristX: 0.21, wristY: 0.6 }), ASPECT, SW, 33, 2).valid).toBe(true);
    const after = k.update(0, makeHand({ wristX: 0.6, wristY: 0.6 }), ASPECT, SW, 400, 3);
    expect(after.valid).toBe(false);
    expect(after.speed).toBe(0);
    // a 250 ms gap is bridged
    const next = k.update(0, makeHand({ wristX: 0.62, wristY: 0.6 }), ASPECT, SW, 650, 4);
    expect(next.valid).toBe(true);
  });

  it("a slot whose age did not grow holds a new hand", () => {
    const k = new KinematicsTracker();
    k.update(0, makeHand({ wristX: 0.2, wristY: 0.6 }), ASPECT, SW, 0, 5);
    expect(k.update(0, makeHand({ wristX: 0.8, wristY: 0.6 }), ASPECT, SW, 33, 1).valid).toBe(false);
  });
});

describe("segmentation", () => {
  const { holdMs } = DEFAULT_SEGMENTER_CONFIG;

  it.each([6, 10, 15, 24, 30, 60])("still hand: evidenceReady once, ~holdMs after appearing, at %i fps", (fps) => {
    const frames = run(fps, 1500, () => ({ wristX: 0.5, wristY: 0.6 }));
    const ready = frames.filter((f) => f.segment.evidenceReady);
    expect(ready).toHaveLength(1);
    const half = 500 / fps;
    expect(Math.abs(ready[0].timestamp - holdMs)).toBeLessThanOrEqual(Math.max(half, 0) + 1e-6);
    expect(ready[0].segment.phase).toBe("holding");
    expect(ready[0].segment.evidenceSince).toBe(ready[0].timestamp);
    expect(new Set(frames.map((f) => f.segment.segmentId)).size).toBe(1);
  });

  it.each([10, 30, 60])("moving → hold → move → hold increments segmentId at %i fps", (fps) => {
    // hold A (0-500), move 0.3 image-x over 300 ms (500-800), hold B (800-1400), move back (1400-1700), hold
    const x = (t: number) =>
      t < 500 ? 0.35 : t < 800 ? 0.35 + (0.3 * (t - 500)) / 300 : t < 1400 ? 0.65 : t < 1700 ? 0.65 - (0.3 * (t - 1400)) / 300 : 0.35;
    const frames = run(fps, 2400, (t) => ({ wristX: x(t), wristY: 0.6 }));
    const ready = frames.filter((f) => f.segment.evidenceReady);
    expect(ready).toHaveLength(3);
    expect(ready.map((f) => f.segment.segmentId)).toEqual([1, 2, 3]);
    expect(frames.some((f) => f.segment.phase === "moving")).toBe(true);
    // latency from physical stop to evidence
    const lat2 = ready[1].timestamp - 800;
    const lat3 = ready[2].timestamp - 1700;
    expect(lat2).toBeGreaterThan(0);
    // stop → evidence ≈ holdMs (+ one frame); ~300 ms with a speed-threshold timer
    expect(lat2).toBeLessThanOrEqual(holdMs + 1000 / fps + 1);
    expect(lat3).toBeLessThanOrEqual(holdMs + 1000 / fps + 1);
    // no evidence while moving
    for (const f of ready) expect(f.segment.phase).toBe("holding");
  });

  it.each([10, 30, 60])("±0.3% jitter does not break a hold at %i fps", (fps) => {
    const frames = run(fps, 4000, () => ({ wristX: 0.5, wristY: 0.6 }), { jitterAmp: 0.003, seed: 3 });
    const ready = frames.filter((f) => f.segment.evidenceReady);
    expect(ready).toHaveLength(1);
    expect(ready[0].timestamp).toBeLessThan(400);
    expect(new Set(frames.map((f) => f.segment.segmentId)).size).toBe(1);
    const afterHold = frames.filter((f) => f.timestamp > ready[0].timestamp);
    expect(afterHold.every((f) => f.segment.phase === "holding")).toBe(true);
  });

  it("a handshape change without wrist motion starts a new segment", () => {
    // hold open (0-500), curl over 200 ms, hold curled
    const curl = (t: number) => (t < 500 ? 0 : t < 700 ? (t - 500) / 200 : 1);
    const frames = run(30, 1300, (t) => ({ wristX: 0.5, wristY: 0.6, curl: curl(t) }));
    const ready = frames.filter((f) => f.segment.evidenceReady);
    expect(ready.map((f) => f.segment.segmentId)).toEqual([1, 2]);
    expect(ready[1].timestamp).toBeGreaterThan(700);
  });

  it("a Z-like stroke is detected as dynamic and fires when it stops", () => {
    // hold, then Z: right, down-left diagonal, right (each 150 ms), then the hand stops
    const pts = [[0.4, 0.5], [0.55, 0.5], [0.4, 0.62], [0.55, 0.62]];
    const pos = (t: number): [number, number] => {
      if (t < 500) return [0.4, 0.5];
      const k = (t - 500) / 150;
      if (k >= 3) return [0.55, 0.62];
      const i = Math.floor(k), f = k - i;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    };
    const frames = run(30, 1600, (t) => ({ wristX: pos(t)[0], wristY: pos(t)[1] }));
    expect(frames.some((f) => f.segment.phase === "dynamic")).toBe(true);
    const ready = frames.filter((f) => f.segment.evidenceReady);
    expect(ready).toHaveLength(2);
    expect(ready[1].segment.segmentId).toBe(2);
    expect(frames.some((f) => f.segment.segmentId === 2 && f.segment.phase === "dynamic")).toBe(true);
    expect(ready[1].timestamp).toBeGreaterThan(950);
    expect(ready[1].timestamp - 950).toBeLessThanOrEqual(DEFAULT_SEGMENTER_CONFIG.holdMs + 20);
  });

  it("a straight transition is not dynamic", () => {
    const frames = run(30, 1500, (t) => ({ wristX: t < 500 ? 0.3 : t < 800 ? 0.3 + (t - 500) / 1000 : 0.6, wristY: 0.6 }));
    expect(frames.some((f) => f.segment.phase === "dynamic")).toBe(false);
  });

  it("held-over hands do not count as stillness; hands leaving → idle", () => {
    const p = new SpatioTemporalProcessor();
    const lm = makeHand({ wristX: 0.5, wristY: 0.6 });
    let ready = 0;
    for (let i = 0; i < 20; i++) {
      const f = p.process(makeFrame(i * 33.3, [{ slot: 0, landmarks: lm, ageFrames: i + 1 }], { pose, rawHands: 0 }));
      expect(f.occlusion.heldOver).toBe(true);
      if (f.segment.evidenceReady) ready++;
    }
    expect(ready).toBe(0);
    const idle = p.process(makeFrame(700, [], { pose }));
    expect(idle.segment.phase).toBe("idle");
    expect(idle.segment.evidenceSince).toBeNull();
    expect(idle.spatial).toBeNull();
  });

  it("frame gap > 300 ms resets kinematics and starts a new segment", () => {
    const p = new SpatioTemporalProcessor();
    const lm = makeHand({ wristX: 0.5, wristY: 0.6 });
    let f;
    for (let i = 0; i < 10; i++) f = p.process(makeFrame(i * 33, [{ slot: 0, landmarks: lm, ageFrames: i + 1 }], { pose }));
    expect(f!.kinematics[0]).toMatchObject({ speed: 0 });
    const id = f!.segment.segmentId;
    const after = p.process(makeFrame(297 + 400, [{ slot: 0, landmarks: makeHand({ wristX: 0.2, wristY: 0.6 }), ageFrames: 11 }], { pose }));
    expect(after.kinematics[0].speed).toBe(0);
    expect(after.segment.segmentId).toBe(id + 1);
    expect(after.segment.phase).toBe("settling");
  });
});

describe("SpatioTemporalProcessor", () => {
  it("fills every PipelineFrame field and passes features through untouched", () => {
    const p = new SpatioTemporalProcessor();
    const feats = makeFrame(0, [
      { slot: 0, landmarks: makeHand({ wristX: 0.35, wristY: 0.7 }) },
      { slot: 1, landmarks: makeHand({ wristX: 0.65, wristY: 0.7 }), handedness: "Right" },
    ], { pose });
    const f = p.process(feats, { quality: { brightness: 0.5, contrast: 0.2, sharpness: 1, score: 0.8, issues: [] } });
    expect(f.features).toBe(feats);
    expect(f.quality).toBe(0.8);
    expect(f.spatial!.normalizedHands).toHaveLength(2);
    expect(f.spatial!.orientation.map((o) => o.slot)).toEqual([0, 1]);
    expect(f.kinematics).toHaveLength(2);
    expect(f.segment.segmentId).toBe(1);
    expect(p.process(makeFrame(33, [], {})).quality).toBe(1);
  });

  it("costs < 0.5 ms per frame (two hands, pose, face extras)", () => {
    const p = new SpatioTemporalProcessor();
    const rand = rng(11);
    const N = 3000;
    const face = {
      leftEye: [{ x: 0.53, y: 0.42, z: 0 }], rightEye: [{ x: 0.47, y: 0.42, z: 0 }], leftEyebrow: [], rightEyebrow: [],
      lips: [{ x: 0.5, y: 0.5, z: 0 }], head: null, eyeOpenness: { left: 1, right: 1 }, mouthOpenness: 0, browRaise: 0,
    };
    const frames = Array.from({ length: N }, (_, i) => {
      const t = i * 33.3;
      return makeFrame(t, [
        { slot: 0, landmarks: jitter(makeHand({ wristX: 0.35 + 0.1 * Math.sin(t / 300), wristY: 0.7 }), 0.002, rand), ageFrames: i + 1 },
        { slot: 1, landmarks: jitter(makeHand({ wristX: 0.65, wristY: 0.7, curl: 0.5 + 0.5 * Math.sin(t / 200) }), 0.002, rand), ageFrames: i + 1 },
      ], { pose });
    });
    for (let i = 0; i < 300; i++) p.process(frames[i], { face }); // warm-up
    p.reset();
    const t0 = performance.now();
    for (let i = 0; i < N; i++) p.process(frames[i], { face });
    const perFrame = (performance.now() - t0) / N;
    console.info(`[spatiotemporal] SpatioTemporalProcessor.process: ${(perFrame * 1000).toFixed(1)} µs/frame over ${N} frames`);
    expect(perFrame).toBeLessThan(0.5);
  });
});
