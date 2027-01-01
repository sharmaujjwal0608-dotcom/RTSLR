import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import type { UnifiedLive, UseRecognitionOptions } from "@/features/recognition";
import type { TrackingErrorCode, TrackingState } from "@/features/tracking";
import type { CommitEvent } from "@/types/recognition";

/**
 * Safety net for the Studio wiring (package P-06, task T06-01).
 *
 * The camera, the tracker and the recogniser are replaced. This file pins what
 * the Studio screen hands to them and what it does with a recognised sign, so
 * the screen can be rebuilt without changing how recognition behaves. It looks
 * at behaviour and roles only: no class names, no layout, no sentences.
 *
 * The transcript, the vocabulary, the settings panel and both live readouts
 * are the real ones.
 */

const h = vi.hoisted(() => ({
  /** Query string of the page, without "?". */
  search: "",
  trackingState: null as unknown,
  videoRef: { current: null as HTMLVideoElement | null },
  canvasRef: { current: null as HTMLCanvasElement | null },
  tracking: {
    updateSettings: vi.fn(),
    onFrame: vi.fn(() => () => {}),
    startCamera: vi.fn(async () => {}),
    startSimulator: vi.fn(),
    setSimulatorOptions: vi.fn(),
    stop: vi.fn(),
    flip: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    setOverlayLabelProvider: vi.fn(),
    setAugmenters: vi.fn(),
    getPerfStats: vi.fn(() => ({
      fps: 30,
      frames: 0,
      stages: {},
      detector: null,
      delegates: { hands: null, pose: null },
      workerFallback: null,
      droppedFrames: 0,
      augmenters: {},
    })),
  },
  /** What the Studio passed to useRecognition on its latest render. */
  recognition: null as unknown,
  /** Label the replaced recogniser reports as the current stable sign. */
  activeLabel: null as string | null,
  latest: null as unknown,
  resetRecognition: vi.fn(),
  reloadModel: vi.fn(),
  /** What the Studio passed to useHandTracking on its latest render. */
  trackingOptions: null as unknown,
  setWordDelay: vi.fn(),
  setWordScore: vi.fn(),
  /** Answers the "is a validated model published?" check when a test wants it to. */
  answerDefaultModel: null as ((modelId: string) => void) | null,
  /** Whether the list of models says a validated model is published. None is today; most tests pretend one is, so that its slot can be picked. */
  validatedPublished: true,
  /** How the replaced recogniser says loading the model went. */
  modelStatus: "ready" as "ready" | "loading" | "error",
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(h.search),
}));

vi.mock("@/features/tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/tracking")>()),
  useHandTracking: (options: unknown) => ({
    ...((h.trackingOptions = options), {}),
    state: h.trackingState,
    settings: {},
    videoRef: h.videoRef,
    canvasRef: h.canvasRef,
    ...h.tracking,
  }),
}));

vi.mock("@/features/recognition", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/recognition")>();
  const noop = () => {};
  return {
    ...actual,
    setUnifiedWordDelay: (seconds: number) => {
      h.setWordDelay(seconds);
      actual.setUnifiedWordDelay(seconds);
    },
    setUnifiedWordScore: (score: number | null) => {
      h.setWordScore(score);
      actual.setUnifiedWordScore(score);
    },
    listModels: (probe?: Parameters<typeof actual.listModels>[0]) =>
      actual.listModels(h.validatedPublished ? ({ available: true } as Parameters<typeof actual.listModels>[0]) : probe),
    resolveDefaultModel: () =>
      new Promise((resolve) => {
        h.answerDefaultModel = (modelId) => resolve({ modelId, probe: null, models: actual.listModels(null) });
      }),
    useRecognition: (options: UseRecognitionOptions) => {
      h.recognition = options;
      return {
        state: { ...actual.INITIAL_RECOGNITION_SNAPSHOT.state, label: h.activeLabel, latest: h.latest as never },
        modelStatus: h.modelStatus,
        modelMessage: h.modelStatus === "error" ? "The model files could not be loaded." : null,
        modelInfo: actual.listModels(null).find((entry) => entry.id === options.modelId)?.info ?? null,
        activeModelId: options.modelId,
        recording: actual.INITIAL_RECOGNITION_SNAPSHOT.recording,
        startRecording: noop,
        cancelRecording: noop,
        clearRecordingStatus: noop,
        reset: h.resetRecognition,
        reload: h.reloadModel,
      };
    },
  };
});

import { MODEL_IDS, UNIFIED_TRIAL_WORDS, UNIFIED_WORDS, unifiedLive } from "@/features/recognition";
import { vocabulary } from "@/features/language";
import { StudioClient } from "./StudioClient";
import { studioMessages } from "./messages";

/* ------------------------------------------------------------------ models */

/** The model ids the Studio knows. They are stored in saved sessions, so they are written out here. */
const MODEL = {
  stageA: "rtslr-isl-unified-stage-a",
  trial: "rtslr-isl-unified-trial-112",
  validatedSlot: "rtslr-isl-static",
  legacyAsl: "rtslr-legacy-asl-rules",
  ownSamples: "rtslr-isl-user-templates",
} as const;
/** What a person can pick. */
const CHOOSABLE = [MODEL.trial, MODEL.stageA, MODEL.legacyAsl, MODEL.ownSamples, MODEL.validatedSlot];
/** The model that opens first. */
const FIRST = MODEL.trial;

const NEEDS_BODY_TRACKING: readonly string[] = [MODEL.stageA, MODEL.trial];

/* Keys of this browser's saved Studio settings. People already have values under them. */
const SAVED = {
  settings: "rtslr.studio.settings",
  wordTime: "rtslr.studio.unifiedWordDelay",
  wordScore: "rtslr.studio.unifiedWordScore",
} as const;

