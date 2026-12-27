/**
 * Rough timing of the pure functions (prints mean ms per call). Loose bounds only, so CI noise never fails it.
 */
import { describe, expect, it } from "vitest";
import type { Landmark } from "@/types/recognition";
import { assessFrameQuality, rgbaToLuma } from "./frameQuality";
import { toFaceRegions } from "./faceRegions";
import { toUpperBody } from "./upperBody";

function time(fn: () => void, iterations: number): number {
  for (let i = 0; i < 50; i++) fn(); // warm-up
  const t0 = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  return (performance.now() - t0) / iterations;
}

describe("vision timings", () => {
  it("pure functions are cheap", () => {
    const W = 96;
    const H = 72;
    const rgba = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < rgba.length; i++) rgba[i] = (i * 37) & 255;
    const luma = new Uint8ClampedArray(W * H);
    const mesh: Landmark[] = Array.from({ length: 478 }, (_, i) => ({ x: (i % 20) / 20, y: i / 478, z: 0 }));
    const matrix = { data: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -40, 1] };
    const pose: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
    const vis = new Array(33).fill(0.9);

    const quality = time(() => assessFrameQuality(rgbaToLuma(rgba, luma), W, H), 2000);
    const face = time(() => toFaceRegions(mesh, matrix, 4 / 3), 20000);
    const faceFallback = time(() => toFaceRegions(mesh, null, 4 / 3), 20000);
    const body = time(() => toUpperBody(pose, vis), 50000);

    console.info(
      `[vision timings] rgbaToLuma+assessFrameQuality 96x72: ${quality.toFixed(4)} ms; ` +
        `toFaceRegions(matrix): ${face.toFixed(4)} ms; toFaceRegions(landmark fallback): ${faceFallback.toFixed(4)} ms; ` +
        `toUpperBody: ${body.toFixed(5)} ms`,
    );
    expect(quality).toBeLessThan(5);
    expect(face).toBeLessThan(1);
    expect(body).toBeLessThan(1);
  });
});
