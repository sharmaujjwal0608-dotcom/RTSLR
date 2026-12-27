/**
 * TrackingEngine: the framework-free core behind `useHandTracking`.
 *
 * Owns the camera controller, the frame loop, identity association,
 * smoothing, feature extraction and the overlay. React state only receives
 * coarse status changes; per-frame data goes to `onFrame` listeners directly.
 *
 * Nothing but landmark numbers leaves this class.
 */
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import type { FrameAugmenter, FrameExtras, StageTimings } from "@/features/pipeline/contracts";
import type { FrameFeatures, HandFrame, TrackedHand } from "@/types/recognition";
import { HandAssociator } from "./association";
import { AugmenterRunner, type AugmenterInfo } from "./augmenters";
import { CameraController, type CameraState } from "./camera";
import { createMotionHistory, extractFrameFeatures, resetMotionHistory } from "./features";
import {
  applyHandThresholds,
  detectHands,
  getLandmarkerLoadState,
  loadHandLandmarker,
  reportLandmarkerFailure,
  type LandmarkerDelegate,
} from "./landmarker";
import { detectPose, getPoseDelegate, getPoseLandmarker, type PoseDetection } from "./pose";
import {
  clearOverlay,
  isCanvasHidden,
  overlayKey,
  overlayUnchanged,
  renderOverlay,
  syncCanvasSize,
  type OverlayKey,
} from "./overlay";
import { now as perfNow, PerfRecorder, type StageStats } from "./perf";
import { createSimulatorSource, type SimulatorOptions, type SimulatorSource } from "./simulator";
import { DEFAULT_SMOOTHING, LandmarkSmoother } from "./smoothing";
import type {
  FacingMode,
  FrameListener,
  FrameSource,
  OverlayLabelProvider,
  TrackingError,
  TrackingSettings,
  TrackingState,
} from "./types";
import type { RawHandDetection } from "./types";
import {
  captureFrame,
  getSharedWorkerDetector,
  workerDetectionSupported,
  WorkerDetector,
  type WorkerFactory,
} from "./workerDetector";

export const DEFAULT_TRACKING_SETTINGS: TrackingSettings = {
  mirror: true,
  showSkeleton: true,
  showBoundingBox: false,
  showLabels: true,
  smoothing: DEFAULT_SMOOTHING,
  withPose: false,
  detectInWorker: false,
};

export type TrackingSettingsPatch = Partial<Omit<TrackingSettings, "smoothing">> & {
  smoothing?: Partial<TrackingSettings["smoothing"]>;
};

export type TrackingEngineOptions = {
  settings?: TrackingSettingsPatch;
  facingMode?: FacingMode;
  /** Worker factory for `detectInWorker` (tests). Without it the page-wide shared worker is used. */
  createDetectorWorker?: WorkerFactory;
};

export type PerfStats = {
  /** Delivered frames per second over the last ~120 frames. */
  fps: number;
  /** Frames delivered since the session started. */
  frames: number;
  /** p50/p95/mean in ms per stage over the last ~120 frames (stages without samples are omitted). */
  stages: Record<string, StageStats>;
  /** Where MediaPipe runs (null while nothing is loaded). */
  detector: "main" | "worker" | null;
  /** Delegate each landmarker actually runs on (null while not loaded). */
  delegates: { hands: LandmarkerDelegate | null; pose: LandmarkerDelegate | null };
  /** Why worker detection was abandoned for main-thread detection, if it was. */
  workerFallback: string | null;
  /** Camera frames skipped because the worker was still busy with the previous one. */
  droppedFrames: number;
  augmenters: Record<string, AugmenterInfo>;
};

type LoopHandle = { kind: "raf" | "rvfc"; id: number };

const FPS_INTERVAL_MS = 500;

