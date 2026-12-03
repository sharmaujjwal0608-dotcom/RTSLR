"use client";

/**
 * Accessible Call screen (skeleton). See src/features/call/README.md for what
 * is real and what is a stand-in.
 */

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, Mic, MicOff, Play, Send, Square, Volume2 } from "lucide-react";
import { Badge, Button, Card, Container, Heading, Input, Notice, type Tone } from "@/components/ui";
import { useI18n, useMessages } from "@/i18n";
import {
  CALL_SIGN_MODEL_ID,
  MAX_CAPTION_LENGTH,
  MAX_ROOM_LENGTH,
  EMPTY_SIGNING,
  nextSigning,
  normalizeRoom,
  stagesFor,
  useCallSession,
  useSpeechToText,
  type CallRole,
  type CaptionSource,
  type PipelineDirection,
  type SigningState,
  type StageStatus,
  type UseCallSessionResult,
} from "@/features/call";
import { useHandTracking } from "@/features/tracking";
import { resolveDefaultModel, useRecognition } from "@/features/recognition";
import { useSpeech } from "@/features/language";
import type { CommitEvent } from "@/types/recognition";
import { studioMessages } from "@/components/studio/messages";
import "@/components/studio/studio.css";
import { callMessages } from "./messages";

const ROLES: readonly CallRole[] = ["signer", "speaker"];

const STAGE_TONE: Record<StageStatus, Tone> = {
  ready: "success",
  skeleton: "warning",
  not_built: "neutral",
};

