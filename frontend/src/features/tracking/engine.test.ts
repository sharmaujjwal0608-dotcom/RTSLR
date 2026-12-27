import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FrameFeatures } from "@/types/recognition";
import { TrackingEngine } from "./engine";
import { openHand } from "./fixtures";
import {
  deferred,
  fakeStream,
  fakeVideo,
  flush,
  installMediaDevices,
  removeMediaDevices,
  setSecureContext,
  setVisibility,
} from "./testing";
import type { FrameMeta, RawHandDetection } from "./types";

const landmarkerMock = vi.hoisted(() => ({
  load: vi.fn(),
  detect: vi.fn(),
  reportFailure: vi.fn(),
  applyThresholds: vi.fn(),
  loadState: vi.fn(() => ({ status: "ready", delegate: "GPU", error: null })),
}));

vi.mock("./landmarker", () => ({
  loadHandLandmarker: landmarkerMock.load,
  detectHands: landmarkerMock.detect,
  reportLandmarkerFailure: landmarkerMock.reportFailure,
  applyHandThresholds: landmarkerMock.applyThresholds,
  getLandmarkerLoadState: landmarkerMock.loadState,
  getHandModelUrl: () => "/hand.task",
  prefersCpuDelegate: () => false,
  MEDIAPIPE_WASM_PATH: "/mediapipe/wasm",
}));

/** Manual animation-frame queue. */
function installRaf() {
  let nextId = 1;
  const queue = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    queue.set(nextId, cb);
    return nextId++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    queue.delete(id);
  });
  return {
    pending: () => queue.size,
    step(now: number) {
      const callbacks = [...queue.values()];
      queue.clear();
      for (const cb of callbacks) cb(now);
    },
  };
}

const fakeCanvas = () =>
  ({ getContext: () => null, width: 0, height: 0, clientWidth: 640, clientHeight: 480 }) as unknown as HTMLCanvasElement;

const detection = (x: number): RawHandDetection => ({
  landmarks: openHand(x),
  handedness: "Right",
  handednessScore: 0.9,
});

