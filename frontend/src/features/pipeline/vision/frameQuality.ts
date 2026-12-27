/**
 * Frame quality (pipeline stage 1, Agent 2).
 *
 * `assessFrameQuality` is a pure function over a luma (grey) image. `createQualityAugmenter` downsizes the
 * camera frame to a tiny canvas (96x72 by default), converts it to luma and calls it, at most every 250 ms,
 * so the cost stays far below one hand-landmarker call.
 *
 * Thresholds are heuristics for webcam input, not learned values; they are exported so callers can see them.
 */
import type { FrameAugmenter, FrameQuality, FrameQualityIssue } from "../contracts";

/** Mean luma below this is "too_dark" (0..1). */
export const DARK_THRESHOLD = 0.25;
/** Mean luma above this is "too_bright" (0..1). */
export const BRIGHT_THRESHOLD = 0.85;
/** Luma standard deviation below this is "low_contrast" (0..1). */
export const LOW_CONTRAST_THRESHOLD = 0.08;
/** Normalised sharpness below this is "blurry". */
export const BLURRY_THRESHOLD = 0.15;
/**
 * Variance of the 4-neighbour Laplacian (in 0..255 luma units²) that maps to sharpness 1. Chosen for a
 * 96x72 downscale of an in-focus 640x480 webcam frame of a person; finer textures can exceed 1.
 */
export const SHARPNESS_REFERENCE = 300;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Rec. 601 luma from RGBA bytes (integer approximation). Writes into `out` when given. */
export function rgbaToLuma(rgba: Uint8ClampedArray | Uint8Array, out?: Uint8ClampedArray): Uint8ClampedArray {
  const n = rgba.length >> 2;
  const luma = out && out.length >= n ? out : new Uint8ClampedArray(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    luma[i] = (77 * rgba[j] + 150 * rgba[j + 1] + 29 * rgba[j + 2]) >> 8;
  }
  return luma;
}

/**
 * Brightness (mean luma), contrast (luma std-dev), sharpness (variance of Laplacian / SHARPNESS_REFERENCE),
 * an overall 0..1 score and the issues found. Never throws; an empty or undersized buffer yields score 0.
 */
export function assessFrameQuality(
  luma: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): FrameQuality {
  const w = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  const h = Number.isFinite(height) ? Math.max(0, Math.floor(height)) : 0;
  const n = w * h;
  if (n === 0 || luma.length < n) {
    return { brightness: 0, contrast: 0, sharpness: 0, score: 0, issues: [] };
  }

  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const v = luma[i];
    sum += v;
    sumSq += v * v;
  }
  const mean = sum / n;
  const variance = Math.max(0, sumSq / n - mean * mean);

  // Variance of the 4-neighbour Laplacian over interior pixels.
  let lapSum = 0;
  let lapSumSq = 0;
  let lapN = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const lap = luma[i - 1] + luma[i + 1] + luma[i - w] + luma[i + w] - 4 * luma[i];
      lapSum += lap;
      lapSumSq += lap * lap;
      lapN++;
    }
  }
  const lapVar = lapN > 0 ? Math.max(0, lapSumSq / lapN - (lapSum / lapN) ** 2) : 0;

  const brightness = mean / 255;
  const contrast = Math.sqrt(variance) / 255;
  const sharpness = lapVar / SHARPNESS_REFERENCE;

  const issues: FrameQualityIssue[] = [];
  if (brightness < DARK_THRESHOLD) issues.push("too_dark");
  if (brightness > BRIGHT_THRESHOLD) issues.push("too_bright");
  if (contrast < LOW_CONTRAST_THRESHOLD) issues.push("low_contrast");
  if (sharpness < BLURRY_THRESHOLD) issues.push("blurry");

  // Each factor is 1 inside its comfortable range and falls off linearly outside it.
  const brightFactor =
    brightness < 0.3 ? clamp01((brightness - 0.05) / 0.25) : brightness > 0.75 ? clamp01((0.98 - brightness) / 0.23) : 1;
  const contrastFactor = clamp01(contrast / 0.15);
  const sharpFactor = clamp01(sharpness / 0.5);
  const score = clamp01(brightFactor * contrastFactor * (0.5 + 0.5 * sharpFactor));

  return { brightness, contrast, sharpness, score, issues };
}

/* ------------------------------------------------------------------ */
/* Augmenter                                                           */
/* ------------------------------------------------------------------ */

type Ctx2D = Pick<CanvasRenderingContext2D, "drawImage" | "getImageData">;

export type QualityAugmenterOptions = {
  /** Downscaled analysis size. Default 96x72. */
  width?: number;
  height?: number;
  /** Minimum ms between runs. Default 250. */
  everyMs?: number;
  /** Test hook / custom canvas source. Default: OffscreenCanvas, else a DOM canvas. */
  createContext?: (width: number, height: number) => Ctx2D | null;
};

function defaultContext(width: number, height: number): Ctx2D | null {
  try {
    if (typeof OffscreenCanvas !== "undefined") {
      const ctx = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
      if (ctx) return ctx as unknown as Ctx2D;
    }
    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas.getContext("2d", { willReadFrequently: true });
    }
  } catch {
    // Fall through: no canvas available.
  }
  return null;
}

export function createQualityAugmenter(opts: QualityAugmenterOptions = {}): FrameAugmenter<FrameQuality> {
  const width = opts.width ?? 96;
  const height = opts.height ?? 72;
  const makeContext = opts.createContext ?? defaultContext;
  let ctx: Ctx2D | null = null;
  let luma: Uint8ClampedArray | null = null;

  return {
    name: "quality",
    everyMs: opts.everyMs ?? 250,
    init(): Promise<boolean> {
      try {
        if (!ctx) ctx = makeContext(width, height);
        if (ctx && !luma) luma = new Uint8ClampedArray(width * height);
        return Promise.resolve(ctx !== null);
      } catch {
        ctx = null;
        return Promise.resolve(false);
      }
    },
    process(video: HTMLVideoElement): FrameQuality | null {
      try {
        if (!ctx || !luma) return null;
        // HAVE_CURRENT_DATA (2) or better, with known dimensions.
        if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
        ctx.drawImage(video, 0, 0, width, height);
        const image = ctx.getImageData(0, 0, width, height);
        return assessFrameQuality(rgbaToLuma(image.data, luma), width, height);
      } catch {
        return null;
      }
    },
    dispose(): void {
      ctx = null;
      luma = null;
    },
  };
}
