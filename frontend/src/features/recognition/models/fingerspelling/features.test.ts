import { describe, expect, it } from "vitest";
import { assignHands } from "./features";

// The features and the network are checked against the Python reference in ../unified/unified.test.ts.
describe("assignHands", () => {
  const hand = (x: number) => ({ image: Array.from({ length: 21 }, () => [x, 0.5, 0] as [number, number, number]), world: null, label: "Left" });
  const poseImg = Array.from({ length: 33 }, () => [0.5, 0.5, 0] as [number, number, number]);
  poseImg[15] = [0.7, 0.5, 0];
  poseImg[16] = [0.3, 0.5, 0];
  const pose = { image: poseImg, vis: new Array(33).fill(1) };
  it("matches hands to the pose wrists", () => {
    const r = assignHands([hand(0.31), hand(0.69)], pose);
    expect(r.right?.image[0][0]).toBe(0.31);
    expect(r.left?.image[0][0]).toBe(0.69);
  });
  it("falls back to swapped MediaPipe labels without a pose", () => {
    expect(assignHands([hand(0.3)], null).right).toBeDefined();
  });
});