/* ------------------------------------------------------------------ helpers */

const IDLE: TrackingState = {
  status: "idle",
  source: null,
  error: null,
  fps: 0,
  handCount: 0,
  facingMode: "user",
  canFlip: false,
  cameraLive: false,
};
const CAMERA_RUNNING: TrackingState = { ...IDLE, status: "running", source: "camera", fps: 30, handCount: 1, cameraLive: true };
const SIMULATOR_RUNNING: TrackingState = { ...IDLE, status: "running", source: "simulator", fps: 30, handCount: 1 };
const PAUSED_HIDDEN: TrackingState = { ...IDLE, status: "paused_hidden" };
const failed = (code: TrackingErrorCode): TrackingState => ({ ...IDLE, status: "error", error: { code, message: code } });

const studio = () => (
  <I18nProvider>
    <StudioClient />
  </I18nProvider>
);

function renderStudio(state: TrackingState = IDLE) {
  h.trackingState = state;
  const view = render(studio());
  return {
    ...view,
    /** Shows the same Studio again after the tracker reported a new state. */
    setTracking(next: TrackingState) {
      h.trackingState = next;
      view.rerender(studio());
    },
  };
}

const recognition = () => h.recognition as UseRecognitionOptions;
const lastTrackingSettings = () => h.tracking.updateSettings.mock.lastCall?.[0] as Record<string, unknown>;

/** The radio button of a model in the Model panel. For another form of picker, change this and `chooseModel`. */
function modelChoice(id: string): HTMLInputElement {
  const radio = document.querySelector<HTMLInputElement>(`input[type="radio"][value="${id}"]`);
  if (!radio) throw new Error(`The Studio offers no control for model ${id}`);
  return radio;
}

/** Picks a model the way a person does. */
function chooseModel(id: string) {
  const radio = modelChoice(id);
  if (radio.disabled) throw new Error(`Model ${id} cannot be chosen`);
  fireEvent.click(radio);
}

/** The one editable transcript box. */
function transcriptBox(): HTMLTextAreaElement {
  const boxes = document.querySelectorAll("textarea");
  expect(boxes).toHaveLength(1);
  return boxes[0];
}

/** A slider is found by its range, wherever the screen puts it (panels that are not open included). */
function sliderWithRange(min: number, max: number): HTMLInputElement {
  const found = screen
    .getAllByRole<HTMLInputElement>("slider", { hidden: true })
    .filter((slider) => Number(slider.min) === min && Number(slider.max) === max);
  expect(found).toHaveLength(1);
  return found[0];
}

function commit(event: CommitEvent) {
  act(() => recognition().onCommit?.(event));
}

const sign = (modelId: string, classId: string, label: string, timestamp = 0): CommitEvent => ({
  classId,
  label,
  modelId,
  signLanguage: "ISL",
  timestamp,
});
/** A letter as the unified model reports it. */
const letter = (modelId: string, name: string, timestamp = 0) => sign(modelId, `fs-${name}`, name, timestamp);
/** Class ids of four word signs: "uw-" and the key in the word list without its spaces. Saved sessions hold them. */
const WORD_KEYS = { hello: "uw-hello", school: "uw-school", i: "uw-i", "thank you": "uw-thankyou" } as const;
/** A word as the unified model reports it. */
function word(modelId: string, key: keyof typeof WORD_KEYS, timestamp = 0) {
  return sign(modelId, WORD_KEYS[key], UNIFIED_WORDS[key].en, timestamp);
}

/** The unified model's live record, with the start time of the sign whose word is being shown. */
function wordSignStartedAt(wordSegmentStart: number | null) {
  const live: UnifiedLive = {
    t: 0,
    hands: 1,
    body: "full",
    handHeight: null,
    raised: false,
    moving: false,
    speed: null,
    segment: null,
    letters: [],
    lastCheck: null,
    wordSegmentStart,
  };
  unifiedLive.current = live;
}

beforeEach(() => {
  h.search = "";
  h.trackingState = IDLE;
  h.recognition = null;
  h.activeLabel = null;
  h.latest = null;
  h.answerDefaultModel = null;
  h.validatedPublished = true;
  h.modelStatus = "ready";
  h.videoRef.current = null;
  h.canvasRef.current = null;
  h.resetRecognition.mockClear();
  h.reloadModel.mockClear();
  h.setWordDelay.mockClear();
  h.setWordScore.mockClear();
  for (const fn of Object.values(h.tracking)) fn.mockClear();
  unifiedLive.current = null;
  // Word meanings are registered in a store shared by the whole page: start each test without them.
  for (const classId of Object.values(WORD_KEYS)) vocabulary.remove(classId, "ISL");
  window.localStorage.clear();
});

afterEach(cleanup);

/* ------------------------------------------------------------------ tests */