export function CallClient() {
  const t = useMessages(callMessages);
  const [role, setRole] = useState<CallRole>("signer");
  const [roomInput, setRoomInput] = useState("");
  const call = useCallSession({ role });
  const joined = call.room !== null;

  const [roomError, setRoomError] = useState(false);

  const onJoin = (event: FormEvent) => {
    event.preventDefault();
    // A code with no letters or digits (after clean-up) cannot be joined: say so.
    setRoomError(!call.join(roomInput) && normalizeRoom(roomInput) === "");
  };

  const statusText = !joined ? t.notJoined : call.peerPresent ? t.connected : t.waiting;

  return (
    <Container size="wide" className="flex flex-col gap-6 py-8 lg:py-10">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Heading size="h1">{t.title}</Heading>
          <Badge tone="warning">{t.preview}</Badge>
        </div>
        <p className="max-w-[70ch] text-body text-muted">{t.lead}</p>
        <Notice tone="warning" title={t.honestTitle}>
          {t.honest}
        </Notice>
      </div>

      <Card variant="outline" padding="sm" className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2" disabled={joined}>
          <legend className="mb-2 text-small font-semibold text-ink">{t.roleLabel}</legend>
          <div className="flex flex-wrap gap-3">
            {ROLES.map((r) => (
              <Button
                key={r}
                variant={role === r ? "primary" : "secondary"}
                aria-pressed={role === r}
                disabled={joined}
                onClick={() => setRole(r)}
              >
                {t.roles[r]}
              </Button>
            ))}
          </div>
        </fieldset>

        <form onSubmit={onJoin} className="flex flex-wrap items-end gap-3">
          <Input
            label={t.roomLabel}
            hint={t.roomHint}
            error={roomError ? t.roomInvalid : undefined}
            placeholder={t.roomPlaceholder}
            value={roomInput}
            maxLength={MAX_ROOM_LENGTH}
            autoComplete="off"
            disabled={joined}
            onChange={(e) => {
              setRoomInput(e.target.value);
              setRoomError(false);
            }}
            className="min-w-[16rem] flex-1"
          />
          {joined ? (
            <Button type="button" variant="secondary" onClick={call.leave}>
              {t.leave}
            </Button>
          ) : (
            <Button type="submit" variant="primary" disabled={roomInput.trim().length === 0}>
              {t.join}
            </Button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2 text-small">
          <Badge tone={joined && call.peerPresent ? "success" : "neutral"}>
            <span role="status">{statusText}</span>
          </Badge>
          {joined && <span className="font-mono text-caption text-muted">{call.room}</span>}
          <span className="text-caption text-muted">{t.sameDeviceOnly}</span>
        </div>
        {call.status === "unsupported" && (
          <Notice tone="danger" compact live="assertive">
            {t.unsupported}
          </Notice>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          {role === "signer" ? <SignerStage call={call} /> : <SpeakerStage call={call} />}
        </section>
        <section className="min-w-0 lg:col-span-5">
          <Conversation call={call} role={role} />
        </section>
      </div>

      <PipelinePanel />
    </Container>
  );
}

/* ------------------------------------------------------------------ */
/* Signer: camera → landmarks → sign model → spelled text → caption      */
/* ------------------------------------------------------------------ */

function SignerStage({ call }: { call: UseCallSessionResult }) {
  const t = useMessages(callMessages);
  const ts = useMessages(studioMessages);
  const { state: st, videoRef, canvasRef, onFrame, startCamera, startSimulator, stop, resume } = useHandTracking({
    simulatorBadge: ts.simulatorLabel,
  });

  // Same rule as the Studio: the validated ISL model when one exists,
  // otherwise the bundled experimental ISL alphabet model.
  const [modelId, setModelId] = useState<string>(CALL_SIGN_MODEL_ID);
  useEffect(() => {
    let cancelled = false;
    void resolveDefaultModel().then((resolved) => {
      if (!cancelled) setModelId(resolved.modelId);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Every recognised sign goes straight into the conversation. Signs that
  // follow each other closely grow one message; a pause starts a new word, a
  // longer pause a new message. Outside a call it shows on this screen only.
  const { send } = call;
  const signingRef = useRef<SigningState>(EMPTY_SIGNING);
  const onCommit = useCallback(
    (event: CommitEvent) => {
      const next = nextSigning(signingRef.current, event.label, Date.now());
      const id = send(next.text, "sign", { id: next.id ?? undefined, showWhenNotJoined: true });
      signingRef.current = id ? { ...next, id } : EMPTY_SIGNING;
    },
    [send],
  );

  const recognition = useRecognition({
    subscribe: st.source ? onFrame : null,
    modelId,
    onCommit,
  });
  const { reset: resetRecognition } = recognition;
  useEffect(() => {
    if (st.status === "idle") resetRecognition();
  }, [st.status, resetRecognition]);

  const cameraPending = st.status === "requesting_permission" || st.status === "loading_model";
  const hasSource = st.source !== null && st.status !== "idle";
  const isRunning = st.status === "running";
  // The camera stops by itself when its tab is hidden and never restarts on its own.
  const isPaused = st.status === "paused_hidden";
  const holdPct = Math.round(recognition.state.holdProgress * 100);

  const info = recognition.modelInfo;
  const usingIsl = info?.signLanguage === "ISL";
  const modelText =
    recognition.modelStatus === "loading"
      ? t.modelLoading
      : recognition.modelStatus === "error"
        ? t.modelError
        : usingIsl
          ? info.validated
            ? t.modelIsl
            : t.modelIslExperimental
          : t.modelAsl;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Heading size="h3" as="h2">{t.signerTitle}</Heading>
        <p className="text-small text-muted">{t.signerBody}</p>
      </div>

      <div className="studio-viewfinder relative aspect-[4/3] w-full overflow-hidden rounded-panel bg-ink sm:aspect-video">
        <video ref={videoRef} className="absolute inset-0 h-full w-full" playsInline muted />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        {(!hasSource || cameraPending || isPaused) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-on-ink">
            <span className="studio-camera-icon"><Camera aria-hidden="true" className="size-7" /></span>
            <p className="text-h3 font-bold">{cameraPending || isPaused ? ts.status[st.status] : t.cameraIdle}</p>
            {isPaused && <p className="max-w-[40ch] text-small opacity-90">{ts.pausedHidden}</p>}
          </div>
        )}
        {st.source === "simulator" && (
          <p className="absolute left-3 top-3 rounded-control bg-warning-soft px-3 py-1 text-caption font-semibold text-warning-ink">
            {ts.simulatorLabel}
          </p>
        )}
        {isRunning && (
          <div className="absolute bottom-3 left-3 rounded-card bg-surface/95 px-4 py-3 shadow-soft">
            <p className="text-caption font-semibold text-muted">
              {recognition.state.label ? ts.phase[recognition.state.phase] : st.handCount === 0 ? ts.noHands : ts.phase.idle}
            </p>
            <p className="font-mono text-h2 leading-none text-ink">{recognition.state.label ?? "—"}</p>
            <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-control bg-line" aria-hidden="true">
              <div className="h-full bg-success transition-[width] duration-100" style={{ width: `${holdPct}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {!hasSource && !cameraPending ? (
          <>
            <Button variant="primary" leadingIcon={<Camera />} onClick={() => void startCamera()}>
              {t.startCamera}
            </Button>
            <Button variant="secondary" leadingIcon={<Play />} onClick={() => startSimulator({ pose: "A" })}>
              {ts.openSimulator}
            </Button>
          </>
        ) : (
          <Button variant="primary" leadingIcon={<Square />} onClick={stop}>
            {t.stopCamera}
          </Button>
        )}
        {isPaused && (
          <Button variant="accent" onClick={() => void resume()}>
            {ts.resume}
          </Button>
        )}
        <div className="studio-readouts text-caption text-muted">
          <span role="status">{ts.status[st.status]}</span>
          {isRunning && <span>{st.handCount} {ts.hands} · {st.fps} {ts.fps}</span>}
        </div>
      </div>

      {isPaused && (
        <Notice tone="warning" live="polite">
          {t.pausedTip}
        </Notice>
      )}

      {st.error && (
        <Notice tone="danger" live="assertive" title={ts.status.error}>
          {ts.errors[st.error.code]}
        </Notice>
      )}

      <Notice tone={usingIsl ? "success" : "warning"} title={info?.name ?? t.signModel}>
        {modelText}
      </Notice>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Speaker: offline speech-to-text, read incoming captions aloud        */
/* ------------------------------------------------------------------ */

/** How often a sentence that is still being spoken is re-sent to the other side. */
const PARTIAL_INTERVAL_MS = 400;

function SpeakerStage({ call }: { call: UseCallSessionResult }) {
  const t = useMessages(callMessages);
  const { locale } = useI18n();
  const speech = useSpeech();
  const stt = useSpeechToText();
  const [speakFailed, setSpeakFailed] = useState(false);

  // Spoken words go straight into the conversation. One caption grows while a
  // sentence is being spoken and is replaced by the finished sentence.
  const { send } = call;
  const liveIdRef = useRef<string | null>(null);
  const lastPartialAtRef = useRef(0);
  const startListening = () => {
    liveIdRef.current = null;
    stt.start({
      onPartial: (text) => {
        const now = Date.now();
        if (!text || now - lastPartialAtRef.current < PARTIAL_INTERVAL_MS) return;
        lastPartialAtRef.current = now;
        const id = send(text, "speech", { id: liveIdRef.current ?? undefined, showWhenNotJoined: true });
        if (id) liveIdRef.current = id;
      },
      onFinal: (text) => {
        send(text, "speech", { id: liveIdRef.current ?? undefined, showWhenNotJoined: true });
        liveIdRef.current = null;
        lastPartialAtRef.current = 0;
      },
    });
  };

  const sttBusy = stt.status === "loading_model" || stt.status === "requesting_microphone";
  const listening = stt.status === "listening";

  const lastFromSigner = [...call.captions].reverse().find((c) => c.from === "signer") ?? null;

  const readAloud = () => {
    if (!lastFromSigner) return;
    const result = speech.speak(lastFromSigner.text, locale);
    setSpeakFailed(!result.ok);
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <Heading size="h3" as="h2">{t.speakerTitle}</Heading>
        <p className="text-small text-muted">{t.sttBody}</p>
      </div>

      <Card variant="outline" padding="sm" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {listening || sttBusy ? (
            <Button variant="primary" leadingIcon={<MicOff />} onClick={stt.stop}>
              {t.stopListening}
            </Button>
          ) : (
            <Button variant="primary" leadingIcon={<Mic />} onClick={startListening}>
              {t.startListening}
            </Button>
          )}
          <Badge tone={listening ? "success" : "neutral"}>
            <span role="status">{t.sttStatus[stt.status]}</span>
          </Badge>
        </div>
        <p className="min-h-[3rem] text-body text-ink [overflow-wrap:anywhere]" aria-live="off">
          {stt.partial ? (
            stt.partial
          ) : (
            <span className="text-muted">{listening ? t.sttWaiting : t.sttIdle}</span>
          )}
        </p>
        {stt.error && (
          <Notice tone="danger" live="assertive" compact>
            {t.sttErrors[stt.error]}
          </Notice>
        )}
        <p className="text-caption text-muted">{t.sttNote}</p>
      </Card>

      <Card variant="sunken" padding="sm" className="flex flex-col gap-3">
        <p className="text-caption font-semibold text-muted">{t.roleNames.signer}</p>
        <p className="min-h-[4.5rem] text-h3 font-semibold text-ink" aria-live="polite">
          {lastFromSigner ? lastFromSigner.text : <span className="text-muted">{t.readAloudNothing}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            leadingIcon={<Volume2 />}
            disabled={!lastFromSigner || (speech.ready && !speech.supported)}
            onClick={readAloud}
          >
            {t.readAloud}
          </Button>
          {speakFailed && <span role="status" className="text-caption text-danger-ink">{t.readAloudFailed}</span>}
        </div>
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Conversation: captions from both sides + typed fallback              */
/* ------------------------------------------------------------------ */

const SOURCE_TONE: Record<CaptionSource, Tone> = { sign: "success", speech: "info", typed: "neutral" };

function Conversation({ call, role }: { call: UseCallSessionResult; role: CallRole }) {
  const t = useMessages(callMessages);
  const [draft, setDraft] = useState("");
  const joined = call.room !== null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (call.send(draft, "typed")) setDraft("");
  };

  // Keep the newest line in view, including a signed message that is still growing.
  const logRef = useRef<HTMLOListElement>(null);
  const last = call.captions[call.captions.length - 1];
  const lastKey = last ? `${last.id}:${last.text.length}` : "";
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [lastKey]);

  return (
    <Card variant="outline" padding="sm" className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading size="h3" as="h2">{t.conversation}</Heading>
        {call.captions.length > 0 && (
          <Button variant="ghost" size="sm" onClick={call.clearCaptions}>
            {t.clear}
          </Button>
        )}
      </div>

      <ol
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label={t.conversation}
        className="flex max-h-[26rem] min-h-[10rem] flex-col gap-3 overflow-y-auto"
      >
        {call.captions.length === 0 && <li className="text-small text-muted">{t.empty}</li>}
        {call.captions.map((caption) => {
          const mine = caption.from === role;
          return (
            <li
              key={caption.id}
              className={`flex max-w-[90%] flex-col gap-1 rounded-card px-4 py-3 ${
                mine ? "self-end bg-background-secondary" : "self-start border border-line bg-surface"
              }`}
            >
              <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
                <span className="font-semibold">{mine ? t.you : t.roleNames[caption.from]}</span>
                <Badge tone={SOURCE_TONE[caption.source]} plain>{t.sources[caption.source]}</Badge>
              </span>
              <span className="text-body text-ink [overflow-wrap:anywhere]">{caption.text}</span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col gap-2">
        <p className="text-caption font-semibold text-muted">{t.quickLabel}</p>
        <div className="flex flex-wrap gap-2">
          {t.quick[role].map((phrase) => (
            <Button key={phrase} variant="secondary" size="sm" disabled={!joined} onClick={() => call.send(phrase, "typed")}>
              {phrase}
            </Button>
          ))}
        </div>
      </div>

      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <Input
          label={t.composerLabel}
          hint={joined ? undefined : t.joinFirst}
          placeholder={t.composerPlaceholder}
          value={draft}
          maxLength={MAX_CAPTION_LENGTH}
          autoComplete="off"
          disabled={!joined}
          onChange={(e) => setDraft(e.target.value)}
          className="min-w-[12rem] flex-1"
        />
        <Button type="submit" variant="primary" leadingIcon={<Send />} disabled={!joined || draft.trim().length === 0}>
          {t.send}
        </Button>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline: the stages and their honest status                         */
/* ------------------------------------------------------------------ */

function PipelinePanel() {
  const t = useMessages(callMessages);
  const directions: { id: PipelineDirection; label: string }[] = [
    { id: "sign_to_speech", label: t.directionSign },
    { id: "speech_to_text", label: t.directionSpeech },
  ];

  return (
    <Card variant="sunken" padding="sm" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Heading size="h3" as="h2">{t.pipelineTitle}</Heading>
        <p className="text-small text-muted">{t.pipelineLead}</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {directions.map((direction) => (
          <div key={direction.id} className="flex flex-col gap-3">
            <p className="text-small font-semibold text-ink">{direction.label}</p>
            <ol className="flex flex-col gap-2">
              {stagesFor(direction.id).map((stage, index) => (
                <li
                  key={stage.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-2"
                >
                  <span className="text-small text-ink">
                    <span className="mr-2 font-mono text-caption text-muted">{index + 1}</span>
                    {t.stages[stage.id]}
                  </span>
                  <Badge tone={STAGE_TONE[stage.status]}>{t.stageStatus[stage.status]}</Badge>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Card>
  );
}
