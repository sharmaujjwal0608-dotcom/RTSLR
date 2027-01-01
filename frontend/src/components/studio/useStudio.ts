"use client";

/**
 * Everything the Studio does that is not drawing: saved settings, the list of models and the chosen one, the camera
 * and the tracker, recognition, and what happens to a recognised sign. The screen (`StudioClient` and its parts) only
 * shows what this returns. `StudioClient.test.tsx` pins the values handed to the tracker and the recogniser.
 */
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSavedNumber } from "@/lib/useSavedNumber";
import { useHandTracking, type SimulatorOptions, type SimulatorPose } from "@/features/tracking";
import {
  UNIFIED_STABILIZER,
  setUnifiedWordDelay,
  setUnifiedWordScore,
  unifiedLive,
  WORD_DELAY_RANGE,
  WORD_SCORE_RANGE,
  unifiedClassId,
  MODEL_IDS,
  MODEL_WORDS,
  StrayLetters,
  choosableModels,
  listModels,
  resolveDefaultModel,
  selectDefaultModelId,
  useRecognition,
  type RegistryEntry,
} from "@/features/recognition";
import { useTranscript, vocabulary } from "@/features/language";
import type { CommitEvent } from "@/types/recognition";
import {
  STUDIO_SETTINGS_KEY,
  WORD_DELAY_KEY,
  WORD_SCORE_KEY,
} from "@/lib/storageKeys";
import { DEFAULT_STUDIO_SETTINGS, type StudioSettings } from "./SettingsPanel";

/** A letters-and-words model. */
export const isUnified = (id: string): boolean => Object.hasOwn(MODEL_WORDS, id);
/** This model places the hands by the shoulders, so it needs body tracking and the live camera. */
export const needsBody = isUnified;

/** The model the Studio opens with until the check for a validated model answers. */
const FIRST_MODEL: string = selectDefaultModelId(false);
/**
 * The simulator's hands are scripted ASL letter shapes without a body. Only this model reads them as what they are.
 * A person's own samples may have been recorded from the simulator, so that model is left alone too.
 */
export const SIMULATOR_MODEL: string = MODEL_IDS.legacyAsl;
const readsSimulator = (id: string): boolean => id === SIMULATOR_MODEL || id === MODEL_IDS.islUser;

function loadSettings(): StudioSettings {
  try {
    const raw = window.localStorage.getItem(STUDIO_SETTINGS_KEY);
    if (!raw) return DEFAULT_STUDIO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StudioSettings>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_STUDIO_SETTINGS;
    const next = { ...DEFAULT_STUDIO_SETTINGS };
    for (const key of ["repeatWhileHeld", "mirror", "skeleton", "bbox", "labels", "smoothing"] as const) {
      if (typeof parsed[key] === "boolean") next[key] = parsed[key];
    }
    if (typeof parsed.holdSeconds === "number" && Number.isFinite(parsed.holdSeconds)) {
      next.holdSeconds = Math.min(2.5, Math.max(0.5, parsed.holdSeconds));
    }
    if (typeof parsed.minScore === "number" && Number.isFinite(parsed.minScore)) {
      next.minScore = Math.min(0.95, Math.max(0.5, parsed.minScore));
    }
    return next;
  } catch {
    return DEFAULT_STUDIO_SETTINGS;
  }
}

export type Studio = ReturnType<typeof useStudio>;