describe("the model the Studio opens with", () => {
  /*
   * OWNER DECISION H-18 (2027-01-02): the 139-word trial opens first. FIRST is the one
   * value to change if the first model changes again. No other test in
   * this file depends on which model comes first: each one picks its model.
   */
  it("DEFAULT MODEL: opens on the 139-word trial (letters and words)", () => {
    renderStudio();
    expect(recognition().modelId).toBe(FIRST);
    expect(modelChoice(FIRST).checked).toBe(true);
  });

  it("offers the two letters-and-words models, the ASL letters and the person's own signs, and nothing else", () => {
    h.validatedPublished = false;
    renderStudio();
    expect(Object.values(MODEL_IDS).sort()).toEqual(Object.values(MODEL).sort());
    const offered = [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((radio) => radio.value).filter((value) => value.startsWith("rtslr-"));
    expect(offered).toEqual([MODEL.trial, MODEL.stageA, MODEL.legacyAsl, MODEL.ownSamples]);
    for (const id of offered) {
      chooseModel(id);
      expect(recognition().modelId).toBe(id);
      expect(modelChoice(id).checked).toBe(true);
    }
  });

  it("offers a validated model once one is published", () => {
    renderStudio();
    expect(modelChoice(MODEL.validatedSlot).disabled).toBe(false);
  });

  it("moves to a validated model when the check finds one and nothing else was picked", async () => {
    renderStudio();
    await act(async () => h.answerDefaultModel?.(MODEL.validatedSlot));
    expect(recognition().modelId).toBe(MODEL.validatedSlot);
  });

  it("keeps the model a person picked when the check for a validated model answers late", async () => {
    renderStudio();
    chooseModel(MODEL.ownSamples);
    await act(async () => h.answerDefaultModel?.(MODEL.validatedSlot));
    expect(recognition().modelId).toBe(MODEL.ownSamples);
  });
});

describe("commit settings handed to the recogniser", () => {
  const fromSettingsPanel = { minScore: 0.75, holdSeconds: 1.2, repeatWhileHeld: false };

  it.each([
    [MODEL.validatedSlot, fromSettingsPanel],
    [MODEL.ownSamples, fromSettingsPanel],
    [MODEL.stageA, { minScore: 0.15, holdSeconds: 0.5, repeatWhileHeld: false }],
    [MODEL.trial, { minScore: 0.15, holdSeconds: 0.5, repeatWhileHeld: false }],
  ])("%s, nothing saved", (id, expected) => {
    renderStudio();
    chooseModel(id);
    expect(recognition().modelId).toBe(id);
    expect(recognition().settings).toEqual(expected);
  });

  it.each([
    [MODEL.validatedSlot, { minScore: 0.6, holdSeconds: 2, repeatWhileHeld: true }],
    [MODEL.ownSamples, { minScore: 0.6, holdSeconds: 2, repeatWhileHeld: true }],
    // The unified model takes nothing from the Settings panel and never repeats a held sign.
    [MODEL.stageA, { minScore: 0.15, holdSeconds: 0.5, repeatWhileHeld: false }],
  ])("%s, with hold 2 s, score 0.6 and repeat saved in the Settings panel", (id, expected) => {
    window.localStorage.setItem(SAVED.settings, JSON.stringify({ holdSeconds: 2, minScore: 0.6, repeatWhileHeld: true }));
    renderStudio();
    chooseModel(id);
    expect(recognition().settings).toEqual(expected);
  });

  it("follows the Settings panel sliders for the models that use them", () => {
    renderStudio();
    chooseModel(MODEL.ownSamples);
    fireEvent.change(sliderWithRange(0.5, 2.5), { target: { value: "1.8" } });
    fireEvent.change(sliderWithRange(0.5, 0.95), { target: { value: "0.9" } });
    expect(recognition().settings).toEqual({ minScore: 0.9, holdSeconds: 1.8, repeatWhileHeld: false });
    expect(JSON.parse(window.localStorage.getItem(SAVED.settings) ?? "{}")).toMatchObject({ holdSeconds: 1.8, minScore: 0.9 });
  });

  describe.each([
    ["Stage A", MODEL.stageA],
    ["trial", MODEL.trial],
  ])("word score and word time, %s", (_name, id) => {
    it("starts at word score 0.15 and word time 0.9 s", () => {
      renderStudio();
      chooseModel(id);
      expect(h.setWordScore).toHaveBeenLastCalledWith(0.15);
      expect(h.setWordDelay).toHaveBeenLastCalledWith(0.9);
      expect(recognition().settings).toEqual({ minScore: 0.15, holdSeconds: 0.5, repeatWhileHeld: false });
    });

    it("a saved word score below 0.15 also lowers the commit score", () => {
      window.localStorage.setItem(SAVED.wordScore, "0.1");
      renderStudio();
      chooseModel(id);
      expect(h.setWordScore).toHaveBeenLastCalledWith(0.1);
      expect(recognition().settings).toEqual({ minScore: 0.1, holdSeconds: 0.5, repeatWhileHeld: false });
    });

    it("a saved word score above 0.15 goes to the model and leaves the commit score at 0.15", () => {
      window.localStorage.setItem(SAVED.wordScore, "0.3");
      renderStudio();
      chooseModel(id);
      expect(h.setWordScore).toHaveBeenLastCalledWith(0.3);
      expect(recognition().settings).toEqual({ minScore: 0.15, holdSeconds: 0.5, repeatWhileHeld: false });
    });

    it("uses a saved word time inside 0.5 to 2 s", () => {
      window.localStorage.setItem(SAVED.wordTime, "1.5");
      renderStudio();
      chooseModel(id);
      expect(h.setWordDelay).toHaveBeenLastCalledWith(1.5);
    });

    it("ignores saved values outside their ranges", () => {
      window.localStorage.setItem(SAVED.wordScore, "0.9");
      window.localStorage.setItem(SAVED.wordTime, "5");
      renderStudio();
      chooseModel(id);
      expect(h.setWordScore).toHaveBeenLastCalledWith(0.15);
      expect(h.setWordDelay).toHaveBeenLastCalledWith(0.9);
      expect(recognition().settings).toEqual({ minScore: 0.15, holdSeconds: 0.5, repeatWhileHeld: false });
    });

    it("follows the two sliders and saves what they are set to", () => {
      renderStudio();
      chooseModel(id);

      fireEvent.change(sliderWithRange(0.05, 0.5), { target: { value: "0.05" } });
      expect(h.setWordScore).toHaveBeenLastCalledWith(0.05);
      expect(recognition().settings).toEqual({ minScore: 0.05, holdSeconds: 0.5, repeatWhileHeld: false });
      expect(window.localStorage.getItem(SAVED.wordScore)).toBe("0.05");

      fireEvent.change(sliderWithRange(0.5, 2), { target: { value: "1.5" } });
      expect(h.setWordDelay).toHaveBeenLastCalledWith(1.5);
      expect(window.localStorage.getItem(SAVED.wordTime)).toBe("1.5");
    });
  });
});

describe("saved Settings panel values", () => {
  it("clamps a hold time and a score that are too high", () => {
    window.localStorage.setItem(SAVED.settings, JSON.stringify({ holdSeconds: 99, minScore: 5 }));
    renderStudio();
    chooseModel(MODEL.ownSamples);
    expect(recognition().settings).toEqual({ minScore: 0.95, holdSeconds: 2.5, repeatWhileHeld: false });
  });

  it("clamps a hold time and a score that are too low", () => {
    window.localStorage.setItem(SAVED.settings, JSON.stringify({ holdSeconds: 0.01, minScore: 0.01 }));
    renderStudio();
    chooseModel(MODEL.ownSamples);
    expect(recognition().settings).toEqual({ minScore: 0.5, holdSeconds: 0.5, repeatWhileHeld: false });
  });

  it.each([
    ["text that is not JSON", "{not json"],
    ["a list", "[1,2]"],
    ["values of the wrong type", JSON.stringify({ holdSeconds: "2", minScore: null, repeatWhileHeld: "yes", mirror: 0 })],
  ])("falls back to the defaults for %s", (_what, saved) => {
    window.localStorage.setItem(SAVED.settings, saved);
    renderStudio();
    chooseModel(MODEL.ownSamples);
    expect(recognition().settings).toEqual({ minScore: 0.75, holdSeconds: 1.2, repeatWhileHeld: false });
    expect(lastTrackingSettings()).toMatchObject({ mirror: true, showSkeleton: true });
  });

  it("hands the default display settings to the tracker, with landmark smoothing on", () => {
    renderStudio();
    chooseModel(MODEL.ownSamples);
    expect(lastTrackingSettings()).toEqual({
      mirror: true,
      showSkeleton: true,
      showBoundingBox: false,
      showLabels: true,
      smoothing: { enabled: true },
      withPose: false,
    });
  });

  it("hands saved display settings to the tracker", () => {
    window.localStorage.setItem(
      SAVED.settings,
      JSON.stringify({ mirror: false, skeleton: false, bbox: true, labels: false, smoothing: false }),
    );
    renderStudio();
    chooseModel(MODEL.ownSamples);
    expect(lastTrackingSettings()).toEqual({
      mirror: false,
      showSkeleton: false,
      showBoundingBox: true,
      showLabels: false,
      smoothing: { enabled: false },
      withPose: false,
    });
  });
});

describe("body tracking", () => {
  it.each(CHOOSABLE)("is on only for the models that need the body: %s", (id) => {
    renderStudio();
    chooseModel(id);
    expect(lastTrackingSettings().withPose).toBe(NEEDS_BODY_TRACKING.includes(id));
  });

  it("goes off again when a hands-only model is picked after Stage A", () => {
    renderStudio();
    chooseModel(MODEL.stageA);
    expect(lastTrackingSettings().withPose).toBe(true);
    chooseModel(MODEL.ownSamples);
    expect(lastTrackingSettings().withPose).toBe(false);
  });
});

describe("frames", () => {
  it("reach the recogniser only while a camera or the simulator is the source", () => {
    const view = renderStudio(IDLE);
    expect(recognition().subscribe).toBeNull();
    view.setTracking(CAMERA_RUNNING);
    expect(recognition().subscribe).toBe(h.tracking.onFrame);
    view.setTracking(SIMULATOR_RUNNING);
    expect(recognition().subscribe).toBe(h.tracking.onFrame);
    view.setTracking(IDLE);
    expect(recognition().subscribe).toBeNull();
  });

  it("clears the recogniser's hold and votes when the source stops", () => {
    const view = renderStudio(CAMERA_RUNNING);
    h.resetRecognition.mockClear();
    view.setTracking(IDLE);
    expect(h.resetRecognition).toHaveBeenCalledTimes(1);
  });

  it("gives the overlay the current stable sign as the label of the first hand only", () => {
    h.activeLabel = "A";
    renderStudio(CAMERA_RUNNING);
    const provider = h.tracking.setOverlayLabelProvider.mock.lastCall?.[0] as (slot: 0 | 1) => string | null;
    expect(provider(0)).toBe("A");
    expect(provider(1)).toBeNull();
  });

  it("puts the label on the other hand when the model read that one", () => {
    h.activeLabel = "L";
    h.latest = { handSlot: 1 };
    renderStudio(CAMERA_RUNNING);
    const provider = h.tracking.setOverlayLabelProvider.mock.lastCall?.[0] as (slot: 0 | 1) => string | null;
    expect(provider(0)).toBeNull();
    expect(provider(1)).toBe("L");
  });
});

describe("recognised signs reach the transcript", () => {
  it("joins letters into one word", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.ownSamples);
    commit(sign(MODEL.ownSamples, "H", "H"));
    expect(transcriptBox().value).toBe("H");
    commit(sign(MODEL.ownSamples, "I", "I"));
    expect(transcriptBox().value).toBe("HI");
  });

  it("joins the letters of the unified model the same way", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.stageA);
    commit(letter(MODEL.stageA, "I"));
    commit(letter(MODEL.stageA, "T"));
    expect(transcriptBox().value).toBe("IT");
  });

  it("writes words with a space between them", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.stageA);
    commit(word(MODEL.stageA, "hello"));
    expect(transcriptBox().value).toBe("Hello");
    commit(word(MODEL.stageA, "thank you"));
    expect(transcriptBox().value).toBe("Hello Thank you");
  });

  it("treats the word sign I as a word, not as the letter I", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.stageA);
    commit(word(MODEL.stageA, "i"));
    commit(word(MODEL.stageA, "hello"));
    expect(transcriptBox().value).toBe("I Hello");
  });

  it.each([
    ["Stage A", MODEL.stageA, UNIFIED_WORDS],
    ["trial", MODEL.trial, UNIFIED_TRIAL_WORDS],
  ])("knows the Hindi meaning of a %s word once that model is picked", (_name, id, words) => {
    renderStudio();
    // The first model may know words too: start from a model without words.
    chooseModel(MODEL.ownSamples);
    for (const classId of Object.values(WORD_KEYS)) vocabulary.remove(classId, "ISL");
    expect(vocabulary.get(WORD_KEYS.hello, "ISL")).toBeUndefined();
    chooseModel(id);
    expect(vocabulary.get(WORD_KEYS.hello, "ISL")).toMatchObject({ kind: "word", en: words.hello.en, hi: words.hello.hi });
    expect(vocabulary.get(WORD_KEYS["thank you"], "ISL")).toMatchObject({ kind: "phrase", hi: words["thank you"].hi });
  });

  it("announces each written sign to screen readers", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.stageA);
    commit(word(MODEL.stageA, "school"));
    const announced = Array.from(document.querySelectorAll('[aria-live="polite"], [role="status"]')).some((region) =>
      region.textContent?.includes(UNIFIED_WORDS.school.en),
    );
    expect(announced).toBe(true);
  });
});

