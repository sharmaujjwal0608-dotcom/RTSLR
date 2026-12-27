import { describe, expect, it } from "vitest";
import { SpatialNormalizer, palmSize, shoulderReference } from "./normalize";
import { handOrientation, orientationFromPoints } from "./orientation";
import { bboxIoU, computeOcclusion } from "./occlusion";
import { ASPECT, makeFrame, makeHand, makePose } from "./synthetic";

describe("normalize", () => {
  it("centres on mid-shoulder with shoulder-width units (aspect-corrected)", () => {
    const pose = makePose(0.5, 0.75, 0.3);
    const hand = makeHand({ wristX: 0.65, wristY: 0.55 });
    const f = makeFrame(0, [{ slot: 0, landmarks: hand }], { pose });
    const n = new SpatialNormalizer().process(f.frame);
    expect(n.source).toBe("shoulders");
    expect(n.scale).toBeCloseTo(0.3 * ASPECT, 9);
    const w = n.spatial!.normalizedHands[0].landmarks[0];
    expect(w[0]).toBeCloseTo(((0.65 - 0.5) * ASPECT) / (0.3 * ASPECT), 9); // 0.5 shoulder widths right
    expect(w[1]).toBeCloseTo((0.55 - 0.75) / (0.3 * ASPECT), 9);
  });

  it("ignores low-visibility shoulders and falls back to palm size", () => {
    const pose = makePose(0.5, 0.75, 0.3, 0.2);
    expect(shoulderReference(pose, ASPECT)).toBeNull();
    const hand = makeHand({ wristX: 0.5, wristY: 0.6 });
    const norm = new SpatialNormalizer();
    const n = norm.process(makeFrame(0, [{ slot: 0, landmarks: hand }], { pose }).frame);
    expect(n.source).toBe("palm");
    expect(n.scale).toBeCloseTo(palmSize(hand, ASPECT) * 3.4, 9);
  });

  it("holds the shoulder reference through a short pose dropout", () => {
    const hand = makeHand({ wristX: 0.5, wristY: 0.6 });
    const norm = new SpatialNormalizer();
    norm.process(makeFrame(0, [{ slot: 0, landmarks: hand }], { pose: makePose() }).frame);
    const n = norm.process(makeFrame(200, [{ slot: 0, landmarks: hand }], { pose: null }).frame);
    expect(n.source).toBe("held_shoulders");
    expect(n.scale).toBeCloseTo(0.3 * ASPECT, 9);
  });
});

describe("orientation", () => {
  const facing = makeHand({ wristX: 0.5, wristY: 0.7 });

  it("upright open hand faces the camera with zero angles", () => {
    const o = handOrientation(facing, ASPECT, "Left");
    expect(o.palmFacingCamera).toBe(true);
    expect(o.palmNormal[2]).toBeCloseTo(-1, 6);
    expect(o.yaw).toBeCloseTo(0, 6);
    expect(o.pitch).toBeCloseTo(0, 6);
    expect(o.roll).toBeCloseTo(0, 6);
  });

  it("handedness flips the normal; a mirrored hand with the other label agrees", () => {
    expect(handOrientation(facing, ASPECT, "Right").palmFacingCamera).toBe(false);
    const mirrored = facing.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
    expect(handOrientation(mirrored, ASPECT, "Right").palmFacingCamera).toBe(true);
  });

  it.each([30, -45, 70])("roll %i° in the image plane", (deg) => {
    const o = handOrientation(makeHand({ wristX: 0.5, wristY: 0.7, rollDeg: deg }), ASPECT, "Left");
    expect(o.roll).toBeCloseTo(deg, 6);
    expect(o.palmFacingCamera).toBe(true);
  });

  it.each([25, -40, 60])("yaw %i° about the vertical axis", (deg) => {
    const o = handOrientation(makeHand({ wristX: 0.5, wristY: 0.7, yawDeg: deg }), ASPECT, "Left");
    expect(o.yaw).toBeCloseTo(deg, 6);
    expect(o.pitch).toBeCloseTo(0, 6);
  });

  it("pitch and turned-away palm", () => {
    expect(handOrientation(makeHand({ wristX: 0.5, wristY: 0.7, pitchDeg: 35 }), ASPECT, "Left").pitch).toBeCloseTo(35, 6);
    const away = handOrientation(makeHand({ wristX: 0.5, wristY: 0.7, yawDeg: 180 }), ASPECT, "Left");
    expect(away.palmFacingCamera).toBe(false);
    expect(away.palmNormal[2]).toBeCloseTo(1, 6);
  });

  it("degenerate hand gives a zero normal", () => {
    const flat = Array.from({ length: 21 }, () => [0, 0, 0] as [number, number, number]);
    expect(orientationFromPoints(flat).palmNormal).toEqual([0, 0, 0]);
  });
});

describe("occlusion", () => {
  it("overlapping hands have IoU > 0, separated hands 0", () => {
    const a = makeHand({ wristX: 0.45, wristY: 0.7 });
    const b = makeHand({ wristX: 0.5, wristY: 0.72 });
    const far = makeHand({ wristX: 0.9, wristY: 0.7 });
    expect(bboxIoU(a, b)).toBeGreaterThan(0);
    expect(bboxIoU(a, a)).toBeCloseTo(1, 9);
    expect(bboxIoU(a, far)).toBe(0);
    const occ = computeOcclusion(makeFrame(0, [{ slot: 0, landmarks: a }, { slot: 1, landmarks: b }]).frame, null, NaN, ASPECT);
    expect(occ.handsOverlap).toBe(true);
  });

  it("detects a hand near the face from the pose nose", () => {
    const pose = makePose(0.5, 0.75, 0.3); // nose at (0.5, 0.45)
    const nearFace = makeHand({ wristX: 0.52, wristY: 0.6 });
    const low = makeHand({ wristX: 0.8, wristY: 0.95, size: 0.2 });
    const sw = 0.3 * ASPECT;
    expect(computeOcclusion(makeFrame(0, [{ slot: 0, landmarks: nearFace }], { pose }).frame, null, sw, ASPECT).handNearFace).toBe(true);
    expect(computeOcclusion(makeFrame(0, [{ slot: 0, landmarks: low }], { pose }).frame, null, sw, ASPECT).handNearFace).toBe(false);
  });

  it("flags held-over hands (tracked but not detected this frame)", () => {
    const a = makeHand({ wristX: 0.3, wristY: 0.7 });
    const b = makeHand({ wristX: 0.7, wristY: 0.7 });
    const held = makeFrame(0, [{ slot: 0, landmarks: a }, { slot: 1, landmarks: b }], { pose: null, rawHands: 1 });
    expect(computeOcclusion(held.frame, null, NaN, ASPECT).heldOver).toBe(true);
    const live = makeFrame(0, [{ slot: 0, landmarks: a }], { pose: null });
    expect(computeOcclusion(live.frame, null, NaN, ASPECT).heldOver).toBe(false);
    expect(computeOcclusion(makeFrame(0, [{ slot: 0, landmarks: a }]).frame, null, NaN, ASPECT).heldOver).toBe(false);
  });
});
