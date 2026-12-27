"use client";

import { useEffect, useRef } from "react";
import { Camera, FlipHorizontal2, Lock, Play, Square } from "lucide-react";
import { Button, IconButton, Spinner } from "@/components/ui";
import { callMessages } from "@/components/call/messages";
import { formatMessage } from "@/features/language";
import { useSigningHint } from "@/features/recognition";
import { HINT_MIN_MS } from "@/features/recognition/coaching";
import { useMessages } from "@/i18n";
import { studioMessages } from "./messages";
import { counted, useSteadyText } from "./studioHooks";
import { isUnified, needsBody, type Studio } from "./useStudio";

export interface StudioStageProps {
  studio: Studio;
  /** Wide: buttons in a row above the picture and the sign in a strip under it. Phone: both lie on the picture, and Stop is in the quick bar. */
  wide: boolean;
  /** Puts the cursor in the transcript: the way on when the camera cannot be used. */
  onTypeInstead: () => void;
}

/**
 * The stage: the camera picture with the hand points over it, one line that says what to do next, and the letter or
 * word being read with how far it has been held. Before the camera runs it shows how to sit and the two ways to start.
 *
 * The video and the canvas are always the same two elements in the same box: the tracker holds on to them.
 */
export function StudioStage({ studio, wide, onTypeInstead }: StudioStageProps) {
  const t = useMessages(studioMessages);
  const hints = useMessages(callMessages).hints;
  const { st, videoRef, canvasRef, recognition, modelId, commitSettings, isRunning, isSim, cameraPending } = studio;
  const { openSimulator, flip, simPose, simTwoHands } = studio;

  const paused = st.status === "paused_hidden";
  const state = isRunning ? "running" : cameraPending ? "starting" : paused ? "paused" : st.error ? "failed" : "idle";
  const { label, phase, holdProgress } = recognition.state;
  const hint = useSigningHint(isRunning && !isSim && isUnified(modelId));

  let next = "";
  if (isRunning) {
    if (isSim && needsBody(modelId)) next = t.needsCamera;
    else if (recognition.modelStatus === "loading") next = t.modelLoading;
    else if (recognition.modelStatus !== "ready") next = "";
    else if (label) next = t.phase[phase === "idle" ? "holding" : phase];
    else if (isUnified(modelId)) next = hint ? hints[hint] : "";
    else next = st.handCount === 0 ? hints.show_hands : t.phase.idle;
  }
  const line = useSteadyText(next, HINT_MIN_MS);

  const seconds = commitSettings.holdSeconds.toFixed(1);

  /*
   * A press on Start, Stop, Try again or Resume takes that button away. Focus then goes to the control that took its
   * place (marked data-studio-focus), or to the stage itself, so that it is not thrown back to the top of the page.
   * Only after a press made here: a start from the quick bar, a link or a hidden tab never moves focus.
   */
  const stageRef = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const flipped = useRef(false);
  const press = <Result,>(action: () => Result) => () => {
    pressed.current = true;
    return action();
  };
  useEffect(() => {
    if (!pressed.current) return;
    if (state !== "starting") pressed.current = false;
    const stage = stageRef.current;
    const active = document.activeElement;
    if (!stage) return;
    const back = flipped.current ? stage.querySelector<HTMLElement>("[data-studio-flip]") : null;
    // Stop held the focus while Flip was away: it goes back to Flip, unless the person has moved on themself.
    const waiting = back !== null && active !== null && stage.contains(active);
    if (active && active !== document.body && active.isConnected && !waiting) return;
    (back ?? stage.querySelector<HTMLElement>("[data-studio-focus]") ?? stage).focus({ preventScroll: true });
    if (state !== "starting") flipped.current = false;
  }, [state]);

  const startCamera = press(() => void studio.startCamera());
  const startSimulator = press(() => openSimulator({ pose: simPose, twoHands: simTwoHands }));
  const stop = press(studio.stop);
  // The camera starts again after a flip, which takes this button away for a moment.
  const flipCamera = () => {
    pressed.current = true;
    flipped.current = true;
    void flip();
  };
  const resume = press(() => void studio.resume());

  const start = (
    <>
      <Button data-studio-focus variant="accent" leadingIcon={<Camera />} onClick={startCamera}>{state === "failed" ? t.retry : t.startCamera}</Button>
      {state === "failed" && <Button variant="secondary" onClick={onTypeInstead}>{t.typeInstead}</Button>}
      <Button variant={state === "failed" ? "ghost" : "secondary"} leadingIcon={<Play />} onClick={startSimulator}>{t.openSimulator}</Button>
    </>
  );
  const resumeButton = <Button data-studio-focus variant="accent" leadingIcon={<Camera />} onClick={resume}>{t.resume}</Button>;
  const canStart = state === "idle" || state === "failed";
  /* One message at a time. The element stays, so each new message is announced, politely. */
  const message = <p role="status" className="studio-line text-lead">{isRunning ? line : ""}</p>;

  return (
    <div ref={stageRef} className="studio-stage" data-state={state} role="group" aria-label={t.stageView} tabIndex={-1}>
      {wide && (
        <div className="studio-actions">
          {canStart && start}
          {paused && resumeButton}
          {!canStart && (
            <Button data-studio-focus={!paused || undefined} variant="secondary" leadingIcon={<Square />} onClick={stop}>{isSim ? t.stopSimulator : t.stopCamera}</Button>
          )}
          {isRunning && st.canFlip && (
            <Button data-studio-flip variant="secondary" leadingIcon={<FlipHorizontal2 />} onClick={flipCamera}>{t.flip}</Button>
          )}
          <p className="studio-state text-caption text-muted">
            <strong>{t.status[st.status]}</strong>
            {isRunning && <span className="studio-readouts"> · {counted(st.handCount, t.handsOne, t.handsMany)} · {st.fps} {t.fps}</span>}
          </p>
        </div>
      )}

      <div className="studio-frame" data-tone="brand">
        <div className="studio-view">
          <video ref={videoRef} className="absolute inset-0 h-full w-full" playsInline muted />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        </div>

        {!isRunning && (
          <div className="studio-cover">
            {cameraPending && <Spinner size="lg" />}
            {wide && state === "idle" && (
              <>
                <span className="studio-camera-icon" aria-hidden="true"><Camera /></span>
                <p className="text-h3 text-ink">{t.idleTitle}</p>
              </>
            )}
            {/* Always here while the cover is, so a screen reader hears the step change. */}
            <p role="status" className="studio-cover-status text-h4">
              {cameraPending ? t.steps[st.status as keyof typeof t.steps] : paused ? t.pausedHidden : ""}
            </p>

            {state === "failed" && st.error && (
              <p role="alert" className="max-w-[46ch] text-body text-ink">{t.errors[st.error.code]}</p>
            )}

            {state === "idle" && (
              <ul aria-label={t.beforeTitle} className="studio-before text-small text-ink">
                <li>{needsBody(modelId) ? t.distanceBody : t.distanceHands}</li>
                <li>{t.light}</li>
                <li>{formatMessage(isUnified(modelId) ? t.holdUnified : t.holdOther, { seconds })}</li>
              </ul>
            )}

            {!wide && (canStart || paused) && (
              <div className="flex flex-wrap justify-center gap-3">{canStart ? start : resumeButton}</div>
            )}

            {!wide && state === "idle" && (
              <p className="flex items-start justify-center gap-2 text-caption text-muted">
                <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                {t.privacy}
              </p>
            )}
          </div>
        )}

        {isRunning && (
          <div className="studio-top">
            <p className="studio-chip text-caption" data-live={st.cameraLive || undefined}>
              {isSim ? t.simulatorLabel : t.cameraOn}
            </p>
            {!wide && st.canFlip && (
              <div className="studio-top-actions">
                <IconButton data-studio-flip label={t.flip} variant="secondary" size="sm" onClick={flipCamera}>
                  <FlipHorizontal2 />
                </IconButton>
              </div>
            )}
          </div>
        )}
        {!wide && message}

        {!wide && isRunning && label && (
          <div className="studio-readout" aria-hidden="true">
            <svg viewBox="0 0 40 40" className="studio-ring">
              <circle cx="20" cy="20" r="17" />
              <circle cx="20" cy="20" r="17" pathLength="1" className="studio-ring-fill" style={{ strokeDashoffset: 1 - holdProgress }} />
            </svg>
            <span className="studio-readout-label" data-added={phase === "committed" || undefined}>{label}</span>
          </div>
        )}
      </div>

      {/* The strip under the picture: what is being read, what to do next, and how far the hold is. */}
      {wide && (
        <div className="studio-detected" data-on={isRunning || undefined}>
          <span className="studio-detected-sign" data-added={phase === "committed" || undefined} aria-hidden="true">{label ?? "–"}</span>
          <div className="min-w-0 flex-1">
            <p className="text-caption text-muted" aria-hidden="true">{label ? t.detected : t.detectedNone}</p>
            {message}
            <span className="studio-hold" aria-hidden="true"><span style={{ transform: `scaleX(${label ? holdProgress : 0})` }} /></span>
          </div>
        </div>
      )}
    </div>
  );
}