function mergeSettings(base: TrackingSettings, patch: TrackingSettingsPatch = {}): TrackingSettings {
  return { ...base, ...patch, smoothing: { ...base.smoothing, ...patch.smoothing } };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export class TrackingEngine {
  private state: TrackingState;
  private settings: TrackingSettings;
  private readonly stateListeners = new Set<() => void>();
  private readonly settingsListeners = new Set<() => void>();
  private readonly frameListeners = new Set<FrameListener>();

  private readonly camera: CameraController;
  private readonly associator = new HandAssociator();
  private readonly smoother: LandmarkSmoother;
  private readonly history = createMotionHistory();
  private readonly perf = new PerfRecorder(120);
  private readonly augmenters = new AugmenterRunner();
  private readonly createDetectorWorker: WorkerFactory | undefined;
  /** Detector worker of the running session (worker mode), or null for main-thread detection. */
  private worker: WorkerDetector | null = null;
  private workerFallback: string | null = null;
  private droppedFrames = 0;
  private inFlight = false;
  private lastOverlay: OverlayKey | null = null;

  /** Bumped whenever the running session ends or changes; stale async work
   *  and stale loop callbacks compare against it and give up. */
  private run = 0;
  private loop: LoopHandle | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private landmarker: HandLandmarker | null = null;
  private simulator: SimulatorSource | null = null;
  private getLabel: OverlayLabelProvider | null = null;
  private simulatorBadge: string | undefined;

  private lastVideoTime = -1;
  private lastDetectTs = 0;
  private fpsFrames = 0;
  private fpsSince = 0;

  constructor(options: TrackingEngineOptions = {}) {
    this.settings = mergeSettings(DEFAULT_TRACKING_SETTINGS, options.settings);
    this.smoother = new LandmarkSmoother(this.settings.smoothing);
    this.state = {
      status: "idle",
      source: null,
      error: null,
      fps: 0,
      handCount: 0,
      facingMode: options.facingMode ?? "user",
      canFlip: false,
      cameraLive: false,
    };
    this.camera = new CameraController({ onStateChange: (cs) => this.onCameraState(cs) });
    this.createDetectorWorker = options.createDetectorWorker;
  }

  /* ------------------------- subscriptions ------------------------- */

  readonly getState = (): TrackingState => this.state;
  readonly getSettings = (): TrackingSettings => this.settings;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  };

  readonly subscribeSettings = (listener: () => void): (() => void) => {
    this.settingsListeners.add(listener);
    return () => {
      this.settingsListeners.delete(listener);
    };
  };

  /** Per-frame subscription. Called once for every processed frame, outside
   *  React. Returns an unsubscribe function. */
  readonly onFrame = (listener: FrameListener): (() => void) => {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  };

  readonly setOverlayLabelProvider = (provider: OverlayLabelProvider | null): void => {
    this.getLabel = provider;
  };

  readonly setSimulatorBadge = (text: string | undefined): void => {
    this.simulatorBadge = text;
  };

  /**
   * Optional detectors run on camera frames after hands/pose (frame quality, face, ...). Each is initialised
   * lazily, runs at most every `everyMs` (its last result is reused in between) and is attached to the
   * frame's `extras[name]`. A failing augmenter is disabled; it never stops the camera. Augmenters no longer
   * in the list are disposed.
   */
  readonly setAugmenters = (list: readonly FrameAugmenter[]): void => {
    this.augmenters.set(list);
  };

  /** Rolling per-stage timings, fps and the delegates in use. Cheap enough to poll a few times a second. */
  readonly getPerfStats = (): PerfStats => {
    const worker = this.worker;
    const loadState = getLandmarkerLoadState();
    return {
      fps: this.perf.fps(),
      frames: this.perf.frames,
      stages: this.perf.stats(),
      detector: worker ? "worker" : this.landmarker ? "main" : null,
      delegates: worker
        ? { hands: worker.handsDelegate, pose: worker.poseDelegate }
        : { hands: loadState.status === "ready" ? loadState.delegate : null, pose: getPoseDelegate() },
      workerFallback: this.workerFallback,
      droppedFrames: this.droppedFrames,
      augmenters: this.augmenters.info(),
    };
  };

  readonly updateSettings = (patch: TrackingSettingsPatch): void => {
    this.settings = mergeSettings(this.settings, patch);
    this.lastOverlay = null;
    this.smoother.configure(this.settings.smoothing);
    this.applyVideoStyle();
    this.syncHandThresholds();
    for (const listener of this.settingsListeners) listener();
  };

  /** Contact tracking (lower thresholds) goes with withPose; MediaPipe defaults otherwise. */
  private syncHandThresholds(): void {
    if (this.landmarker) applyHandThresholds(this.landmarker, this.settings.withPose);
  }

  /* ---------------------------- actions ---------------------------- */

  /**
   * Starts the camera and loads the hand model in parallel. Call from a user
   * gesture. A call while the camera is already starting or running is ignored.
   */
  readonly startCamera = async (
    video: HTMLVideoElement | null,
    canvas: HTMLCanvasElement | null,
  ): Promise<void> => {
    if (!video || !canvas) {
      this.failWith({ code: "not_mounted", message: "The video and canvas elements are not mounted." });
      return;
    }
    const { status, source } = this.state;
    if (
      source === "camera" &&
      (status === "requesting_permission" || status === "loading_model" || status === "running")
    ) {
      return;
    }

    this.endSession();
    const run = this.run;
    this.video = video;
    this.attachCanvas(canvas);
    video.style.objectFit = "cover";

    // Worker mode loads the models inside the worker; main-thread detection is the fallback.
    const wantWorker =
      this.settings.detectInWorker === true && (!!this.createDetectorWorker || workerDetectionSupported());
    if (this.settings.detectInWorker && !wantWorker) {
      this.workerFallback = "this browser cannot run detection in a worker";
    }
    const workerReady = wantWorker ? this.startWorker() : null;
    let model: Promise<HandLandmarker> | null = null;
    if (!workerReady) {
      model = loadHandLandmarker();
      model.catch(() => undefined); // handled below; avoids an unhandled rejection
      // Starts loading the body model too, so a model that needs the shoulders is not blind for the first seconds.
      if (this.settings.withPose) getPoseLandmarker();
    }

    const started = await this.camera.start({ video, facingMode: this.state.facingMode });
    if (run !== this.run || !started.ok) return;

    this.set({ status: "loading_model", source: "camera", cameraLive: this.camera.isLive() });
    if (workerReady) {
      const worker = await workerReady;
      if (run !== this.run) return;
      if (worker) {
        if (this.camera.getState().status !== "active") return;
        this.worker = worker;
        this.beginRunning("camera", run);
        return;
      }
      model = loadHandLandmarker();
    }
    let landmarker: HandLandmarker;
    try {
      landmarker = await (model ?? loadHandLandmarker());
    } catch (err) {
      if (run !== this.run) return;
      this.failWith({
        code: "model_load_failed",
        message: err instanceof Error ? err.message : "The hand model could not be loaded.",
      });
      return;
    }
    if (run !== this.run || this.camera.getState().status !== "active") return;

    this.landmarker = landmarker;
    this.syncHandThresholds();
    this.beginRunning("camera", run);
  };

  readonly startSimulator = (
    canvas: HTMLCanvasElement | null,
    options: Partial<SimulatorOptions> = {},
  ): void => {
    if (!canvas) {
      this.failWith({ code: "not_mounted", message: "The canvas element is not mounted." });
      return;
    }
    this.endSession();
    this.camera.stop();
    this.attachCanvas(canvas);
    this.simulator = createSimulatorSource(options);
    this.beginRunning("simulator", this.run);
  };

  readonly setSimulatorOptions = (patch: Partial<SimulatorOptions>): void => {
    this.simulator?.setOptions(patch);
  };

  readonly getSimulatorOptions = (): SimulatorOptions | null => this.simulator?.getOptions() ?? null;

  readonly stop = (): void => {
    this.endSession();
    this.camera.stop();
    this.set({
      status: "idle",
      source: null,
      error: null,
      fps: 0,
      handCount: 0,
      canFlip: false,
      cameraLive: false,
    });
  };

  /** Switches front/rear camera. Call from a user gesture. */
  readonly flip = async (): Promise<void> => {
    if (this.state.source !== "camera" || this.state.status !== "running" || !this.state.canFlip) return;
    this.cancelLoop();
    this.resetPipeline();
    const run = ++this.run;
    const flipped = await this.camera.flip();
    if (run !== this.run || !flipped.ok) return;
    this.beginRunning("camera", run);
  };

  /** Restarts the camera after a tab-hide pause. Call from a user gesture. */
  readonly resume = (): Promise<void> => {
    if (this.state.status !== "paused_hidden") return Promise.resolve();
    return this.startCamera(this.video, this.canvas);
  };

  /** Stops everything and disposes the augmenters. The engine can be started again afterwards. */
  readonly dispose = (): void => {
    this.stop();
    this.augmenters.dispose();
  };

  /* --------------------------- internals --------------------------- */

  private onCameraState(cs: CameraState): void {
    switch (cs.status) {
      case "requesting_permission":
        this.set({
          status: "requesting_permission",
          source: "camera",
          error: null,
          facingMode: cs.facingMode,
          canFlip: false,
          cameraLive: false,
          handCount: 0,
          fps: 0,
        });
        break;
      case "active":
        this.set({ facingMode: cs.facingMode, canFlip: cs.canFlip, cameraLive: this.camera.isLive() });
        this.applyVideoStyle();
        break;
      case "paused_hidden":
        this.endSession();
        this.set({
          status: "paused_hidden",
          source: null,
          error: null,
          fps: 0,
          handCount: 0,
          canFlip: false,
          cameraLive: false,
        });
        break;
      case "error":
        this.endSession();
        this.set({
          status: "error",
          source: null,
          error: cs.error,
          fps: 0,
          handCount: 0,
          canFlip: false,
          cameraLive: false,
        });
        break;
      case "idle":
        break;
    }
  }

  private failWith(error: TrackingError): void {
    this.endSession();
    this.camera.stop();
    this.set({
      status: "error",
      source: null,
      error,
      fps: 0,
      handCount: 0,
      canFlip: false,
      cameraLive: false,
    });
  }

  /** Cancels the loop and invalidates pending async work. Does not touch the
   *  camera stream: callers stop it themselves when they need to. */
  private endSession(): void {
    this.run++;
    this.cancelLoop();
    this.resetPipeline();
    this.simulator = null;
    this.landmarker = null;
    this.releaseWorker();
    if (this.canvas) clearOverlay(this.canvas);
    this.lastOverlay = null;
  }

  private resetPipeline(): void {
    this.associator.reset();
    this.smoother.resetAll();
    resetMotionHistory(this.history);
    this.augmenters.resetResults();
    this.perf.reset();
    this.lastVideoTime = -1;
    this.fpsFrames = 0;
    this.fpsSince = 0;
    this.droppedFrames = 0;
    this.inFlight = false;
  }

  /** Starts (or reuses) the detector worker; resolves null when it cannot be used. */
  private async startWorker(): Promise<WorkerDetector | null> {
    try {
      const worker = this.createDetectorWorker
        ? new WorkerDetector(this.createDetectorWorker)
        : getSharedWorkerDetector();
      await worker.init();
      this.workerFallback = null;
      return worker;
    } catch (err) {
      this.workerFallback = err instanceof Error ? err.message : "the detector worker failed";
      return null;
    }
  }

  /** Forgets the session's worker. A test-injected worker is terminated; the shared one stays loaded. */
  private releaseWorker(): void {
    const worker = this.worker;
    this.worker = null;
    if (worker && this.createDetectorWorker) worker.dispose();
  }

  private attachCanvas(canvas: HTMLCanvasElement): void {
    this.lastOverlay = null;
    if (this.canvas !== canvas) {
      this.canvas = canvas;
      this.ctx = null;
    }
    if (!this.ctx) {
      try {
        this.ctx = canvas.getContext("2d");
      } catch {
        this.ctx = null;
      }
    }
  }

  private mirrorActive(): boolean {
    return this.state.source === "camera" && this.settings.mirror && this.state.facingMode === "user";
  }

  /** Mirrors the video element with CSS so the picture matches the overlay. */
  private applyVideoStyle(): void {
    if (!this.video) return;
    this.video.style.transform = this.mirrorActive() ? "scaleX(-1)" : "";
  }

  private beginRunning(source: FrameSource, run: number): void {
    this.set({
      status: "running",
      source,
      error: null,
      fps: 0,
      handCount: 0,
      cameraLive: source === "camera" && this.camera.isLive(),
      canFlip: source === "camera" && this.camera.getState().canFlip,
    });
    this.applyVideoStyle();
    this.schedule(run);
  }

  private schedule(run: number): void {
    const video = this.video;
    if (
      this.state.source === "camera" &&
      video &&
      typeof video.requestVideoFrameCallback === "function"
    ) {
      this.loop = {
        kind: "rvfc",
        id: video.requestVideoFrameCallback((now) => this.tick(run, now, true)),
      };
    } else {
      this.loop = { kind: "raf", id: requestAnimationFrame((now) => this.tick(run, now, false)) };
    }
  }

  private cancelLoop(): void {
    const loop = this.loop;
    this.loop = null;
    if (!loop) return;
    if (loop.kind === "rvfc") this.video?.cancelVideoFrameCallback?.(loop.id);
    else cancelAnimationFrame(loop.id);
  }

  private tick(run: number, now: number, isVideoFrame: boolean): void {
    if (run !== this.run) return;
    this.loop = null;
    if (this.state.source === "simulator") this.simulatorFrame(now);
    else this.cameraFrame(now, isVideoFrame);
    if (run === this.run) this.schedule(run);
  }

  private simulatorFrame(now: number): void {
    const simulator = this.simulator;
    if (!simulator) return;
    // With reduced motion the pose is frozen; timestamps still advance.
    const t0 = perfNow();
    const frame = simulator.nextFrame(now, prefersReducedMotion() ? 0 : now);
    this.deliver(frame, "simulator", now, { timings: {} }, t0);
  }

  private cameraFrame(now: number, isVideoFrame: boolean): void {
    const video = this.video;
    const worker = this.worker;
    const landmarker = this.landmarker;
    if (!video || (!landmarker && !worker) || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    if (!isVideoFrame) {
      if (video.currentTime === this.lastVideoTime) return;
      this.lastVideoTime = video.currentTime;
    }
    if (worker) {
      this.workerFrame(worker, video, now);
      return;
    }
    if (!landmarker) return;
    const t0 = perfNow();

    // detectForVideo needs strictly increasing timestamps.
    const timestamp = Math.max(now, this.lastDetectTs + 0.01);
    this.lastDetectTs = timestamp;

    let detections;
    try {
      detections = detectHands(landmarker, video, timestamp);
    } catch (err) {
      // Any error after the stream exists stops the camera (CAM-06).
      reportLandmarkerFailure();
      this.failWith({
        code: "tracking_failed",
        message: err instanceof Error ? err.message : "Hand tracking failed.",
        cause: err instanceof Error ? err.name : undefined,
      });
      return;
    }
    const t1 = perfNow();
    const timings: StageTimings = { hands: t1 - t0 };
    this.perf.record("hands", t1 - t0);

    let pose: PoseDetection | null | undefined;
    if (this.settings.withPose) {
      // A pose failure or a pose model still loading gives `pose: null`, never an error.
      const poseLandmarker = getPoseLandmarker();
      if (poseLandmarker) {
        pose = detectPose(poseLandmarker, video, timestamp);
        const poseMs = perfNow() - t1;
        timings.pose = poseMs;
        this.perf.record("pose", poseMs);
      } else {
        pose = null;
      }
    }
    this.finishCameraFrame(video, detections, pose, timestamp, now, timings, t0);
  }

  /** Worker mode: hands the frame to the worker unless it is still busy (then this frame is dropped). */
  private workerFrame(worker: WorkerDetector, video: HTMLVideoElement, now: number): void {
    if (this.inFlight || worker.busy) {
      this.droppedFrames++;
      return;
    }
    const run = this.run;
    const timestamp = Math.max(now, this.lastDetectTs + 0.01);
    this.lastDetectTs = timestamp;
    const withPose = this.settings.withPose;
    this.inFlight = true;
    const t0 = perfNow();
    let captureMs = 0;
    captureFrame(video, timestamp)
      .then((frame) => {
        captureMs = perfNow() - t0;
        if (run !== this.run) {
          frame.close();
          return null;
        }
        // Contact thresholds go with withPose, as on the main thread.
        return worker.detect(frame, timestamp, withPose, withPose);
      })
      .then(
        (result) => {
          if (run !== this.run || !result) return;
          this.inFlight = false;
          const t1 = perfNow();
          const timings: StageTimings = { capture: captureMs, hands: result.handsMs };
          this.perf.record("capture", captureMs);
          this.perf.record("latency", t1 - t0);
          this.perf.record("hands", result.handsMs);
          if (result.poseMs !== undefined) {
            timings.pose = result.poseMs;
            this.perf.record("pose", result.poseMs);
          }
          const current = this.video;
          if (!current || !current.videoWidth || !current.videoHeight) return;
          const pose = withPose ? (result.pose ?? null) : undefined;
          this.finishCameraFrame(current, result.hands, pose, timestamp, perfNow(), timings, t1);
        },
        (err: unknown) => {
          if (run !== this.run) return;
          this.inFlight = false;
          this.fallBackToMainThread(run, err);
        },
      );
  }

  /** The worker failed mid-session: keep the camera running and detect on the main thread instead. */
  private fallBackToMainThread(run: number, err: unknown): void {
    this.workerFallback = err instanceof Error ? err.message : "the detector worker failed";
    this.releaseWorker();
    loadHandLandmarker().then(
      (landmarker) => {
        if (run !== this.run) return;
        this.landmarker = landmarker;
        this.syncHandThresholds();
      },
      (loadErr: unknown) => {
        if (run !== this.run) return;
        this.failWith({
          code: "model_load_failed",
          message: loadErr instanceof Error ? loadErr.message : "The hand model could not be loaded.",
        });
      },
    );
  }

  /** Association, smoothing, raw landmarks and augmenters; shared by main-thread and worker detection. */
  private finishCameraFrame(
    video: HTMLVideoElement,
    detections: RawHandDetection[],
    pose: PoseDetection | null | undefined,
    timestamp: number,
    now: number,
    timings: StageTimings,
    t0: number,
  ): void {
    const tTrack = perfNow();
    const result = this.associator.update(detections, video.videoWidth / video.videoHeight);
    for (const slot of result.resetSlots) {
      this.smoother.reset(slot);
      resetMotionHistory(this.history, slot);
    }
    for (const slot of result.releasedSlots) {
      this.smoother.reset(slot);
      resetMotionHistory(this.history, slot);
    }
    const hands: TrackedHand[] = result.hands.map((h) => ({
      slot: h.slot,
      handedness: h.detection.handedness,
      handednessScore: h.detection.handednessScore,
      landmarks: this.smoother.smooth(h.slot, h.detection.landmarks, timestamp),
      ageFrames: h.ageFrames,
    }));

    const frame: HandFrame = { timestamp, imageWidth: video.videoWidth, imageHeight: video.videoHeight, hands };
    if (this.settings.withPose && pose !== undefined) {
      // Raw, unsmoothed detections plus body pose for sequence models.
      frame.raw = {
        hands: detections.map((d) => ({ landmarks: d.landmarks, worldLandmarks: d.worldLandmarks ?? null, handedness: d.handedness })),
        pose,
      };
    }
    this.perf.record("track", perfNow() - tTrack);

    const extras: FrameExtras = { timings };
    if (this.augmenters.size > 0) {
      const spent = this.augmenters.run(video, timestamp, now, extras, timings, (name, ms) =>
        this.perf.record(`augmenter:${name}`, ms),
      );
      this.perf.record("augmenters", spent);
    }
    this.deliver(frame, "camera", now, extras, t0);
  }

  private deliver(frame: HandFrame, source: FrameSource, now: number, extras: FrameExtras, t0: number): void {
    const timings: StageTimings = extras.timings ?? (extras.timings = {});
    const tFeatures = perfNow();
    const features: FrameFeatures = extractFrameFeatures(frame, this.history);
    const tListeners = perfNow();
    timings.features = tListeners - tFeatures;
    this.perf.record("features", timings.features);
    const run = this.run;
    const meta = { source, extras };
    for (const listener of this.frameListeners) {
      try {
        listener(features, meta);
      } catch (err) {
        // A faulty listener must not stop the camera loop; report it without
        // logging any landmark data.
        queueMicrotask(() => {
          throw err;
        });
      }
    }
    const tOverlay = perfNow();
    timings.listeners = tOverlay - tListeners;
    this.perf.record("listeners", timings.listeners);
    if (run !== this.run) return; // a listener stopped tracking

    this.drawOverlay(frame, source);
    const tEnd = perfNow();
    this.perf.record("overlay", tEnd - tOverlay);
    timings.total = tEnd - t0;
    this.perf.record("total", timings.total);
    this.perf.frame(now);

    this.fpsFrames++;
    if (this.fpsSince === 0) {
      this.fpsSince = now;
      this.fpsFrames = 0;
    }
    const patch: Partial<TrackingState> = {};
    const elapsed = now - this.fpsSince;
    if (elapsed >= FPS_INTERVAL_MS) {
      patch.fps = Math.round((this.fpsFrames * 1000) / elapsed);
      this.fpsFrames = 0;
      this.fpsSince = now;
    }
    if (features.handCount !== this.state.handCount) patch.handCount = features.handCount;
    if (source === "camera") {
      const live = this.camera.isLive();
      if (live !== this.state.cameraLive) patch.cameraLive = live;
      const canFlip = this.camera.getState().canFlip;
      if (canFlip !== this.state.canFlip) patch.canFlip = canFlip;
    }
    this.set(patch);
  }

  /** Draws the overlay unless the canvas is hidden or the picture would not change (no hands, same size). */
  private drawOverlay(frame: HandFrame, source: FrameSource): void {
    const canvas = this.canvas;
    const ctx = this.ctx;
    if (!canvas || !ctx) return;
    if (isCanvasHidden(canvas)) {
      this.lastOverlay = null;
      return;
    }
    const size = syncCanvasSize(canvas);
    const key = overlayKey(size, { frame, source, simulatorBadge: this.simulatorBadge });
    if (overlayUnchanged(this.lastOverlay, key)) return;
    renderOverlay(ctx, size, {
      frame,
      source,
      mirror: this.mirrorActive(),
      settings: this.settings,
      getLabel: this.getLabel,
      simulatorBadge: this.simulatorBadge,
    });
    this.lastOverlay = key;
  }

  private set(patch: Partial<TrackingState>): void {
    let changed = false;
    for (const key of Object.keys(patch) as (keyof TrackingState)[]) {
      if (patch[key] !== this.state[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.stateListeners) listener();
  }
}
