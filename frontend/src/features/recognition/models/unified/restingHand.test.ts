import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { FrameFeatures } from "@/types/recognition";
import type { FsFrame, FsHand, Points, Vec3 } from "../fingerspelling/features";
import { unifiedLive, UNIFIED_TRIAL, UnifiedModel } from "./index";
import { isParked, MAX_DRIFT, MIN_DROP, MIN_GAP, PARKED_DRIFT, restingHand, withoutRestingHand } from "./restingHand";

// Made-up landmarks only. All sizes below are in palms (wrist to middle knuckle); one palm = PALM of the image height.
const ASPECT = 16 / 9, PALM = 0.08;
/** An upright open hand, middle knuckle one palm above the wrist. */
const SHAPE: [number, number][] = [
  [0, 0], [-0.3, -0.2], [-0.5, -0.45], [-0.65, -0.7], [-0.75, -0.9],
  [-0.3, -0.95], [-0.35, -1.35], [-0.37, -1.6], [-0.38, -1.8],
  [0, -1], [0, -1.45], [0, -1.75], [0, -2],
  [0.22, -0.93], [0.25, -1.35], [0.27, -1.6], [0.28, -1.8],
  [0.42, -0.8], [0.5, -1.1], [0.54, -1.3], [0.57, -1.5],
];
const TOP = 2; // the hand reaches this far above its wrist
/** Wrist at (x, y): x in image heights from the left, y in image heights from the top. */
const hand = (x: number, y: number): FsHand => ({
  image: SHAPE.map(([a, b], i): Vec3 => [(x + a * PALM) / ASPECT, y + b * PALM, -0.002 * i]),
  world: SHAPE.map(([a, b], i): Vec3 => [a * 0.09, b * 0.09, -0.002 * i]),
});
const wrist = (h: FsHand): Vec3 => h.image[0];

/** Shoulders at 0.3, hips at 0.9, 0.4 image heights apart; the signer's left is on the right of the picture. */
function body(left: FsHand, right: FsHand): FsFrame["pose"] {
  const image: Points = Array.from({ length: 33 }, (): Vec3 => [0.5, 0.2, 0]);
  const put = (i: number, x: number, y: number) => { image[i] = [x / ASPECT, y, 0]; };
  const mid = ASPECT / 2;
  put(11, mid + 0.2, 0.3); put(12, mid - 0.2, 0.3); put(23, mid + 0.15, 0.9); put(24, mid - 0.15, 0.9);
  image[15] = wrist(left); image[16] = wrist(right);
  return { image, vis: new Array(33).fill(1) };
}
type At = (i: number) => [number, number];
/** 0.45 s at 30 fps. */
const window = (left: At, right: At, withBody = true): FsFrame[] =>
  Array.from({ length: 14 }, (_, i) => {
    const l = hand(...left(i)), r = hand(...right(i));
    return { t: 1000 + i * 33, left: l, right: r, pose: withBody ? body(l, r) : null };
  });
const at = (x: number, y: number): At => () => [x, y];
const UP = 0.4, X_RIGHT = 0.7, X_LEFT = 1.0;
/** Wrist height of a lower hand straight below the raised one, with `gap` palms between the closest points. */
const below = (gap: number) => UP + (TOP + gap) * PALM;
const REST = 0.8;