describe("stray letters seen during a word sign", () => {
  it.each([
    ["Stage A", MODEL.stageA],
  ])("are taken back before the word is written (%s)", (_name, id) => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(id);
    commit(letter(id, "A", 400)); // spelled before the word sign began: stays
    commit(letter(id, "B", 1200));
    commit(letter(id, "C", 1400));
    expect(transcriptBox().value).toBe("ABC");

    wordSignStartedAt(1000);
    commit(word(id, "hello", 2000));
    expect(transcriptBox().value).toBe("A Hello");
  });

  it("are counted once: the next word takes nothing more back", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.stageA);
    commit(letter(MODEL.stageA, "B", 1200));
    wordSignStartedAt(1000);
    commit(word(MODEL.stageA, "hello", 2000));
    expect(transcriptBox().value).toBe("Hello");
    commit(word(MODEL.stageA, "school", 3000));
    expect(transcriptBox().value).toBe("Hello School");
  });

  it("leaves every letter in place when the model reports no start time for the sign", () => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(MODEL.stageA);
    commit(letter(MODEL.stageA, "A", 1200));
    commit(letter(MODEL.stageA, "B", 1400));
    wordSignStartedAt(null);
    commit(word(MODEL.stageA, "hello", 2000));
    expect(transcriptBox().value).toBe("AB Hello");
  });

});