describe("TrackingEngine", () => {
  let raf: ReturnType<typeof installRaf>;
  let engine: TrackingEngine;
  let frames: { features: FrameFeatures; meta: FrameMeta }[];

  beforeEach(() => {
    raf = installRaf();
    setSecureContext(true);
    setVisibility("visible");
    landmarkerMock.load.mockReset().mockResolvedValue({});
    landmarkerMock.detect.mockReset().mockReturnValue([]);
    landmarkerMock.reportFailure.mockReset();
    engine = new TrackingEngine();
    frames = [];
    engine.onFrame((features, meta) => frames.push({ features, meta }));
  });

  afterEach(() => {
    engine.dispose();
    removeMediaDevices();
    vi.unstubAllGlobals();
  });

  it("starts idle with no source", () => {
    expect(engine.getState()).toMatchObject({ status: "idle", source: null, error: null, handCount: 0 });
  });

  describe("simulator", () => {
    it("delivers frames labelled as simulator and never touches the camera", () => {
      const media = installMediaDevices(() => Promise.resolve(fakeStream()));
      engine.startSimulator(fakeCanvas(), { pose: "B", twoHands: true });
      expect(engine.getState()).toMatchObject({ status: "running", source: "simulator", cameraLive: false });

      raf.step(1000);
      raf.step(1033);
      expect(frames).toHaveLength(2);
      expect(frames.every((f) => f.meta.source === "simulator")).toBe(true);
      expect(frames[1].features.handCount).toBe(2);
      expect(frames[1].features.dual).toHaveLength(156);
      expect(engine.getState().handCount).toBe(2);
      expect(media.getUserMedia).not.toHaveBeenCalled();
      expect(landmarkerMock.load).not.toHaveBeenCalled();
    });

    it("reports no hands while paused and stops delivering after stop()", () => {
      engine.startSimulator(fakeCanvas());
      raf.step(0);
      engine.setSimulatorOptions({ paused: true });
      raf.step(33);
      expect(frames[1].features.handCount).toBe(0);
      expect(engine.getState().handCount).toBe(0);

      engine.stop();
      expect(raf.pending()).toBe(0);
      raf.step(66);
      expect(frames).toHaveLength(2);
      expect(engine.getState()).toMatchObject({ status: "idle", source: null });
    });

    it("stops calling a listener after it unsubscribes", () => {
      const listener = vi.fn();
      const off = engine.onFrame(listener);
      engine.startSimulator(fakeCanvas());
      raf.step(0);
      off();
      raf.step(33);
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("publishes fps about twice a second without a state change per frame", () => {
      const onState = vi.fn();
      engine.startSimulator(fakeCanvas());
      raf.step(0);
      engine.subscribe(onState);
      for (let i = 1; i <= 20; i++) raf.step(i * 40);
      expect(engine.getState().fps).toBe(25);
      expect(onState.mock.calls.length).toBeLessThanOrEqual(2);
    });
  });

  describe("camera", () => {
    it("reports an error instead of starting when the elements are not mounted", async () => {
      const media = installMediaDevices(() => Promise.resolve(fakeStream()));
      await engine.startCamera(null, null);
      expect(engine.getState()).toMatchObject({ status: "error", error: { code: "not_mounted" } });
      expect(media.getUserMedia).not.toHaveBeenCalled();
    });

    it("goes through permission, model loading and running, then delivers camera frames", async () => {
      const stream = fakeStream();
      installMediaDevices(() => Promise.resolve(stream));
      const model = deferred<object>();
      landmarkerMock.load.mockReturnValue(model.promise);
      landmarkerMock.detect.mockReturnValue([detection(0.4)]);
      const video = fakeVideo();
      const statuses: string[] = [];
      engine.subscribe(() => statuses.push(engine.getState().status));

      const started = engine.startCamera(video, fakeCanvas());
      expect(engine.getState()).toMatchObject({ status: "requesting_permission", source: "camera" });
      await flush(10);
      expect(engine.getState()).toMatchObject({ status: "loading_model", cameraLive: true });
      model.resolve({});
      await started;
      expect(engine.getState()).toMatchObject({ status: "running", source: "camera" });
      expect(new Set(statuses)).toEqual(new Set(["requesting_permission", "loading_model", "running"]));

      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      expect(frames).toHaveLength(1);
      expect(frames[0].meta.source).toBe("camera");
      expect(frames[0].features.handCount).toBe(1);
      expect(frames[0].features.perHand[0]).toMatchObject({ slot: 0, handedness: "Right" });
      expect(frames[0].features.frame).toMatchObject({ imageWidth: 640, imageHeight: 480 });

      // Same video time again: no new frame is processed.
      raf.step(116);
      expect(frames).toHaveLength(1);
      expect(video.style.transform).toBe("scaleX(-1)");
    });

    it("stops the stream when stop() is called while the model is loading", async () => {
      const stream = fakeStream();
      installMediaDevices(() => Promise.resolve(stream));
      const model = deferred<object>();
      landmarkerMock.load.mockReturnValue(model.promise);
      const video = fakeVideo();

      const started = engine.startCamera(video, fakeCanvas());
      await flush(10);
      expect(engine.getState().status).toBe("loading_model");
      engine.stop();
      expect(stream.tracks[0].readyState).toBe("ended");
      expect(video.srcObject).toBeNull();

      model.resolve({});
      await started;
      expect(engine.getState()).toMatchObject({ status: "idle", source: null, cameraLive: false });
      expect(raf.pending()).toBe(0);
    });

    it("stops a late stream when stop() is called during the permission prompt", async () => {
      const pending = deferred<MediaStream>();
      installMediaDevices(() => pending.promise);
      const video = fakeVideo();
      const started = engine.startCamera(video, fakeCanvas());
      engine.stop();
      const late = fakeStream();
      pending.resolve(late);
      await started;
      expect(late.tracks[0].stop).toHaveBeenCalled();
      expect(video.srcObject).toBeNull();
      expect(engine.getState().status).toBe("idle");
      expect(raf.pending()).toBe(0);
    });

    it("ignores a second startCamera while one is in progress", async () => {
      const pending = deferred<MediaStream>();
      const media = installMediaDevices(() => pending.promise);
      const video = fakeVideo();
      const canvas = fakeCanvas();
      const first = engine.startCamera(video, canvas);
      await engine.startCamera(video, canvas);
      expect(media.getUserMedia).toHaveBeenCalledTimes(1);
      pending.resolve(fakeStream());
      await first;
      await engine.startCamera(video, canvas);
      expect(media.getUserMedia).toHaveBeenCalledTimes(1);
    });

    it("reports a model problem, not a camera problem, and stops the camera", async () => {
      const stream = fakeStream();
      installMediaDevices(() => Promise.resolve(stream));
      landmarkerMock.load.mockRejectedValue(new Error("Hand tracking could not be loaded"));
      const video = fakeVideo();
      await engine.startCamera(video, fakeCanvas());
      expect(engine.getState()).toMatchObject({
        status: "error",
        error: { code: "model_load_failed" },
        cameraLive: false,
      });
      expect(stream.tracks[0].readyState).toBe("ended");
      expect(video.srcObject).toBeNull();
    });

    it("uses contact hand thresholds only while body tracking is on", async () => {
      landmarkerMock.applyThresholds.mockReset();
      const landmarker = { id: "hands" };
      landmarkerMock.load.mockResolvedValue(landmarker);
      installMediaDevices(() => Promise.resolve(fakeStream()));
      await engine.startCamera(fakeVideo(), fakeCanvas());
      expect(landmarkerMock.applyThresholds).toHaveBeenLastCalledWith(landmarker, false);
      engine.updateSettings({ withPose: true });
      expect(landmarkerMock.applyThresholds).toHaveBeenLastCalledWith(landmarker, true);
      engine.updateSettings({ withPose: false });
      expect(landmarkerMock.applyThresholds).toHaveBeenLastCalledWith(landmarker, false);
    });

    it("surfaces a denied permission with its own code", async () => {
      const denied = new Error("denied");
      denied.name = "NotAllowedError";
      installMediaDevices(() => Promise.reject(denied));
      await engine.startCamera(fakeVideo(), fakeCanvas());
      expect(engine.getState()).toMatchObject({ status: "error", error: { code: "permission_denied" } });
    });

    it("stops the camera when the detector throws", async () => {
      const stream = fakeStream();
      installMediaDevices(() => Promise.resolve(stream));
      landmarkerMock.detect.mockImplementation(() => {
        throw new Error("graph failed");
      });
      const video = fakeVideo();
      await engine.startCamera(video, fakeCanvas());
      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      expect(engine.getState()).toMatchObject({ status: "error", error: { code: "tracking_failed" } });
      expect(stream.tracks[0].readyState).toBe("ended");
      expect(landmarkerMock.reportFailure).toHaveBeenCalledTimes(1);
      expect(raf.pending()).toBe(0);
    });

    it("pauses on tab hide, cancels the loop and resumes only on request", async () => {
      const media = installMediaDevices(() => Promise.resolve(fakeStream()));
      const video = fakeVideo();
      await engine.startCamera(video, fakeCanvas());
      expect(raf.pending()).toBe(1);

      setVisibility("hidden");
      expect(engine.getState()).toMatchObject({ status: "paused_hidden", source: null, cameraLive: false });
      expect(raf.pending()).toBe(0);

      setVisibility("visible");
      await flush(10);
      expect(engine.getState().status).toBe("paused_hidden");
      expect(media.getUserMedia).toHaveBeenCalledTimes(1);

      await engine.resume();
      expect(engine.getState().status).toBe("running");
      expect(media.getUserMedia).toHaveBeenCalledTimes(2);
    });

    it("switching to the simulator stops the camera", async () => {
      const stream = fakeStream();
      installMediaDevices(() => Promise.resolve(stream));
      await engine.startCamera(fakeVideo(), fakeCanvas());
      engine.startSimulator(fakeCanvas());
      expect(stream.tracks[0].readyState).toBe("ended");
      expect(engine.getState()).toMatchObject({ status: "running", source: "simulator", cameraLive: false });
    });

    it("keeps slot identity when the detector swaps its output order", async () => {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      const video = fakeVideo();
      await engine.startCamera(video, fakeCanvas());
      const setTime = (t: number) => ((video as unknown as { currentTime: number }).currentTime = t);

      landmarkerMock.detect.mockReturnValue([detection(0.3), detection(0.7)]);
      setTime(0.1);
      raf.step(100);
      landmarkerMock.detect.mockReturnValue([detection(0.7), detection(0.3)]);
      setTime(0.2);
      raf.step(133);

      const xs = frames.map((f) => f.features.frame.hands.map((h) => h.landmarks[0].x));
      expect(xs[1][0]).toBeCloseTo(xs[0][0], 5);
      expect(xs[1][1]).toBeCloseTo(xs[0][1], 5);
      expect(frames[1].features.frame.hands.map((h) => h.ageFrames)).toEqual([2, 2]);
    });
  });
  describe("instrumentation", () => {
    it("passes per-stage timings with every frame and summarises them in getPerfStats", () => {
      engine.startSimulator(fakeCanvas(), { twoHands: true });
      for (let i = 0; i < 10; i++) raf.step(i * 40);
      const timings = frames[9].meta.extras?.timings;
      expect(timings).toBeDefined();
      for (const key of ["features", "listeners", "total"] as const) {
        expect(typeof timings![key]).toBe("number");
        expect(timings![key]).toBeGreaterThanOrEqual(0);
      }
      const stats = engine.getPerfStats();
      expect(stats.frames).toBe(10);
      expect(stats.fps).toBeCloseTo(25, 0);
      expect(stats.stages.features.samples).toBe(10);
      expect(stats.stages.total.p95).toBeGreaterThanOrEqual(stats.stages.total.p50);
      expect(stats.stages.hands).toBeUndefined();
    });

    it("reports hand timings and the delegate for camera frames", async () => {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      landmarkerMock.detect.mockReturnValue([detection(0.4)]);
      const video = fakeVideo();
      await engine.startCamera(video, fakeCanvas());
      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      expect(frames[0].meta.extras?.timings?.hands).toBeGreaterThanOrEqual(0);
      const stats = engine.getPerfStats();
      expect(stats.detector).toBe("main");
      expect(stats.delegates.hands).toBe("GPU");
      expect(stats.stages.hands.samples).toBe(1);
    });
  });

  describe("augmenters", () => {
    const makeAugmenter = (name: string, everyMs: number, process: () => unknown) => ({
      name,
      everyMs,
      init: vi.fn(() => Promise.resolve(true)),
      process: vi.fn(process),
      dispose: vi.fn(),
    });

    async function startCameraAt() {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      const video = fakeVideo();
      await engine.startCamera(video, fakeCanvas());
      let t = 0;
      return (now: number) => {
        t += 0.033;
        (video as unknown as { currentTime: number }).currentTime = t;
        raf.step(now);
      };
    }

    it("initialises lazily, throttles to everyMs and reuses the last result in between", async () => {
      let calls = 0;
      const quality = makeAugmenter("quality", 100, () => ({ score: ++calls }));
      engine.setAugmenters([quality]);
      expect(quality.init).not.toHaveBeenCalled();
      const step = await startCameraAt();

      step(100); // starts init
      expect(quality.init).toHaveBeenCalledTimes(1);
      expect(frames[0].meta.extras).not.toHaveProperty("quality");
      await flush();
      step(133); // runs
      step(166); // cached
      step(240); // runs again
      expect(quality.process).toHaveBeenCalledTimes(2);
      expect(frames.map((f) => (f.meta.extras?.quality as { score: number } | undefined)?.score)).toEqual([
        undefined,
        1,
        1,
        2,
      ]);
      expect(engine.getPerfStats().augmenters.quality.status).toBe("ready");
    });

    it("disables a failing augmenter without stopping the camera or the others", async () => {
      const broken = makeAugmenter("face", 0, () => {
        throw new Error("no face model");
      });
      const quality = makeAugmenter("quality", 0, () => ({ score: 1 }));
      const unavailable = { ...makeAugmenter("depth", 0, () => 1), init: vi.fn(() => Promise.resolve(false)) };
      engine.setAugmenters([broken, quality, unavailable]);
      const step = await startCameraAt();
      step(100);
      await flush();
      step(133);
      step(166);
      expect(engine.getState().status).toBe("running");
      expect(broken.process).toHaveBeenCalledTimes(1);
      expect(broken.dispose).toHaveBeenCalledTimes(1);
      expect(unavailable.process).not.toHaveBeenCalled();
      expect(frames[2].meta.extras).toHaveProperty("quality");
      expect(frames[2].meta.extras).not.toHaveProperty("face");
      expect(engine.getPerfStats().augmenters).toMatchObject({
        face: { status: "disabled", error: "no face model" },
        depth: { status: "disabled" },
        quality: { status: "ready" },
      });
    });

    it("disposes augmenters that are removed from the list", () => {
      const a = makeAugmenter("quality", 0, () => null);
      engine.setAugmenters([a]);
      engine.setAugmenters([]);
      expect(a.dispose).toHaveBeenCalledTimes(1);
    });
  });

  describe("overlay", () => {
    function recordingCanvas() {
      const calls: Record<string, number> = {};
      const ctx = new Proxy({} as Record<string | symbol, unknown>, {
        get(target, prop) {
          if (prop in target) return target[prop];
          if (prop === "createRadialGradient") return () => ({ addColorStop() {} });
          if (prop === "measureText") return () => ({ width: 10 });
          return () => {
            calls[String(prop)] = (calls[String(prop)] ?? 0) + 1;
          };
        },
        set(target, prop, value) {
          target[prop] = value;
          return true;
        },
      });
      const canvas = {
        getContext: () => ctx,
        width: 0,
        height: 0,
        clientWidth: 640,
        clientHeight: 480,
        isConnected: true,
      } as unknown as HTMLCanvasElement;
      return { canvas, calls };
    }

    it("skips redrawing while no hand is visible and redraws when one appears", async () => {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      const video = fakeVideo();
      const { canvas, calls } = recordingCanvas();
      await engine.startCamera(video, canvas);
      const cleared = calls.clearRect ?? 0;
      const setTime = (t: number) => ((video as unknown as { currentTime: number }).currentTime = t);
      setTime(0.1);
      raf.step(100);
      setTime(0.2);
      raf.step(133);
      setTime(0.3);
      raf.step(166);
      expect((calls.clearRect ?? 0) - cleared).toBe(1);

      landmarkerMock.detect.mockReturnValue([detection(0.4)]);
      setTime(0.4);
      raf.step(200);
      expect((calls.clearRect ?? 0) - cleared).toBe(2);
      expect(calls.arc).toBeGreaterThan(0);

      landmarkerMock.detect.mockReturnValue([]);
      setTime(0.5);
      raf.step(233); // the hand left: clear once more
      setTime(0.6);
      raf.step(266);
      expect((calls.clearRect ?? 0) - cleared).toBe(3);
    });

    it("does not draw on a hidden canvas", async () => {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      const video = fakeVideo();
      const { canvas, calls } = recordingCanvas();
      (canvas as unknown as { isConnected: boolean }).isConnected = false;
      await engine.startCamera(video, canvas);
      const before = calls.clearRect ?? 0;
      landmarkerMock.detect.mockReturnValue([detection(0.4)]);
      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      expect(calls.clearRect ?? 0).toBe(before);
      expect(frames).toHaveLength(1);
    });
  });

  describe("detectInWorker", () => {
    type Listener = (event: Event) => void;
    function fakeWorkerFactory(mode: { failFrames?: boolean; failInit?: boolean } = {}) {
      const workers: { posted: { type: string }[]; terminated: boolean }[] = [];
      const factory = () => {
        const listeners: Record<string, Listener[]> = {};
        const record = { posted: [] as { type: string }[], terminated: false };
        workers.push(record);
        const emit = (data: unknown) =>
          queueMicrotask(() => {
            for (const l of listeners.message ?? []) l({ data } as MessageEvent);
          });
        return {
          addEventListener(type: string, l: Listener) {
            (listeners[type] ??= []).push(l);
          },
          terminate() {
            record.terminated = true;
          },
          postMessage(msg: { type: string; id?: number; withPose?: boolean }) {
            record.posted.push(msg);
            if (msg.type === "init") {
              emit(mode.failInit ? { type: "init_error", message: "no wasm" } : { type: "ready", handsDelegate: "GPU" });
            } else if (msg.type === "frame") {
              if (mode.failFrames) emit({ type: "frame_error", id: msg.id, message: "graph failed" });
              else
                emit({
                  type: "result",
                  id: msg.id,
                  hands: [detection(0.4)],
                  pose: msg.withPose ? { landmarks: [{ x: 0.5, y: 0.5, z: 0 }], visibility: [1] } : undefined,
                  poseDelegate: "CPU",
                  handsMs: 12,
                  ...(msg.withPose ? { poseMs: 20 } : {}),
                });
            }
          },
        };
      };
      return { factory, workers };
    }

    let workerEngine: TrackingEngine | null = null;
    afterEach(() => {
      workerEngine?.dispose();
      workerEngine = null;
    });

    function setup(mode: Parameters<typeof fakeWorkerFactory>[0] = {}) {
      vi.stubGlobal("createImageBitmap", vi.fn(() => Promise.resolve({ close: vi.fn() })));
      const fake = fakeWorkerFactory(mode);
      workerEngine = new TrackingEngine({
        settings: { detectInWorker: true, withPose: true },
        createDetectorWorker: fake.factory as never,
      });
      const got: { features: FrameFeatures; meta: FrameMeta }[] = [];
      workerEngine.onFrame((features, meta) => got.push({ features, meta }));
      return { fake, got, engine: workerEngine };
    }

    it("detects in the worker and delivers the same frame shape, raw pose included", async () => {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      const { fake, got, engine: e } = setup();
      const video = fakeVideo();
      await e.startCamera(video, fakeCanvas());
      expect(e.getState().status).toBe("running");
      expect(landmarkerMock.load).not.toHaveBeenCalled();

      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      (video as unknown as { currentTime: number }).currentTime = 0.2;
      raf.step(133); // worker still busy: dropped
      await flush(10);
      expect(got).toHaveLength(1);
      expect(got[0].features.handCount).toBe(1);
      expect(got[0].features.frame.raw?.hands[0].landmarks).toEqual(detection(0.4).landmarks);
      expect(got[0].features.frame.raw?.pose?.visibility).toEqual([1]);
      expect(got[0].meta.extras?.timings).toMatchObject({ hands: 12, pose: 20 });
      expect(fake.workers[0].posted.filter((m) => m.type === "frame")).toHaveLength(1);
      expect(e.getPerfStats()).toMatchObject({
        detector: "worker",
        delegates: { hands: "GPU", pose: "CPU" },
        droppedFrames: 1,
        workerFallback: null,
      });
    });

    it("falls back to main-thread detection when the worker cannot start", async () => {
      installMediaDevices(() => Promise.resolve(fakeStream()));
      const { got, engine: e } = setup({ failInit: true });
      landmarkerMock.detect.mockReturnValue([detection(0.4)]);
      const video = fakeVideo();
      await e.startCamera(video, fakeCanvas());
      expect(e.getState().status).toBe("running");
      expect(landmarkerMock.load).toHaveBeenCalledTimes(1);
      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      expect(got).toHaveLength(1);
      expect(e.getPerfStats().detector).toBe("main");
      expect(e.getPerfStats().workerFallback).toMatch(/no wasm/);
    });

    it("keeps the camera running and switches to the main thread when the worker fails mid-session", async () => {
      const stream = fakeStream();
      installMediaDevices(() => Promise.resolve(stream));
      const { fake, got, engine: e } = setup({ failFrames: true });
      landmarkerMock.detect.mockReturnValue([detection(0.4)]);
      const video = fakeVideo();
      await e.startCamera(video, fakeCanvas());
      (video as unknown as { currentTime: number }).currentTime = 0.1;
      raf.step(100);
      await flush(10);
      expect(fake.workers[0].terminated).toBe(true);
      expect(e.getState().status).toBe("running");
      expect(stream.tracks[0].readyState).toBe("live");
      (video as unknown as { currentTime: number }).currentTime = 0.2;
      raf.step(133);
      expect(got).toHaveLength(1);
      expect(e.getPerfStats()).toMatchObject({ detector: "main" });
      expect(e.getPerfStats().workerFallback).toMatch(/graph failed/);
    });
  });
});