describe("restingHand", () => {
  it.each([true, false])("finds the low, still hand on either side (body seen: %s)", (withBody) => {
    expect(restingHand(window(at(X_LEFT, REST), at(X_RIGHT, UP), withBody), ASPECT)).toBe("left");
    expect(restingHand(window(at(X_LEFT, UP), at(X_RIGHT, REST), withBody), ASPECT)).toBe("right");
  });

  it("takes only that hand out and leaves the original frames alone", () => {
    const frames = window(at(X_LEFT, REST), at(X_RIGHT, UP));
    const out = withoutRestingHand(frames, ASPECT);
    expect(out.every((f, i) => f.left === null && f.right === frames[i].right && f.pose === frames[i].pose && f.t === frames[i].t)).toBe(true);
    expect(frames.every((f) => f.left !== null)).toBe(true);
  });

  it("keeps both hands when they are near each other without touching", () => {
    for (const gap of [0.1, 0.4, 0.7, MIN_GAP - 0.05]) {
      const frames = window(at(X_RIGHT, below(gap)), at(X_RIGHT, UP), false);
      expect(withoutRestingHand(frames, ASPECT)).toBe(frames);
    }
    expect(restingHand(window(at(X_RIGHT, below(MIN_GAP + 0.05)), at(X_RIGHT, UP), false), ASPECT)).toBe("left");
  });

  it("keeps both hands when they are far apart at about the same height", () => {
    const y = UP + (MIN_DROP - 0.1) * PALM;
    expect(restingHand(window(at(1.4, y), at(0.4, UP), false), ASPECT)).toBeNull();
  });

  it("keeps both hands while the lower one moves, such as on its way up to join a letter", () => {
    const step = (MAX_DRIFT * 1.2 * PALM) / 13;
    expect(restingHand(window((i) => [X_LEFT, REST - i * step], at(X_RIGHT, UP)), ASPECT)).toBeNull();
    expect(restingHand(window((i) => [X_LEFT, REST - (i * step) / 2], at(X_RIGHT, UP)), ASPECT)).toBe("left");
  });

  it("keeps both hands while the signing hand is still coming up", () => {
    expect(restingHand(window(at(X_LEFT, REST), (i) => [X_RIGHT, i < 4 ? REST : UP]), ASPECT)).toBeNull();
  });

  it("keeps both hands while the upper one moves, as in a one-handed word sign", () => {
    const step = (MAX_DRIFT * 1.2 * PALM) / 13;
    expect(restingHand(window(at(X_LEFT, REST), (i) => [X_RIGHT + i * step, UP]), ASPECT)).toBeNull();
    expect(restingHand(window(at(X_LEFT, REST), (i) => [X_RIGHT + (i * step) / 2, UP]), ASPECT)).toBe("left");
  });

  it("keeps both hands when the lower one is held up at the chest", () => {
    const raised = at(X_LEFT, 0.5), high = at(X_RIGHT, 0.25);
    expect(restingHand(window(raised, high, true), ASPECT)).toBeNull();
    expect(restingHand(window(raised, high, false), ASPECT)).toBe("left"); // the body is what tells it apart
  });

  it("copes with dropped detections, and is unsure with too few frames or without the signing hand", () => {
    const frames = window(at(X_LEFT, REST), at(X_RIGHT, UP));
    expect(restingHand(frames.map((f, i) => (i % 3 ? f : { ...f, left: null })), ASPECT)).toBe("left");
    expect(restingHand(frames.map((f, i) => (i < 12 ? { ...f, left: null } : f)), ASPECT)).toBeNull();
    expect(restingHand(frames.map((f, i) => (i === 13 ? { ...f, right: null } : f)), ASPECT)).toBeNull();
    expect(restingHand(frames.map((f) => ({ ...f, left: null })), ASPECT)).toBeNull();
    expect(restingHand([], ASPECT)).toBeNull();
  });

  it("keeps both hands when a landmark is missing", () => {
    const frames = window(at(X_LEFT, REST), at(X_RIGHT, UP));
    frames[5].left!.image[8] = [NaN, NaN, NaN];
    expect(restingHand(frames, ASPECT)).toBeNull();
  });
});

const fetcher = (async (url: RequestInfo | URL) => {
  const data = readFileSync(join(process.cwd(), "public", String(url)));
  return new Response(String(url).endsWith(".json") ? data.toString("utf-8") : data);
}) as typeof fetch;
const toFeatures = (f: FsFrame): FrameFeatures => {
  const lm = (p: Points) => p.map(([x, y, z]) => ({ x, y, z }));
  const one = (h: FsHand | null, handedness: "Left" | "Right") => (h ? [{ landmarks: lm(h.image), worldLandmarks: lm(h.world!), handedness }] : []);
  const hands = [...one(f.right, "Right"), ...one(f.left, "Left")];
  return {
    schema: "rtslr-features-1", timestamp: f.t, handCount: hands.length as 0 | 1 | 2, perHand: [], dual: null, motion: [],
    frame: { timestamp: f.t, imageWidth: 1920, imageHeight: 1080, hands: [], raw: { hands, pose: f.pose ? { landmarks: lm(f.pose.image), visibility: f.pose.vis } : null } },
  };
};

describe("Stage A with a resting hand", () => {
  const model = new UnifiedModel(null, fetcher);
  const read = (frames: FsFrame[]) => {
    model.reset();
    return frames.map((f) => model.predict(toFeatures(f))).pop()!;
  };

  it.each(["left", "right"] as const)("reads the letter as if the resting %s hand were not there", async (rest) => {
    await model.load();
    const other = rest === "left" ? "right" : "left";
    const frames = rest === "left" ? window(at(X_LEFT, REST), at(X_RIGHT, UP)) : window(at(X_LEFT, UP), at(X_RIGHT, REST));
    const both = read(frames), alone = read(frames.map((f) => ({ ...f, [rest]: null })));
    expect(both.candidates).toEqual(alone.candidates);
    expect(both.score).toBe(alone.score);
    expect(both.handsUsed).toBe(2);
    expect(frames.every((f) => f[other])).toBe(true);
  });

  it("gives the letter view both hands when they are near, and the word view both hands always", async () => {
    await model.load();
    const short = vi.spyOn(model, "classifyShort"), long = vi.spyOn(model, "classifyLong");
    read(window(at(X_RIGHT, below(0.5)), at(X_RIGHT, UP)));
    expect(short.mock.lastCall![0].every((f) => f.left && f.right)).toBe(true);

    const frames = window(at(X_LEFT, REST), at(X_RIGHT, UP));
    read(frames);
    expect(short.mock.lastCall![0].every((f) => !f.left && f.right)).toBe(true);
    const last = frames[frames.length - 1];
    for (let k = 1; k <= 12; k++) model.predict(toFeatures({ t: last.t + 40 * k, left: null, right: null, pose: last.pose }));
    expect(long).toHaveBeenCalledTimes(1);
    expect(long.mock.lastCall![0].filter((f) => f.left && f.right).length).toBeGreaterThanOrEqual(frames.length);
  });
});