describe("the simulator link (?demo=simulator)", () => {
  it("starts the simulator once and never asks for the camera", () => {
    h.search = "demo=simulator";
    const view = renderStudio();
    view.setTracking(SIMULATOR_RUNNING);
    view.setTracking(IDLE);
    expect(h.tracking.startSimulator).toHaveBeenCalledTimes(1);
    expect(h.tracking.startCamera).not.toHaveBeenCalled();
  });

  it("starts again when the page is left and opened again", () => {
    h.search = "demo=simulator";
    // Strict mode runs every effect, its clean-up and the effect again, as leaving a kept page and coming back does.
    render(<StrictMode><StudioClient /></StrictMode>);
    expect(h.tracking.startSimulator).toHaveBeenCalledTimes(2);
  });

  it.each(["", "demo=camera", "demo="])("starts nothing by itself for the query %j", (query) => {
    h.search = query;
    renderStudio();
    expect(h.tracking.startSimulator).not.toHaveBeenCalled();
    expect(h.tracking.startCamera).not.toHaveBeenCalled();
  });
});

describe("the simulator and models that need the camera", () => {
  const t = studioMessages.en;

  it.each([MODEL.stageA, MODEL.validatedSlot])(
    "reads the simulator with the ASL letters model in place of %s, and goes back when the camera starts",
    (id) => {
      const view = renderStudio(IDLE);
      chooseModel(id);
      fireEvent.click(screen.getByRole("button", { name: t.openSimulator }));
      view.setTracking(SIMULATOR_RUNNING);
      expect(recognition().modelId).toBe(MODEL.legacyAsl);
      expect(lastTrackingSettings().withPose).toBe(false);
      expect(modelChoice(MODEL.legacyAsl).checked).toBe(true);

      view.setTracking(IDLE);
      expect(recognition().modelId).toBe(id);
      fireEvent.click(screen.getByRole("button", { name: t.startCamera }));
      view.setTracking(CAMERA_RUNNING);
      expect(recognition().modelId).toBe(id);
      expect(lastTrackingSettings().withPose).toBe(NEEDS_BODY_TRACKING.includes(id));
    },
  );

  it("says that it changed the model, in a message that is announced", () => {
    const view = renderStudio(IDLE);
    fireEvent.click(screen.getByRole("button", { name: t.openSimulator }));
    expect(screen.queryByText(/ASL letter shapes/)).toBeNull();
    view.setTracking(SIMULATOR_RUNNING);
    const note = screen.getByText(/ASL letter shapes/);
    expect(note.closest('[role="status"]')).not.toBeNull();
  });

  it.each([MODEL.ownSamples, MODEL.legacyAsl])("leaves %s in place: it can read the simulator's hands", (id) => {
    const view = renderStudio(IDLE);
    chooseModel(id);
    fireEvent.click(screen.getByRole("button", { name: t.openSimulator }));
    view.setTracking(SIMULATOR_RUNNING);
    expect(recognition().modelId).toBe(id);
    expect(screen.queryByText(/ASL letter shapes/)).toBeNull();
  });

  it("keeps a model the person picks while the simulator runs", () => {
    const view = renderStudio(IDLE);
    fireEvent.click(screen.getByRole("button", { name: t.openSimulator }));
    view.setTracking(SIMULATOR_RUNNING);
    chooseModel(MODEL.ownSamples);
    expect(recognition().modelId).toBe(MODEL.ownSamples);
    view.setTracking(IDLE);
    expect(recognition().modelId).toBe(MODEL.ownSamples);
  });

  it("the simulator link also reads with the ASL letters model", () => {
    h.search = "demo=simulator";
    const view = renderStudio();
    view.setTracking(SIMULATOR_RUNNING);
    expect(recognition().modelId).toBe(MODEL.legacyAsl);
    view.setTracking(IDLE);
    expect(recognition().modelId).toBe(FIRST);
  });

  it("reads the camera with the ASL letters when the person picks them, without following the body", () => {
    const view = renderStudio(IDLE);
    chooseModel(MODEL.legacyAsl);
    fireEvent.click(screen.getByRole("button", { name: t.startCamera }));
    view.setTracking(CAMERA_RUNNING);
    expect(recognition().modelId).toBe(MODEL.legacyAsl);
    expect(lastTrackingSettings().withPose).toBe(false);
    expect(document.body.textContent).toContain("American Sign Language");
  });
});