export function useStudio() {
  const params = useSearchParams();
  const wantsDemo = params.get("demo") === "simulator";
  // ?model=<registry id> opens the Studio on that model. An id that a person cannot choose is ignored.
  const asked = params.get("model") ?? "";
  const linkedModel = choosableModels(listModels(null)).some((m) => m.id === asked) ? asked : null;

  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_STUDIO_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings(loadSettings());
    setSettingsLoaded(true);
  }, []);
  const updateSettings = useCallback((patch: Partial<StudioSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(STUDIO_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const [models, setModels] = useState<RegistryEntry[]>(() => listModels(null));
  /** The model the person chose, or the first model while they have not chosen. */
  const [ownModelId, setOwnModelId] = useState<string>(linkedModel ?? FIRST_MODEL);
  useEffect(() => {
    let cancelled = false;
    resolveDefaultModel().then((r) => {
      if (cancelled) return;
      setModels(r.models);
      // A model named in the link, or picked by the person, stays.
      if (!linkedModel) setOwnModelId((current) => current === FIRST_MODEL ? r.modelId : current);
    });
    return () => {
      cancelled = true;
    };
  }, [linkedModel]);
  // Set while a simulator session reads its hands with the simulator's model in place of the person's own.
  const [simulatorSwitch, setSimulatorSwitch] = useState<boolean>(wantsDemo && !readsSimulator(linkedModel ?? FIRST_MODEL));

  const {
    state: st, videoRef, canvasRef, updateSettings: updateTracking, onFrame,
    startCamera, startSimulator, setSimulatorOptions, stop, flip, resume, setOverlayLabelProvider,
    // No badge on the canvas: the chip on the stage is the one label of the simulator.
  } = useHandTracking({ simulatorBadge: "" });
  const usesSimulatorModel = st.source === "simulator" && simulatorSwitch && !readsSimulator(ownModelId);
  /** The model in use. Everything below follows this one. */
  const modelId = usesSimulatorModel ? SIMULATOR_MODEL : ownModelId;
  const chooseModel = useCallback((id: string) => {
    setOwnModelId(id);
    setSimulatorSwitch(false);
  }, []);
  const openSimulator = useCallback(
    (options?: Partial<SimulatorOptions>) => {
      setSimulatorSwitch(true);
      startSimulator(options);
    },
    [startSimulator],
  );
  const startOwnCamera = useCallback(() => {
    setSimulatorSwitch(false);
    return startCamera();
  }, [startCamera]);
  useEffect(() => {
    if (!settingsLoaded) return;
    updateTracking({
      mirror: settings.mirror,
      showSkeleton: settings.skeleton,
      showBoundingBox: settings.bbox,
      showLabels: settings.labels,
      smoothing: { enabled: settings.smoothing },
      // Body pose + raw landmarks are only needed (and only paid for) by the unified model.
      withPose: needsBody(modelId),
    });
  }, [settingsLoaded, settings.mirror, settings.skeleton, settings.bbox, settings.labels, settings.smoothing, updateTracking, modelId]);

  const transcript = useTranscript();
  // Unified model: how soon a finished word is written and the score it needs, set in their live readout.
  const [wordDelay, updateWordDelay] = useSavedNumber(WORD_DELAY_KEY, WORD_DELAY_RANGE);
  const [wordScore, updateWordScore] = useSavedNumber(WORD_SCORE_KEY, WORD_SCORE_RANGE);
  useEffect(() => setUnifiedWordDelay(wordDelay), [wordDelay]);
  useEffect(() => setUnifiedWordScore(wordScore), [wordScore]);

  const [lastCommit, setLastCommit] = useState<CommitEvent | null>(null);
  // Unified model: letters it added during a sign that then reads as a word were stray (a hand shape passing through
  // a letter mid-sign), so they are taken back before the word is added.
  const strayLetters = useRef<StrayLetters | null>(null);
  const onCommit = useCallback(
    (event: CommitEvent) => {
      if (isUnified(event.modelId)) {
        strayLetters.current ??= new StrayLetters();
        const stray = strayLetters.current.before(event, unifiedLive.current?.wordSegmentStart);
        for (let i = 0; i < stray; i++) transcript.backspace();
      }
      transcript.onCommit(event);
      setLastCommit(event);
    },
    [transcript],
  );

  const subscribe = st.source ? onFrame : null;
  const commitSettings = isUnified(modelId)
    ? { ...UNIFIED_STABILIZER, minScore: Math.min(UNIFIED_STABILIZER.minScore, wordScore), repeatWhileHeld: false }
    : { minScore: settings.minScore, holdSeconds: settings.holdSeconds, repeatWhileHeld: settings.repeatWhileHeld };
  const recognition = useRecognition({ subscribe, modelId, settings: commitSettings, onCommit });
  const activeLabel = recognition.state.label;
  /** The hand that was read: the ASL model reads the raised one. */
  const labelSlot = recognition.state.latest?.handSlot ?? 0;
  useEffect(() => {
    setOverlayLabelProvider((slot) => slot === labelSlot ? activeLabel : null);
  }, [setOverlayLabelProvider, activeLabel, labelSlot]);

  const { reset: resetRecognition } = recognition;
  useEffect(() => {
    if (st.status === "idle") resetRecognition();
  }, [st.status, resetRecognition]);

  // The unified model's word signs are words (so "I" is the pronoun, not the letter I), with Hindi glosses.
  useEffect(() => {
    if (!isUnified(modelId)) return;
    for (const [name, w] of Object.entries(MODEL_WORDS[modelId])) {
      const classId = unifiedClassId(name);
      try {
        if (!vocabulary.get(classId, "ISL")) vocabulary.registerCustomClass({ classId, label: w.en, signLanguage: "ISL", kind: w.en.includes(" ") ? "phrase" : "word", hi: w.hi });
      } catch {
        /* invalid label: skip */
      }
    }
  }, [modelId]);

  // Register user-recorded classes with the vocabulary so the transcript can render them.
  useEffect(() => {
    const info = recognition.modelInfo;
    if (!info || info.kind !== "experimental_isl_user_trained") return;
    for (const c of info.classes) {
      try {
        if (!vocabulary.get(c.classId, info.signLanguage)) {
          vocabulary.registerCustomClass({ classId: c.classId, label: c.label, signLanguage: info.signLanguage });
        }
      } catch {
        /* invalid label: skip */
      }
    }
  }, [recognition.modelInfo]);

  // No "already started" flag: leaving the page stops the engine and keeps the state, so coming back must start again.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address starts the engine; the model must switch with it.
    if (wantsDemo) openSimulator({ pose: "A" });
  }, [wantsDemo, openSimulator]);

  const [simPose, setSimPose] = useState<SimulatorPose>("A");
  const [simTwoHands, setSimTwoHands] = useState(false);
  const [simPaused, setSimPaused] = useState(false);

  return {
    settings,
    updateSettings,
    models,
    /** The model in use. */
    modelId,
    /** The person's own model. It differs from `modelId` only while `usesSimulatorModel`. */
    ownModelId,
    usesSimulatorModel,
    chooseModel,
    commitSettings,
    /** Tracker state. `videoRef` and `canvasRef` must stay on the same two elements for as long as the Studio is shown. */
    st,
    videoRef,
    canvasRef,
    startCamera: startOwnCamera,
    openSimulator,
    setSimulatorOptions,
    stop,
    flip,
    resume,
    transcript,
    recognition,
    lastCommit,
    wordDelay,
    updateWordDelay,
    wordScore,
    updateWordScore,
    simPose,
    setSimPose,
    simTwoHands,
    setSimTwoHands,
    simPaused,
    setSimPaused,
    isRunning: st.status === "running",
    cameraPending: st.status === "requesting_permission" || st.status === "loading_model",
    isSim: st.source === "simulator",
    hasSource: st.source !== null && st.status !== "idle",
  };
}
