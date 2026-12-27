import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mp = vi.hoisted(() => ({
  forVisionTasks: vi.fn(),
  createFromOptions: vi.fn(),
}));

vi.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { forVisionTasks: mp.forVisionTasks },
  FaceLandmarker: { createFromOptions: mp.createFromOptions },
}));

import { DEFAULT_FACE_MODEL_URL, createFaceAugmenter, getFaceModelUrl } from "./face";

const video = { readyState: 4, videoWidth: 640, videoHeight: 480 } as unknown as HTMLVideoElement;

function fakeLandmarker(detect: (v: unknown, ts: number) => unknown = () => ({ faceLandmarks: [], facialTransformationMatrixes: [] })) {
  return { detectForVideo: vi.fn(detect), close: vi.fn() };
}

const meshResult = () => ({
  faceLandmarks: [Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }))],
  facialTransformationMatrixes: [{ rows: 4, columns: 4, data: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }],
});

beforeEach(() => {
  mp.forVisionTasks.mockReset().mockResolvedValue({});
  mp.createFromOptions.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createFaceAugmenter", () => {
  it("defaults: name face, every 100 ms, official model URL, overridable by env", () => {
    const aug = createFaceAugmenter();
    expect(aug.name).toBe("face");
    expect(aug.everyMs).toBe(100);
    expect(getFaceModelUrl()).toBe(DEFAULT_FACE_MODEL_URL);
    vi.stubEnv("NEXT_PUBLIC_FACE_MODEL_URL", "/models/face.task");
    expect(getFaceModelUrl()).toBe("/models/face.task");
  });

  it("init resolves false when the wasm runtime fails", async () => {
    mp.forVisionTasks.mockRejectedValue(new Error("no wasm"));
    const aug = createFaceAugmenter();
    await expect(aug.init()).resolves.toBe(false);
    expect(aug.process(video, 1)).toBeNull();
  });

  it("init resolves false when both GPU and CPU creation fail, and can retry later", async () => {
    mp.createFromOptions.mockRejectedValue(new Error("model 404"));
    const aug = createFaceAugmenter();
    await expect(aug.init()).resolves.toBe(false);
    expect(mp.createFromOptions).toHaveBeenCalledTimes(2);
    mp.createFromOptions.mockResolvedValue(fakeLandmarker());
    await expect(aug.init()).resolves.toBe(true);
  });

  it("falls back to CPU and passes the expected options", async () => {
    mp.createFromOptions.mockRejectedValueOnce(new Error("no webgl")).mockResolvedValueOnce(fakeLandmarker());
    const aug = createFaceAugmenter();
    await expect(aug.init()).resolves.toBe(true);
    expect(aug.delegate).toBe("CPU");
    const options = mp.createFromOptions.mock.calls[1][1];
    expect(options).toMatchObject({
      baseOptions: { modelAssetPath: DEFAULT_FACE_MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: true,
    });
    expect(mp.forVisionTasks).toHaveBeenCalledWith("/mediapipe/wasm");
  });

  it("concurrent init calls share one load", async () => {
    mp.createFromOptions.mockResolvedValue(fakeLandmarker());
    const aug = createFaceAugmenter();
    const [a, b] = await Promise.all([aug.init(), aug.init()]);
    expect(a && b).toBe(true);
    expect(mp.createFromOptions).toHaveBeenCalledTimes(1);
  });

  it("returns face regions and keeps timestamps strictly increasing", async () => {
    const lm = fakeLandmarker(meshResult);
    mp.createFromOptions.mockResolvedValue(lm);
    const aug = createFaceAugmenter();
    await aug.init();
    const f = aug.process(video, 100);
    expect(f?.head?.yaw).toBeCloseTo(0, 6);
    expect(f?.lips.length).toBeGreaterThan(0);
    aug.process(video, 100); // same timestamp
    aug.process(video, 50); // going backwards
    const ts = lm.detectForVideo.mock.calls.map((c) => c[1] as number);
    expect(ts).toEqual([100, 101, 102]);
  });

  it("returns null with no face or a video that is not ready", async () => {
    mp.createFromOptions.mockResolvedValue(fakeLandmarker());
    const aug = createFaceAugmenter();
    await aug.init();
    expect(aug.process(video, 1)).toBeNull();
    expect(aug.process({ readyState: 1, videoWidth: 0, videoHeight: 0 } as unknown as HTMLVideoElement, 2)).toBeNull();
  });

  it("process never throws; repeated errors close the landmarker", async () => {
    const lm = fakeLandmarker(() => {
      throw new Error("gl lost");
    });
    mp.createFromOptions.mockResolvedValue(lm);
    const aug = createFaceAugmenter({ maxConsecutiveErrors: 2 });
    await aug.init();
    expect(() => aug.process(video, 1)).not.toThrow();
    expect(aug.process(video, 2)).toBeNull();
    expect(lm.close).toHaveBeenCalledTimes(1);
    expect(aug.process(video, 3)).toBeNull();
    expect(lm.detectForVideo).toHaveBeenCalledTimes(2);
  });

  it("dispose during loading closes the late landmarker and resolves false", async () => {
    const lm = fakeLandmarker();
    let resolve!: (v: unknown) => void;
    mp.createFromOptions.mockReturnValue(new Promise((r) => (resolve = r)));
    const aug = createFaceAugmenter();
    const pending = aug.init();
    aug.dispose();
    resolve(lm);
    await expect(pending).resolves.toBe(false);
    expect(lm.close).toHaveBeenCalled();
    expect(aug.process(video, 1)).toBeNull();
  });
});
