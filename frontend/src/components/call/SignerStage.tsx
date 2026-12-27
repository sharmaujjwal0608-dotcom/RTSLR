"use client";

import { useEffect } from "react";
import { Camera, Square } from "lucide-react";
import { Button, Notice, Spinner } from "@/components/ui";
import { studioMessages } from "@/components/studio/messages";
import { CALL_SIGN_MODEL_ID, type UseCallSessionResult } from "@/features/call";
import {
  UNIFIED_STABILIZER,
  WORD_DELAY_RANGE,
  WORD_SCORE_RANGE,
  setUnifiedWordDelay,
  setUnifiedWordScore,
  useRecognition,
  useSigningHint,
} from "@/features/recognition";
import { useHandTracking } from "@/features/tracking";
import { useMessages } from "@/i18n";
import { WORD_DELAY_KEY, WORD_SCORE_KEY } from "@/lib/storageKeys";
import { useSavedNumber } from "@/lib/useSavedNumber";
import { callMessages } from "./messages";
import { useCallSigning } from "./useCallSigning";

/** The signer's camera. What it reads goes straight into the conversation. */
export function SignerStage({ call }: { call: UseCallSessionResult }) {
  const t = useMessages(callMessages);
  const ts = useMessages(studioMessages);
  const { state: st, videoRef, canvasRef, onFrame, updateSettings, startCamera, stop, resume } = useHandTracking();
  // The model places the hands by the shoulders.
  useEffect(() => updateSettings({ withPose: true }), [updateSettings]);

  // The person's own word delay and word score, set in the Studio and saved in this browser. Call reads them itself,
  // the way the Studio does, so they apply whether or not the Studio was opened first.
  const [wordDelay] = useSavedNumber(WORD_DELAY_KEY, WORD_DELAY_RANGE);
  const [wordScore] = useSavedNumber(WORD_SCORE_KEY, WORD_SCORE_RANGE);
  useEffect(() => setUnifiedWordDelay(wordDelay), [wordDelay]);
  useEffect(() => setUnifiedWordScore(wordScore), [wordScore]);

  const onCommit = useCallSigning(call.send, call.clears);
  const recognition = useRecognition({
    subscribe: st.source ? onFrame : null,
    modelId: CALL_SIGN_MODEL_ID,
    settings: { ...UNIFIED_STABILIZER, minScore: Math.min(UNIFIED_STABILIZER.minScore, wordScore), repeatWhileHeld: false },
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
  const hint = useSigningHint(running);
  const line =
    recognition.modelStatus === "loading" ? t.modelLoading
    : label ? t.reading
    : hint ? t.hints[hint]
    : "";

  return (
    <>
      <div className="call-view" data-tone="brand">
        <video ref={videoRef} className="absolute inset-0 h-full w-full" playsInline muted />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        {!running && (
          <div className="call-view-cover">
            {starting ? <Spinner size="lg" /> : <Camera aria-hidden="true" className="size-8" />}
            <p role="status" className="text-h4">{starting || paused ? ts.status[st.status] : t.cameraIdle}</p>
            {!starting && <p className="max-w-[44ch] text-small text-muted">{paused ? t.cameraPausedHint : t.cameraIdleHint}</p>}
          </div>
        )}
        {running && (
          <div className="call-view-readout">
            <span className="call-view-label" aria-hidden="true">{label ?? ""}</span>
            <span role="status" className="text-small">{line}</span>
            <span className="call-view-hold" aria-hidden="true" style={{ transform: `scaleX(${label ? holdProgress : 0})` }} />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        {paused ? (
          <Button leadingIcon={<Camera />} onClick={() => void resume()}>{t.resumeCamera}</Button>
        ) : (
          !on && !starting && <Button leadingIcon={<Camera />} onClick={() => void startCamera()}>{t.startCamera}</Button>
        )}
        {(on || starting) && (
          <Button variant="secondary" leadingIcon={<Square />} onClick={stop}>{t.stopCamera}</Button>
        )}
      </div>

      {st.error && <Notice tone="danger" live="assertive" title={ts.status.error}>{ts.errors[st.error.code]}</Notice>}
      {recognition.modelStatus === "error" && (
        <Notice
          tone="danger"
          live="assertive"
          compact
          actions={<Button size="sm" onClick={recognition.reload}>{ts.reloadModel}</Button>}
        >
          {t.modelError}
        </Notice>
      )}
    </>
  );
}
