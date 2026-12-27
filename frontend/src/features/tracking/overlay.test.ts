import { describe, expect, it } from "vitest";
import { openHand, trackedHand, handFrame } from "./fixtures";
import { overlayKey, overlayUnchanged, renderOverlay } from "./overlay";

const size = { width: 640, height: 360, dpr: 2 };

describe("overlay skip logic", () => {
  it("skips only consecutive frames without hands at the same size and source", () => {
    const empty = overlayKey(size, { frame: handFrame([]), source: "camera" });
    const withHand = overlayKey(size, { frame: handFrame([trackedHand(0, openHand())]), source: "camera" });
    expect(overlayUnchanged(null, empty)).toBe(false);
    expect(overlayUnchanged(empty, { ...empty })).toBe(true);
    expect(overlayUnchanged(empty, withHand)).toBe(false);
    expect(overlayUnchanged(withHand, withHand)).toBe(false);
    expect(overlayUnchanged(withHand, empty)).toBe(false);
    expect(overlayUnchanged(empty, { ...empty, width: 641 })).toBe(false);
    expect(overlayUnchanged(empty, { ...empty, dpr: 1 })).toBe(false);
    const sim = overlayKey(size, { frame: null, source: "simulator", simulatorBadge: "A" });
    expect(overlayUnchanged(sim, overlayKey(size, { frame: null, source: "simulator", simulatorBadge: "B" }))).toBe(false);
    expect(overlayUnchanged(empty, sim)).toBe(false);
  });
});

describe("the simulator badge on the canvas", () => {
  /** A canvas context that only counts the text it is asked to draw. */
  function context() {
    const texts: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, key) => {
        if (key === "fillText") return (text: string) => texts.push(text);
        if (key === "measureText") return () => ({ width: 10 });
        if (key in target) return target[key as string];
        return () => {};
      },
      set: (target, key, value) => {
        target[key as string] = value;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;
    return { ctx, texts };
  }
  const input = {
    frame: null,
    source: "simulator" as const,
    mirror: false,
    settings: { showSkeleton: true, showBoundingBox: false, showLabels: true },
  };

  it("is drawn with its text, or with the default text when none is given", () => {
    const named = context();
    renderOverlay(named.ctx, size, { ...input, simulatorBadge: "Simulator" });
    expect(named.texts).toEqual(["Simulator"]);
    const byDefault = context();
    renderOverlay(byDefault.ctx, size, input);
    expect(byDefault.texts).toHaveLength(1);
  });

  it("is not drawn for an empty text: the page then shows its own label", () => {
    const { ctx, texts } = context();
    renderOverlay(ctx, size, { ...input, simulatorBadge: "" });
    expect(texts).toEqual([]);
  });

  it("is never drawn for the camera", () => {
    const { ctx, texts } = context();
    renderOverlay(ctx, size, { ...input, source: "camera", simulatorBadge: "Simulator" });
    expect(texts).toEqual([]);
  });
});