it("shows the trial both hands: it has learned letters with a resting hand in view", async () => {
  const model = new UnifiedModel(null, fetcher, UNIFIED_TRIAL);
  await model.load();
  const short = vi.spyOn(model, "classifyShort");
  for (const f of window(at(X_LEFT, REST), at(X_RIGHT, UP))) model.predict(toFeatures(f));
  expect(short.mock.lastCall![0].every((f) => f.left && f.right)).toBe(true);
});

/** The word view with one hand only lying in view. Heights: shoulders 0.3, hips 0.9, so DESK is raised (0.6) and DOWN is not. */
describe("a sign made while the other hand lies in view", () => {
  const DESK = 0.66, DOWN = 0.95;
  type Hand = "left" | "right";
  const model = new UnifiedModel(null, fetcher);
  model.classifyShort = () => null;
  const long = vi.fn(() => null);
  model.classifyLong = long;
  const x = { left: X_LEFT, right: X_RIGHT };
  /** Plays wrist heights at 30 fps (seconds, height of the signing hand); the other hand stays on the desk or is away. */
  const play = async (signs: Hand, idle: number | null, parts: [number, (s: number) => number][]) => {
    await model.load();
    model.reset();
    long.mockClear();
    let i = 0;
    for (const [seconds, y] of parts)
      for (let k = 0; k < seconds * 30; k++, i++) {
        const up = hand(x[signs], y(k / 30)), other = hand(x[signs === "left" ? "right" : "left"], idle ?? DOWN);
        const [l, r] = signs === "left" ? [up, other] : [other, up];
        const seen = (side: Hand) => (side === signs ? y(k / 30) < DOWN : idle !== null);
        model.predict(toFeatures({ t: 1000 + i * 33, left: seen("left") ? l : null, right: seen("right") ? r : null, pose: body(l, r) }));
      }
    return unifiedLive.current!;
  };
  const down = () => DOWN, wave = (s: number) => 0.4 + 0.08 * Math.sin(s * 9);

  it.each(["left", "right"] as const)("ends the sign when the signing %s hand goes down", async (signs) => {
    const live = await play(signs, DESK, [[1.5, wave], [0.6, down]]);
    expect(long).toHaveBeenCalledTimes(1);
    expect(live.segment).toBeNull();
  });

  it("does not count the time the hand was lying there before and between signs", async () => {
    await play("right", DESK, [[2, down], [1.2, wave], [1.5, down], [1.2, wave], [0.6, down]]);
    expect(long).toHaveBeenCalledTimes(2);
    for (const [frames] of long.mock.calls as unknown as [FsFrame[]][]) {
      const ms = frames[frames.length - 1].t - frames[0].t;
      expect(ms).toBeGreaterThan(1000);
      expect(ms).toBeLessThan(1500);
    }
  });

  it("keeps the sign open while the signing hand is up, even when it is held still", async () => {
    const live = await play("right", DESK, [[3, () => 0.4]]);
    expect(long).not.toHaveBeenCalled();
    expect(live.segment!.ms).toBeGreaterThan(2800);
  });

  it("does not take a letter held low by one hand alone for a parked hand", async () => {
    const live = await play("right", null, [[3, () => DESK]]);
    expect(long).not.toHaveBeenCalled();
    expect(live.segment!.ms).toBeGreaterThan(2800);
  });

  it("knows a parked hand by how little it moves", () => {
    const frames = (step: number, n = 40) => Array.from({ length: n }, (_, i): FsFrame => {
      const l = hand(X_LEFT + i * step, DESK), r = hand(X_RIGHT, UP);
      return { t: i * 33, left: l, right: r, pose: body(l, r) };
    });
    const limit = (PARKED_DRIFT * 0.4) / 28; // shoulders are 0.4 image heights apart; 28 steps last just over 0.9 s
    expect(isParked(frames(0), "left", ASPECT)).toBe(true);
    expect(isParked(frames(limit * 0.9), "left", ASPECT)).toBe(true);
    expect(isParked(frames(limit * 1.1), "left", ASPECT)).toBe(false);
    expect(isParked(frames(0, 20), "left", ASPECT)).toBe(false); // not long enough yet
    expect(isParked(frames(0).map((f) => ({ ...f, left: null })), "left", ASPECT)).toBe(false);
  });
});
