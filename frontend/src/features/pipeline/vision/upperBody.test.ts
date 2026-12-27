import { describe, expect, it } from "vitest";
import { FEATURE_SCHEMA_VERSION, type FrameFeatures, type Landmark } from "@/types/recognition";
import type { FaceRegions } from "../contracts";
import { toHolisticFrame, toUpperBody } from "./upperBody";

const pose: Landmark[] = Array.from({ length: 33 }, (_, i) => ({ x: i / 100, y: i / 50, z: -i / 1000 }));

function features(raw: FrameFeatures["frame"]["raw"]): FrameFeatures {
  return {
    schema: FEATURE_SCHEMA_VERSION,
    timestamp: 1234,
    handCount: 0,
    perHand: [],
    dual: null,
    motion: [],
    frame: { timestamp: 1234, imageWidth: 640, imageHeight: 480, hands: [], ...(raw !== undefined ? { raw } : {}) },
  };
}

describe("toUpperBody", () => {
  it("maps the MediaPipe pose indices", () => {
    const b = toUpperBody(pose, new Array(33).fill(0.9));
    expect(b.nose).toEqual(pose[0]);
    expect(b.leftShoulder).toEqual(pose[11]);
    expect(b.rightShoulder).toEqual(pose[12]);
    expect(b.leftElbow).toEqual(pose[13]);
    expect(b.rightElbow).toEqual(pose[14]);
    expect(b.leftWrist).toEqual(pose[15]);
    expect(b.rightWrist).toEqual(pose[16]);
    expect(b.leftHip).toEqual(pose[23]);
    expect(b.rightHip).toEqual(pose[24]);
    expect(b.visibility.leftShoulder).toBe(0.9);
  });

  it("nulls points below 0.5 visibility but keeps their visibility", () => {
    const vis = new Array(33).fill(0.9);
    vis[23] = 0.2;
    vis[24] = 0.5;
    const b = toUpperBody(pose, vis);
    expect(b.leftHip).toBeNull();
    expect(b.visibility.leftHip).toBe(0.2);
    expect(b.rightHip).toEqual(pose[24]); // exactly 0.5 is kept
  });

  it("handles short input", () => {
    const b = toUpperBody(pose.slice(0, 5), []);
    expect(b.nose).toBeNull();
    expect(b.leftShoulder).toBeNull();
    expect(b.visibility.nose).toBe(0);
  });
});

describe("toHolisticFrame", () => {
  const face = { head: null } as unknown as FaceRegions;

  it("uses raw pose when present", () => {
    const f = toHolisticFrame(features({ hands: [], pose: { landmarks: pose, visibility: new Array(33).fill(1) } }), face);
    expect(f.timestamp).toBe(1234);
    expect(f.hands).toEqual([]);
    expect(f.body?.rightWrist).toEqual(pose[16]);
    expect(f.face).toBe(face);
  });

  it("body is null without raw or without pose", () => {
    expect(toHolisticFrame(features(undefined), null).body).toBeNull();
    expect(toHolisticFrame(features({ hands: [], pose: null }), null).body).toBeNull();
  });
});
