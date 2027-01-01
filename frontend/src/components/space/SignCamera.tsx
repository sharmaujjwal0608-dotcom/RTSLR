"use client";

import { Camera, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { callMessages } from "@/components/call/messages";
import { studioMessages } from "@/components/studio/messages";
import { Button, Heading, Notice, Select, Spinner } from "@/components/ui";
import { useModelName } from "@/content/models/names";
import { formatMessage } from "@/features/language";
import {
  MODEL_IDS,
  StrayLetters,
  UNIFIED_STABILIZER,
  WORD_DELAY_RANGE,
  WORD_MODEL_IDS,
  WORD_SCORE_RANGE,
  setUnifiedWordDelay,
  setUnifiedWordScore,
  unifiedLive,
  useRecognition,
  useSigningHint,
  wordCount,
} from "@/features/recognition";
import { useHandTracking } from "@/features/tracking";
import { useMessages } from "@/i18n";
import { SPACE_MODEL_KEY, WORD_DELAY_KEY, WORD_SCORE_KEY } from "@/lib/storageKeys";
import { useSavedNumber } from "@/lib/useSavedNumber";
import type { CommitEvent } from "@/types/recognition";
import { spaceMessages } from "./messages";

/** What can be chosen: the models that read words, the one with the most words first, then the ASL letters. */
const MODELS: readonly string[] = [...WORD_MODEL_IDS, MODEL_IDS.legacyAsl];

/** The model chosen here before, or the one that knows the most words: a note can be about anything. */
function savedModel(): string {
  try {
    const saved = window.localStorage.getItem(SPACE_MODEL_KEY);
    if (saved && MODELS.includes(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return MODELS[0];
}

/** The Studio's own first values for a model that reads one still hand. */
const ONE_HAND_SETTINGS = { minScore: 0.75, holdSeconds: 1.2, repeatWhileHeld: false } as const;

/** The camera beside a note. `onSign` gets each sign, and how many letters written just before were part of it. */
export function SignCamera({ onSign }: { onSign: (event: CommitEvent, strayLetters: number) => void }) {
  const t = useMessages(spaceMessages);
  const tc = useMessages(callMessages);
  const ts = useMessages(studioMessages);
  const modelName = useModelName();
  // A note only opens in the browser, so the saved choice can be read at once and no other model is loaded first.
  const [modelId, setModelId] = useState(savedModel);
  const chooseModel = (id: string) => {
    setModelId(id);
    try {
      window.localStorage.setItem(SPACE_MODEL_KEY, id);
    } catch {
      /* storage unavailable: the choice lasts until the note is closed */
    }
  };
  /** The ASL model reads letters only, from one hand. */
  const readsWords = wordCount(modelId) > 0;
  const { state: st, videoRef, canvasRef, onFrame, updateSettings, startCamera, stop, resume } = useHandTracking();

  // A model that reads words places the hands by the shoulders.
  useEffect(() => updateSettings({ withPose: readsWords }), [updateSettings, readsWords]);

  // The person's own word delay and word score, set in the Studio.
  const [wordDelay] = useSavedNumber(WORD_DELAY_KEY, WORD_DELAY_RANGE);
  const [wordScore] = useSavedNumber(WORD_SCORE_KEY, WORD_SCORE_RANGE);
  useEffect(() => setUnifiedWordDelay(wordDelay), [wordDelay]);
  useEffect(() => setUnifiedWordScore(wordScore), [wordScore]);

  const stray = useRef<StrayLetters | null>(null);
  const onCommit = useCallback(
    (event: CommitEvent) => {
      stray.current ??= new StrayLetters();
      onSign(event, stray.current.before(event, unifiedLive.current?.wordSegmentStart));
    },
    [onSign],
  );
  const recognition = useRecognition({
    subscribe: st.source ? onFrame : null,
    modelId,
    settings: readsWords
      ? { ...UNIFIED_STABILIZER, minScore: Math.min(UNIFIED_STABILIZER.minScore, wordScore), repeatWhileHeld: false }
      : ONE_HAND_SETTINGS,
    onCommit,
  });
  const { reset: resetRecognition } = recognition;
  useEffect(() => {
    if (st.status === "idle") resetRecognition();
  }, [st.status, resetRecognition]);

  const starting = st.status === "requesting_permission" || st.status === "loading_model";
  const running = st.status === "running";
  // The camera stops by itself when its tab is hidden and never restarts on its own.
  const paused = st.status === "paused_hidden";
  const on = st.source !== null && st.status !== "idle";
  const { label, holdProgress } = recognition.state;
  const wordHint = useSigningHint(running && readsWords);
  const hint = readsWords ? wordHint : st.handCount === 0 ? "show_hands" : null;
  const line = recognition.modelStatus === "loading" ? tc.modelLoading : label ? tc.reading : hint ? tc.hints[hint] : "";

  return (
    <section aria-labelledby="space-camera" className="flex min-w-0 flex-col gap-4">
      <Heading as="h2" size="h4" id="space-camera">{t.camera}</Heading>
      <div className="space-view" data-tone="brand">
        <video ref={videoRef} className="absolute inset-0 h-full w-full" playsInline muted />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        {running ? (
          <>
            <p className="space-view-on">{ts.cameraOn}</p>
            <div className="space-view-readout">
              <span className="text-h3 font-bold" aria-hidden="true">{label ?? ""}</span>
              <span role="status" className="text-small">{line}</span>
              <span className="space-view-hold" aria-hidden="true" style={{ transform: `scaleX(${label ? holdProgress : 0})` }} />
            </div>
          </>
        ) : (
          <div className="space-view-cover">
            {starting ? <Spinner size="lg" /> : <Camera aria-hidden="true" className="size-8" />}
            <p role="status" className="text-h4">{starting || paused ? ts.status[st.status] : tc.cameraIdle}</p>
            {!starting && <p className="max-w-[44ch] text-small text-muted">{paused ? tc.cameraPausedHint : readsWords ? tc.cameraIdleHint : t.aslHint}</p>}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {paused ? (
          <Button leadingIcon={<Camera />} onClick={() => void resume()}>{tc.resumeCamera}</Button>
        ) : (
          !on && !starting && <Button leadingIcon={<Camera />} onClick={() => void startCamera()}>{tc.startCamera}</Button>
        )}
        {(on || starting) && <Button variant="secondary" leadingIcon={<Square />} onClick={stop}>{tc.stopCamera}</Button>}
      </div>
      {st.error && <Notice tone="danger" live="assertive" title={ts.status.error}>{ts.errors[st.error.code]}</Notice>}
      {recognition.modelStatus === "error" && (
        <Notice tone="danger" live="assertive" compact actions={<Button size="sm" onClick={recognition.reload}>{ts.reloadModel}</Button>}>{tc.modelError}</Notice>
      )}
      <Select
        label={ts.modelSelect}
        hint={t.modelHint}
        value={modelId}
        options={MODELS.map((id) => ({ value: id, label: modelName(id) }))}
        onChange={(event) => chooseModel(event.target.value)}
      />
      <p className="text-small text-muted">{readsWords ? formatMessage(t.cameraNote, { count: wordCount(modelId) }) : t.aslNote}</p>
    </section>
  );
}
