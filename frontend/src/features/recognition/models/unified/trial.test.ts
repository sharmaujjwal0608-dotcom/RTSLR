import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { FrameFeatures } from "@/types/recognition";
import { UNIFIED_TRIAL, UNIFIED_TRIAL_WORDS, UnifiedModel, unifiedClassId } from "./index";
import { flatWordRow } from "./wordView";
import { windowInput, type FsFrame } from "../fingerspelling/features";
import { Student } from "../fingerspelling/student";
import parity from "./__fixtures__/parity_trial.json";

// The trial against its Python reference (RTSLR-V2 training/islconnect/export_trial.py).
type Case = { clip: string; view: "long" | "short"; frames: FsFrame[]; top: string; x: number[][]; prob: number[] };
const { classes, cases } = parity as unknown as { classes: string[]; cases: Case[] };
const file = (name: string) => readFileSync(join(process.cwd(), "public", "models", "unified_trial", name));
const meta = JSON.parse(file("student.json").toString("utf-8"));

const toFeatures = (f: FsFrame): FrameFeatures => {
  const lm = (p: number[][]) => p.map(([x, y, z]) => ({ x, y, z }));
  const hand = (h: FsFrame["left"], handedness: "Left" | "Right") => (h ? [{ landmarks: lm(h.image), worldLandmarks: h.world ? lm(h.world) : null, handedness }] : []);
  const hands = [...hand(f.right, "Right"), ...hand(f.left, "Left")];
  return {
    schema: "rtslr-features-1", timestamp: f.t, handCount: hands.length as 0 | 1 | 2, perHand: [], dual: null, motion: [],
    frame: { timestamp: f.t, imageWidth: 1920, imageHeight: 1080, hands: [], raw: { hands, pose: f.pose ? { landmarks: lm(f.pose.image), visibility: f.pose.vis } : null } },
  };
};

describe("the 139-word trial", () => {
  const bin = file("student.bin");
  const student = new Student(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer);
  const clear = new Set<number>(meta.short_view_clear);

  it("has 26 letters, the 139 words the Studio knows, and no-sign, each word with its own id", () => {
    expect(meta.classes).toEqual(classes);
    expect(meta.word_view).toBe("flat-nodepth-1");
    const words = classes.slice(26, -1);
    expect(words).toHaveLength(139);
    expect([...words].sort()).toEqual(Object.keys(UNIFIED_TRIAL_WORDS).sort());
    expect(new Set(words.map(unifiedClassId)).size).toBe(139);
  });

  it.each(cases.map((c, i) => [i, c.view, c] as const))("case %i (%s view) matches Python", (_i, view, c) => {
    const { x } = view === "short" ? windowInput(c.frames, student.mean, student.std, clear) : windowInput(c.frames, student.mean, student.std, undefined, flatWordRow);
    let worst = 0;
    c.x.forEach((row, k) => row.forEach((v, d) => { worst = Math.max(worst, Math.abs(x[k * row.length + d] - v)); }));
    expect(worst).toBeLessThan(2e-3);
    const p = student.predict(x);
    p.forEach((v, k) => expect(Math.abs(v - c.prob[k])).toBeLessThan(1e-4));
    expect(classes[p.indexOf(Math.max(...p))]).toBe(c.top);
  });

  it("reads whole word signs in the live logic, from its own files", async () => {
    const asked: string[] = [];
    const model = new UnifiedModel(null, (async (url: RequestInfo | URL) => {
      asked.push(String(url));
      const name = String(url).split("/").pop()!;
      return new Response(name.endsWith(".json") ? file(name).toString("utf-8") : file(name));
    }) as typeof fetch, UNIFIED_TRIAL);
    await model.load();
    expect(asked.every((url) => url.startsWith("/models/unified_trial/"))).toBe(true);
    const long = cases.filter((c) => c.view === "long");
    let hits = 0;
    for (const c of long) {
      model.reset();
      for (const f of c.frames) model.predict(toFeatures(f));
      const last = c.frames[c.frames.length - 1];
      let label: string | null = null;
      for (let k = 1; k <= 12; k++) {
        const r = model.predict(toFeatures({ t: last.t + 40 * k, left: null, right: null, pose: last.pose }));
        if (r.status === "recognized") label = r.label;
      }
      if (label === UNIFIED_TRIAL_WORDS[c.top].en) hits++;
    }
    // the live logic finds the start and end of a sign itself, so not every clip has to agree
    expect(hits).toBeGreaterThanOrEqual(Math.ceil(long.length / 2));
  }, 30000);
});
