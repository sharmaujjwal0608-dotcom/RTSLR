import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FrameFeatures, HandFrame } from "@/types/recognition";
import { setUnifiedWordDelay, setUnifiedWordScore, unifiedLive, UNIFIED_STABILIZER, UNIFIED_WORDS, UnifiedModel, unifiedClassId, wordTiming, wristHeight, wristHeightInfo } from "./index";
import { Stabilizer } from "../../stabilizer";
import { windowInput, type FsFrame } from "../fingerspelling/features";
import { Student } from "../fingerspelling/student";
import parity from "./__fixtures__/parity.json";

// Fixtures: real INCLUDE test-session frames with the Python reference (RTSLR-V2 training/unified/export_unified.py):
// "long" = one whole sign (word view), "short" = 0.45 s inside it with the letter view's cleared columns.
type Case = { clip: string; view: "long" | "short"; frames: FsFrame[]; top: string; x: number[][]; prob: number[] };
const { classes, cases } = parity as unknown as { classes: string[]; cases: Case[] };

// vitest runs from the frontend folder
const assetDir = join(process.cwd(), "public", "models", "unified");
const meta = JSON.parse(readFileSync(join(assetDir, "student.json"), "utf-8"));
function loadStudent() {
  const bin = readFileSync(join(assetDir, "student.bin"));
  return new Student(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
}
const fetcher = (async (url: RequestInfo | URL) => {
  const name = String(url).split("/").pop()!;
  const data = readFileSync(join(assetDir, name));
  return new Response(name.endsWith(".json") ? data.toString("utf-8") : data);
}) as typeof fetch;

const toFeatures = (f: FsFrame): FrameFeatures => {
  const lm = (p: number[][]) => p.map(([x, y, z]) => ({ x, y, z }));
  const hands = [f.right, f.left].filter(Boolean);
  const frame: HandFrame = { timestamp: f.t, imageWidth: 1920, imageHeight: 1080, hands: [] };
  frame.raw = {
    hands: [
      ...(f.right ? [{ landmarks: lm(f.right.image), worldLandmarks: f.right.world ? lm(f.right.world) : null, handedness: "Right" as const }] : []),
      ...(f.left ? [{ landmarks: lm(f.left.image), worldLandmarks: f.left.world ? lm(f.left.world) : null, handedness: "Left" as const }] : []),
    ],
    pose: f.pose ? { landmarks: lm(f.pose.image), visibility: f.pose.vis } : null,
  };
  return { schema: "rtslr-features-1", timestamp: f.t, handCount: hands.length as 0 | 1 | 2, perHand: [], dual: null, motion: [], frame };
};

describe("unified model files", () => {
  it("has 26 letters, the 52 words the Studio knows, and no-sign, in the exported order", () => {
    expect(meta.classes).toEqual(classes);
    expect(meta.letters).toEqual(classes);
    expect(classes.slice(0, 26).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(classes[classes.length - 1]).toBe("__none__");
    expect(classes.slice(26, -1).sort()).toEqual(Object.keys(UNIFIED_WORDS).sort());
  });
  it("gives the word I its own id, apart from the letter I", () => {
    expect(unifiedClassId("I")).toBe("fs-I");
    expect(unifiedClassId("i")).toBe("uw-i");
    expect(unifiedClassId("you (plural)")).toBe("uw-youplural");
    expect(unifiedClassId("good morning")).toBe("uw-goodmorning");
  });
});

describe("unified features and network match the Python reference", () => {
  const student = loadStudent();
  const clear = new Set<number>(meta.short_view_clear);
  it.each(cases.map((c, i) => [i, c.view, c] as const))("case %i (%s view)", (_i, view, c) => {
    const { x } = windowInput(c.frames, student.mean, student.std, view === "short" ? clear : undefined);
    let worst = 0;
    c.x.forEach((row, k) => row.forEach((v, d) => { worst = Math.max(worst, Math.abs(x[k * row.length + d] - v)); }));
    expect(worst).toBeLessThan(2e-3);
    const p = student.predict(x);
    p.forEach((v, k) => expect(Math.abs(v - c.prob[k])).toBeLessThan(1e-4));
    expect(classes[p.indexOf(Math.max(...p))]).toBe(c.top);
  });
});

describe("UnifiedModel.predict", () => {
  const model = new UnifiedModel("/m/", fetcher);
  const longCases = cases.filter((c) => c.view === "long");

  it("reads a whole word sign once the hands go down, and reports it as a word", async () => {
    await model.load();
    let hits = 0;
    for (const c of longCases) {
      model.reset();
      for (const f of c.frames) model.predict(toFeatures(f));
      const tEnd = c.frames[c.frames.length - 1].t;
      let word = null;
      for (let k = 1; k <= 12; k++) {
        const r = model.predict(toFeatures({ t: tEnd + 40 * k, left: null, right: null, pose: c.frames[c.frames.length - 1].pose }));
        if (r.status === "recognized") word = r;
      }
      if (c.top in UNIFIED_WORDS && word) {
        expect(word.classId?.startsWith("uw-")).toBe(true);
        if (word.label === UNIFIED_WORDS[c.top].en) hits++;
      }
    }
    // the segmenter takes the sign span from the live frames, so most (not necessarily all) agree with Python
    expect(hits).toBeGreaterThanOrEqual(Math.ceil(longCases.filter((c) => c.top in UNIFIED_WORDS).length / 2));
   }, 30000); // runs the network many times; slow when the whole suite runs at once

  it("writes the word after the chosen delay, and leaves the default as it was", async () => {
    expect(wordTiming(0.9)).toEqual({ gapMs: 300, holdMs: 500 });
    expect(wordTiming(0.5)).toEqual({ gapMs: 300, holdMs: 100 });
    expect(wordTiming(2)).toEqual({ gapMs: 1400, holdMs: 500 });
    await model.load();
    const c = longCases.find((x) => x.top === "pleased")!; // a sign the live logic reads with a clear score
    const last = c.frames[c.frames.length - 1];
    const written = (seconds: number) => {
      setUnifiedWordDelay(seconds);
      model.reset();
      const stab = new Stabilizer({ minScore: UNIFIED_STABILIZER.minScore, holdMs: UNIFIED_STABILIZER.holdSeconds * 1000 });
      for (const f of c.frames) stab.update(model.predict(toFeatures(f)));
      for (let ms = 33; ms <= 3000; ms += 33) {
        const { commit } = stab.update(model.predict(toFeatures({ t: last.t + ms, left: null, right: null, pose: last.pose })));
        if (commit?.classId.startsWith("uw-")) return ms;
      }
      return null;
    };
    try {
      for (const seconds of [0.5, 0.9, 1.6]) {
        const ms = written(seconds);
        expect(ms).not.toBeNull();
        expect(Math.abs(ms! - seconds * 1000)).toBeLessThan(70); // two frames
      }
    } finally {
      setUnifiedWordDelay(0.9);
    }
  }, 30000);

  it.each([30, 10, 7.5, 6, 4])("writes a recognised word once, also at %s pictures a second", async (fps) => {
    await model.load();
    const c = longCases.find((x) => x.top === "pleased")!;
    const last = c.frames[c.frames.length - 1];
    model.reset();
    const stab = new Stabilizer({ minScore: UNIFIED_STABILIZER.minScore, holdMs: UNIFIED_STABILIZER.holdSeconds * 1000 });
    for (const f of c.frames) stab.update(model.predict(toFeatures(f)));
    const written: string[] = [];
    let shownUntil = 0;
    for (let ms = 1000 / fps; ms <= 5000; ms += 1000 / fps) {
      const r = model.predict(toFeatures({ t: last.t + ms, left: null, right: null, pose: last.pose }));
      if (r.status === "recognized") shownUntil = ms;
      const { commit } = stab.update(r);
      if (commit) written.push(commit.classId);
    }
    expect(written).toEqual([unifiedClassId("pleased")]);
    expect(shownUntil).toBeLessThanOrEqual(3100); // the pause that ends the sign, one picture, and the longest a word is shown
  }, 30000);

  it("writes a word only when it reaches the chosen score", async () => {
    await model.load();
    const c = longCases.find((x) => x.top === "house")!; // the live logic scores this sign just under 0.15
    const last = c.frames[c.frames.length - 1];
    const word = (score: number | null) => {
      setUnifiedWordScore(score);
      model.reset();
      for (const f of c.frames) model.predict(toFeatures(f));
      let label: string | null = null;
      for (let k = 1; k <= 12; k++) {
        const r = model.predict(toFeatures({ t: last.t + 40 * k, left: null, right: null, pose: last.pose }));
        if (r.status === "recognized") label = r.label;
      }
      return { label, needed: unifiedLive.current!.lastCheck!.needed };
    };
    try {
      expect(word(null)).toEqual({ label: null, needed: 0.15 });
      expect(word(0.1)).toEqual({ label: UNIFIED_WORDS.house.en, needed: 0.1 });
      expect(word(0.4)).toEqual({ label: null, needed: 0.4 });
    } finally {
      setUnifiedWordScore(null);
    }
  }, 30000);

  it("does not report a word while the sign is still going on", async () => {
    await model.load();
    model.reset();
    const c = longCases[0];
    for (const f of c.frames) {
      const r = model.predict(toFeatures(f));
      expect(r.classId?.startsWith("uw-") ?? false).toBe(false);
    }
  });

  it("measures wrist height on the shoulder-to-hip scale", () => {
    const img = Array.from({ length: 33 }, () => [0.5, 0.5, 0] as [number, number, number]);
    img[11] = [0.6, 0.3, 0]; img[12] = [0.4, 0.3, 0]; img[23] = [0.6, 0.9, 0]; img[24] = [0.4, 0.9, 0];
    img[15] = [0.6, 0.6, 0]; img[16] = [0.4, 0.84, 0];
    expect(wristHeight({ image: img, vis: new Array(33).fill(1) })).toBeCloseTo(0.5, 6);
    expect(Number.isNaN(wristHeight(null))).toBe(true);
  });

  it("estimates the hip line from the shoulders when sitting (hips out of view)", () => {
    const img = Array.from({ length: 33 }, () => [0.5, 0.5, 0] as [number, number, number]);
    img[11] = [0.6, 0.3, 0]; img[12] = [0.4, 0.3, 0]; img[23] = [0.6, 1.4, 0]; img[24] = [0.4, 1.4, 0];
    img[15] = [0.5, 0.5, 0]; img[16] = [0.5, 0.9, 0];
    const vis = new Array(33).fill(1); vis[23] = 0.1; vis[24] = 0.1;
    // shoulder width 0.2 * (4/3) in image-height units; hip line 1.51 widths below the shoulders
    const info = wristHeightInfo({ image: img, vis }, 4 / 3);
    expect(info.hipsEstimated).toBe(true);
    expect(info.height).toBeCloseTo(0.2 / (1.51 * 0.2 * (4 / 3)), 6);
    // hips seen: measured as before
    expect(wristHeightInfo({ image: img.map((p, i) => (i === 23 || i === 24 ? [p[0], 0.9, 0] : p)) as typeof img, vis: new Array(33).fill(1) }).hipsEstimated).toBe(false);
  });

  it("does not offer letters while the hand is moving fast", async () => {
    await model.load();
    model.reset();
    const c = longCases[0];
    // replay the sign at 4x speed: wrists move fast, so no letter may be reported as recognised
    const fast = c.frames.map((f, i) => ({ ...f, t: c.frames[0].t + i * 10 }));
    for (const f of fast) {
      const r = model.predict(toFeatures(f));
      if (r.classId?.startsWith("fs-")) expect(r.status).not.toBe("recognized");
    }
  });

  it("says it needs body tracking when frames carry no raw landmarks", async () => {
    await model.load();
    const f = toFeatures(cases[0].frames[0]);
    delete f.frame.raw;
    expect(model.predict(f).status).toBe("unsupported");
  });
});
