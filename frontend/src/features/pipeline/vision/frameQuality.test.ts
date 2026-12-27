import { describe, expect, it } from "vitest";
import { assessFrameQuality, createQualityAugmenter, rgbaToLuma } from "./frameQuality";

const W = 96;
const H = 72;

function image(fn: (x: number, y: number) => number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = fn(x, y);
  return out;
}

/** 3x3 box blur, `passes` times (edges clamped). */
function blur(src: Uint8ClampedArray, passes: number): Uint8ClampedArray {
  let cur = src;
  for (let p = 0; p < passes; p++) {
    const next = new Uint8ClampedArray(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = Math.min(W - 1, Math.max(0, x + dx));
            const yy = Math.min(H - 1, Math.max(0, y + dy));
            s += cur[yy * W + xx];
          }
        }
        next[y * W + x] = Math.round(s / 9);
      }
    }
    cur = next;
  }
  return cur;
}

const sharp = image((x, y) => ((Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 200 : 60));

describe("assessFrameQuality", () => {
  it("flags a dark frame", () => {
    const q = assessFrameQuality(image(() => 10), W, H);
    expect(q.brightness).toBeCloseTo(10 / 255, 5);
    expect(q.issues).toContain("too_dark");
    expect(q.score).toBeLessThan(0.1);
  });

  it("flags a bright frame", () => {
    const q = assessFrameQuality(image(() => 245), W, H);
    expect(q.issues).toContain("too_bright");
    expect(q.issues).not.toContain("too_dark");
    expect(q.score).toBeLessThan(0.1);
  });

  it("flags a flat frame as low contrast and blurry, but not dark or bright", () => {
    const q = assessFrameQuality(image(() => 128), W, H);
    expect(q.contrast).toBe(0);
    expect(q.sharpness).toBe(0);
    expect(q.issues).toEqual(["low_contrast", "blurry"]);
    expect(q.score).toBe(0);
  });

  it("accepts a sharp, well-exposed frame", () => {
    const q = assessFrameQuality(sharp, W, H);
    expect(q.issues).toEqual([]);
    expect(q.sharpness).toBeGreaterThan(1);
    expect(q.contrast).toBeGreaterThan(0.2);
    expect(q.score).toBeGreaterThan(0.9);
  });

  it("sharpness drops monotonically as the same frame is blurred, and heavy blur is flagged", () => {
    const s0 = assessFrameQuality(sharp, W, H).sharpness;
    const s1 = assessFrameQuality(blur(sharp, 1), W, H).sharpness;
    const heavy = assessFrameQuality(blur(sharp, 4), W, H);
    expect(s1).toBeLessThan(s0);
    expect(heavy.sharpness).toBeLessThan(s1);
    expect(heavy.issues).toContain("blurry");
  });

  it("a smooth gradient has contrast but no detail", () => {
    const q = assessFrameQuality(image((x) => 40 + Math.round((180 * x) / (W - 1))), W, H);
    expect(q.issues).not.toContain("low_contrast");
    expect(q.issues).toContain("blurry");
  });

  it("never throws on empty or short input", () => {
    expect(assessFrameQuality(new Uint8Array(0), 0, 0).score).toBe(0);
    expect(assessFrameQuality(new Uint8Array(10), W, H).score).toBe(0);
    expect(assessFrameQuality(new Uint8Array(4), -2, Number.NaN).score).toBe(0);
  });
});

describe("rgbaToLuma", () => {
  it("converts white, black and pure green", () => {
    const luma = rgbaToLuma(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 0, 255, 0, 255]));
    expect(Array.from(luma)).toEqual([255, 0, 149]);
  });
});

describe("createQualityAugmenter", () => {
  const video = (ready = 4) => ({ readyState: ready, videoWidth: 640, videoHeight: 480 }) as unknown as HTMLVideoElement;

  it("init resolves false when no canvas is available", async () => {
    const aug = createQualityAugmenter({ createContext: () => null });
    await expect(aug.init()).resolves.toBe(false);
    expect(aug.process(video(), 0)).toBeNull();
  });

  it("init resolves false (not rejects) when canvas creation throws", async () => {
    const aug = createQualityAugmenter({
      createContext: () => {
        throw new Error("boom");
      },
    });
    await expect(aug.init()).resolves.toBe(false);
  });

  it("assesses the downscaled frame and defaults to every 250 ms", async () => {
    const rgba = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const v = sharp[i];
      rgba.set([v, v, v, 255], i * 4);
    }
    const aug = createQualityAugmenter({
      createContext: () => ({
        drawImage: () => undefined,
        getImageData: () => ({ data: rgba }) as ImageData,
      }),
    });
    expect(aug.name).toBe("quality");
    expect(aug.everyMs).toBe(250);
    await expect(aug.init()).resolves.toBe(true);
    expect(aug.process(video(1), 0)).toBeNull(); // not ready
    const q = aug.process(video(), 0);
    expect(q?.issues).toEqual([]);
    aug.dispose();
    expect(aug.process(video(), 0)).toBeNull();
  });

  it("process never throws when drawing fails", async () => {
    const aug = createQualityAugmenter({
      createContext: () => ({
        drawImage: () => {
          throw new Error("tainted");
        },
        getImageData: () => {
          throw new Error("unreachable");
        },
      }),
    });
    await aug.init();
    expect(() => aug.process(video(), 0)).not.toThrow();
    expect(aug.process(video(), 0)).toBeNull();
  });
});