describe("on a phone", () => {
  const t = studioMessages.en;

  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {} }),
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("has a bar with start or stop, space, delete last and speak", () => {
    const view = renderStudio(IDLE);
    const bar = screen.getByRole("toolbar", { name: t.barLabel });
    expect(bar.querySelectorAll("button")).toHaveLength(4);
    fireEvent.click(bar.querySelector(`button[aria-label="${t.startCamera}"]`)!);
    expect(h.tracking.startCamera).toHaveBeenCalledTimes(1);

    view.setTracking(CAMERA_RUNNING);
    // On a phone the bar holds the only Stop.
    fireEvent.click(screen.getByRole("button", { name: t.stopCamera }));
    expect(h.tracking.stop).toHaveBeenCalledTimes(1);

    commit(sign(MODEL.ownSamples, "H", "H"));
    fireEvent.click(screen.getByRole("button", { name: "Space" }));
    commit(sign(MODEL.ownSamples, "I", "I"));
    expect(transcriptBox().value).toBe("H I");
    fireEvent.click(screen.getByRole("button", { name: "Delete last" }));
    expect(transcriptBox().value).toBe("H ");
  });

  it("keeps the panel in a sheet that one button opens, with the same model choice", () => {
    renderStudio(IDLE);
    const sheet = document.querySelector("dialog")!;
    expect(sheet.contains(modelChoice(MODEL.stageA))).toBe(true);
    expect(sheet.hasAttribute("open")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: t.panelLabel }));
    expect(sheet.hasAttribute("open")).toBe(true);
    chooseModel(MODEL.ownSamples);
    expect(recognition().modelId).toBe(MODEL.ownSamples);
    expect(document.querySelectorAll("video")).toHaveLength(1);
  });
});

describe("the camera picture and the drawing over it", () => {
  const states: [string, TrackingState][] = [
    ["nothing started", IDLE],
    ["waiting for camera permission", { ...IDLE, status: "requesting_permission", source: "camera" }],
    ["loading the hand model", { ...IDLE, status: "loading_model", source: "camera" }],
    ["camera running", CAMERA_RUNNING],
    ["simulator running", SIMULATOR_RUNNING],
    ["paused because the tab was hidden", PAUSED_HIDDEN],
    ["camera refused", failed("permission_denied")],
  ];

  it("are one video and one canvas in the same box, in every state, and are never replaced", () => {
    const view = renderStudio(IDLE);
    const video = h.videoRef.current;
    const canvas = h.canvasRef.current;
    expect(video).toBeInstanceOf(HTMLVideoElement);
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);

    for (const [, state] of states) {
      view.setTracking(state);
      for (const id of [MODEL.ownSamples, MODEL.stageA]) {
        chooseModel(id);
        expect(document.querySelectorAll("video")).toHaveLength(1);
        expect(h.videoRef.current).toBe(video);
        expect(h.canvasRef.current).toBe(canvas);
        expect(video!.isConnected && canvas!.isConnected).toBe(true);
        expect(canvas!.parentElement).toBe(video!.parentElement);
      }
    }
  });

  it("plays inline and silent, so a phone does not open its own full-screen player", () => {
    renderStudio(IDLE);
    expect(h.videoRef.current!.hasAttribute("playsinline")).toBe(true);
    expect(h.videoRef.current!.muted).toBe(true);
  });

  it("hides the drawing from screen readers", () => {
    renderStudio(IDLE);
    expect(h.canvasRef.current!.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("camera controls and errors", () => {
  const t = studioMessages.en;
  const button = (name: string) => screen.getByRole("button", { name });
  const codes = () => Object.keys(studioMessages.en.errors) as TrackingErrorCode[];

  it("starts the camera or the simulator only when their button is pressed", () => {
    renderStudio(IDLE);
    expect(h.tracking.startCamera).not.toHaveBeenCalled();
    fireEvent.click(button(t.startCamera));
    expect(h.tracking.startCamera).toHaveBeenCalledTimes(1);
    fireEvent.click(button(t.openSimulator));
    expect(h.tracking.startSimulator).toHaveBeenCalledTimes(1);
  });

  it("stops a running source with the one button named for the camera", () => {
    renderStudio(CAMERA_RUNNING);
    fireEvent.click(button(t.stopCamera));
    expect(h.tracking.stop).toHaveBeenCalledTimes(1);
  });

  it("names the simulator, not the camera, on its stop button", () => {
    renderStudio(SIMULATOR_RUNNING);
    expect(screen.queryByRole("button", { name: t.stopCamera })).toBeNull();
    fireEvent.click(button(t.stopSimulator));
    expect(h.tracking.stop).toHaveBeenCalledTimes(1);
  });

  it("lets a start that is still waiting be stopped", () => {
    renderStudio({ ...IDLE, status: "requesting_permission", source: "camera" });
    fireEvent.click(button(t.stopCamera));
    expect(h.tracking.stop).toHaveBeenCalledTimes(1);
  });

  it.each(codes())("gives the error %s a next step: try again, or type instead", (code) => {
    renderStudio(failed(code));
    fireEvent.click(button(t.retry));
    expect(h.tracking.startCamera).toHaveBeenCalledTimes(1);
    fireEvent.click(button(t.typeInstead));
    expect(document.activeElement).toBe(transcriptBox());
  });

  it("says so when the sign model did not load, and offers another model or typing", () => {
    h.modelStatus = "error";
    renderStudio(CAMERA_RUNNING);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("The model files could not be loaded.");
    fireEvent.click(button(t.typeInstead));
    expect(document.activeElement).toBe(transcriptBox());
    expect(button(t.chooseModel)).toBeTruthy();
  });

  it("offers Resume after the tab was hidden and does not restart by itself", () => {
    renderStudio(PAUSED_HIDDEN);
    expect(h.tracking.resume).not.toHaveBeenCalled();
    expect(h.tracking.startCamera).not.toHaveBeenCalled();
    fireEvent.click(button(t.resume));
    expect(h.tracking.resume).toHaveBeenCalledTimes(1);
  });

  it("offers the camera flip only when the device has a second camera", () => {
    const view = renderStudio(CAMERA_RUNNING);
    expect(screen.queryByRole("button", { name: t.flip })).toBeNull();
    view.setTracking({ ...CAMERA_RUNNING, canFlip: true });
    fireEvent.click(button(t.flip));
    expect(h.tracking.flip).toHaveBeenCalledTimes(1);
  });

  it.each(codes())("shows its own message for the error %s", (code) => {
    renderStudio(failed(code));
    expect(screen.getByText(t.errors[code])).toBeTruthy();
  });

  it("has a different message for each of the eleven error codes", () => {
    expect(codes()).toHaveLength(11);
    expect(new Set(codes().map((code) => t.errors[code])).size).toBe(11);
  });
});

describe("a sign model that did not load", () => {
  const t = studioMessages.en;
  const button = (name: string) => screen.getByRole("button", { name });

  it("can be asked for again with one button, without touching the camera", () => {
    h.modelStatus = "error";
    renderStudio(CAMERA_RUNNING);
    fireEvent.click(button(t.reloadModel));
    expect(h.reloadModel).toHaveBeenCalledTimes(1);
    expect(h.tracking.startCamera).not.toHaveBeenCalled();
    expect(h.tracking.stop).not.toHaveBeenCalled();
  });

  it("offers no reload while the model is ready", () => {
    renderStudio(CAMERA_RUNNING);
    expect(screen.queryByRole("button", { name: t.reloadModel })).toBeNull();
  });
});

describe("a link to a model (?model=)", () => {
  it.each(CHOOSABLE)("opens on %s", (id) => {
    h.search = `model=${id}`;
    renderStudio();
    expect(recognition().modelId).toBe(id);
  });

  it("keeps the linked model when the check for a validated model answers", async () => {
    h.search = `model=${MODEL.ownSamples}`;
    renderStudio();
    await act(async () => h.answerDefaultModel?.(MODEL.validatedSlot));
    expect(recognition().modelId).toBe(MODEL.ownSamples);
  });

  it.each(["model=nothing", "model=", "model=Rtslr-Isl-Static", "model=__proto__", "model=rtslr-isl-unified-stage-b"])("ignores %j", (query) => {
    h.search = query;
    renderStudio();
    expect(recognition().modelId).toBe(FIRST);
  });

  it("ignores the slot for a validated model while none is published", () => {
    h.validatedPublished = false;
    h.search = `model=${MODEL.validatedSlot}`;
    renderStudio();
    expect(recognition().modelId).toBe(FIRST);
  });
});

describe("what the model sees", () => {
  const t = studioMessages.en;
  const readout = () => screen.queryByText(t.seesTitle)?.closest("details") ?? null;

  it.each([MODEL.stageA, MODEL.trial])("is one closed readout under the stage for %s", (id) => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(id);
    const box = readout();
    expect(box).not.toBeNull();
    expect(box?.open).toBe(false);
    // It holds no setting and nothing that is announced.
    expect(box?.querySelector("input, [aria-live], [role=status], [role=alert]")).toBeNull();
  });

  it.each([MODEL.ownSamples])("is not there for %s, which has no live values to show", (id) => {
    renderStudio(CAMERA_RUNNING);
    chooseModel(id);
    expect(readout()).toBeNull();
  });

  it("leaves the status line on the stage as the one that speaks while the camera runs", () => {
    renderStudio(CAMERA_RUNNING);
    const main = document.querySelector(".studio-main");
    const stage = document.querySelector(".studio-stage");
    const live = [...(main?.querySelectorAll("[role=status], [aria-live]") ?? [])]
      .filter((el) => !stage?.contains(el) && !el.closest(".studio-tools") && el.getAttribute("aria-live") !== "off");
    // Outside the stage and the folded card of models and settings: the transcript's own status row and "Added: X" for screen readers.
    expect(live.map((el) => el.className)).toEqual([expect.stringContaining("studio-transcript-status"), "sr-only"]);
  });
});

describe("the Settings tab follows the model", () => {
  const sliders = () => screen.getAllByRole<HTMLInputElement>("slider", { hidden: true }).map((el) => `${el.min}-${el.max}`).sort();

  it.each([
    [MODEL.stageA, ["0.05-0.5", "0.5-1.5", "0.5-2"]],
    [MODEL.trial, ["0.05-0.5", "0.5-1.5", "0.5-2"]],
    [MODEL.ownSamples, ["0.5-0.95", "0.5-1.5", "0.5-2.5"]],
  ])("shows only the sliders %s reads (and the speaking speed)", (id, expected) => {
    renderStudio();
    chooseModel(id);
    expect(sliders()).toEqual(expected);
  });
});

describe("the simulator on the stage", () => {
  const t = studioMessages.en;

  it("has one label: the chip, always there while it runs, and no badge drawn on the canvas", () => {
    const view = renderStudio(SIMULATOR_RUNNING);
    expect(h.trackingOptions).toEqual({ simulatorBadge: "" });
    expect(screen.getAllByText(t.simulatorLabel)).toHaveLength(1);
    expect(screen.getByText(t.simulatorLabel).className).toContain("studio-chip");
    view.setTracking({ ...SIMULATOR_RUNNING, handCount: 0 });
    expect(screen.getAllByText(t.simulatorLabel)).toHaveLength(1);
  });

  it("offers only the 13 poses its model reads as themselves, starting with A, and says why", () => {
    renderStudio(SIMULATOR_RUNNING);
    const poses = screen.getByRole<HTMLSelectElement>("combobox", { name: t.simulatorPose });
    expect([...poses.options].map((o) => o.value).join("")).toBe("ABDEFGIKLMRVW");
    expect(poses.value).toBe("A");
    expect(screen.getByText(t.simulatorPoseHint)).toBeTruthy();
  });
});

describe("focus after a press on the stage", () => {
  const t = studioMessages.en;
  const button = (name: string) => screen.getByRole("button", { name });
  const press = (name: string) => {
    button(name).focus();
    fireEvent.click(button(name));
  };

  it("goes from Start camera to Stop while starting, to Stop when running, and back to Start after Stop", () => {
    const view = renderStudio(IDLE);
    press(t.startCamera);
    view.setTracking({ ...IDLE, status: "requesting_permission" });
    expect(document.activeElement).toBe(button(t.stopCamera));
    view.setTracking(CAMERA_RUNNING);
    expect(document.activeElement).toBe(button(t.stopCamera));
    press(t.stopCamera);
    view.setTracking(IDLE);
    expect(document.activeElement).toBe(button(t.startCamera));
  });

  it("comes back to Flip camera when the camera has started again", () => {
    const view = renderStudio({ ...CAMERA_RUNNING, canFlip: true });
    press(t.flip);
    view.setTracking({ ...CAMERA_RUNNING, canFlip: true, status: "requesting_permission" });
    view.setTracking({ ...CAMERA_RUNNING, canFlip: true });
    expect(document.activeElement).toBe(button(t.flip));
  });

  it("goes to Try again when the camera was refused", () => {
    const view = renderStudio(IDLE);
    press(t.startCamera);
    view.setTracking(failed("permission_denied"));
    expect(document.activeElement).toBe(button(t.retry));
  });

  it("goes to Stop simulator after Try without a camera", () => {
    const view = renderStudio(IDLE);
    press(t.openSimulator);
    view.setTracking(SIMULATOR_RUNNING);
    expect(document.activeElement).toBe(button(t.stopSimulator));
  });

  it("is not taken when the change did not come from a press on the stage", () => {
    const view = renderStudio(IDLE);
    const box = transcriptBox();
    box.focus();
    view.setTracking(CAMERA_RUNNING);
    expect(document.activeElement).toBe(box);
    view.setTracking(IDLE);
    expect(document.activeElement).toBe(box);
    // Nothing focused, nothing pressed (the simulator link, a hidden tab): focus stays where the browser has it.
    box.blur();
    view.setTracking(SIMULATOR_RUNNING);
    expect(document.activeElement).toBe(document.body);
  });

  it("is kept where the person moved it while the camera was starting", () => {
    const view = renderStudio(IDLE);
    press(t.startCamera);
    view.setTracking({ ...IDLE, status: "requesting_permission" });
    const box = transcriptBox();
    box.focus();
    view.setTracking(CAMERA_RUNNING);
    expect(document.activeElement).toBe(box);
  });
});

describe("counts in words", () => {
  it.each<[0 | 1 | 2, string]>([[0, "0 hands"], [1, "1 hand"], [2, "2 hands"]])("says %i as %s", (handCount, text) => {
    renderStudio({ ...CAMERA_RUNNING, handCount });
    expect(document.querySelector(".studio-readouts")?.textContent).toContain(` ${text} `);
  });

  it("counts one character and one word without an s", () => {
    renderStudio();
    fireEvent.change(transcriptBox(), { target: { value: "A" } });
    expect(screen.getByText("1 character · 1 word")).toBeTruthy();
    fireEvent.change(transcriptBox(), { target: { value: "A B" } });
    expect(screen.getByText("3 characters · 2 words")).toBeTruthy();
  });
});
