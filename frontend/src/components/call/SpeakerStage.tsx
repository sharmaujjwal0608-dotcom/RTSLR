"use client";

import { useRef, useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { Button, Notice } from "@/components/ui";
import { useSpeechToText, type UseCallSessionResult } from "@/features/call";
import { useSpeech } from "@/features/language";
import { useI18n, useMessages } from "@/i18n";
import { callMessages } from "./messages";

/** How often a sentence that is still being spoken is sent again to the other side. */
const PARTIAL_INTERVAL_MS = 400;

/** The speaker's microphone, and the signer's last message in large letters. */
export function SpeakerStage({ call }: { call: UseCallSessionResult }) {
  const t = useMessages(callMessages);
  const stt = useSpeechToText();
  const { send } = call;

  // Spoken words go straight into the conversation. One message grows while a sentence is being spoken and is
  // replaced by the finished sentence.
  const liveId = useRef<string | null>(null);
  const lastPartialAt = useRef(0);
  const write = (text: string) => send(text, "speech", { id: liveId.current ?? undefined, showWhenNotJoined: true });
  const start = () => {
    liveId.current = null;
    void stt.start({
      onPartial: (text) => {
        const now = Date.now();
        if (!text || now - lastPartialAt.current < PARTIAL_INTERVAL_MS) return;
        lastPartialAt.current = now;
        liveId.current = write(text) ?? liveId.current;
      },
      onFinal: (text) => {
        write(text);
        liveId.current = null;
        lastPartialAt.current = 0;
      },
    });
  };

  const listening = stt.status === "listening";
  const busy = stt.status === "loading_model" || stt.status === "requesting_microphone";

  return (
    <>
      <LastSigned call={call} />

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <div className="flex flex-wrap items-center gap-3">
          {listening || busy ? (
            <Button leadingIcon={<MicOff />} onClick={stt.stop}>{t.stopListening}</Button>
          ) : (
            <Button leadingIcon={<Mic />} onClick={start}>{t.startListening}</Button>
          )}
          <span role="status" className="text-small text-muted">{t.sttStatus[stt.status]}</span>
        </div>
        {(listening || stt.partial) && (
          <p className="min-h-[3.5rem] text-body text-ink [overflow-wrap:anywhere]">
            {stt.partial || <span className="text-muted">{t.sttWaiting}</span>}
          </p>
        )}
        {stt.error && <Notice tone="danger" live="assertive" compact>{t.sttErrors[stt.error]}</Notice>}
        {!listening && <p className="text-caption text-muted">{t.sttNote}</p>}
      </div>
    </>
  );
}

function LastSigned({ call }: { call: UseCallSessionResult }) {
  const t = useMessages(callMessages);
  const { locale } = useI18n();
  const speech = useSpeech();
  const [problem, setProblem] = useState<"consent" | "unsupported" | "failed" | null>(null);
  const last = call.captions.findLast((caption) => caption.from === "signer") ?? null;

  const read = () => {
    if (!last) return;
    const result = speech.speak(last.text, locale);
    setProblem(
      result.ok ? null
      : result.reason === "network_consent_required" ? "consent"
      : result.reason === "unsupported" ? "unsupported"
      : "failed",
    );
  };

  return (
    <div className="flex flex-col items-start gap-4">
      <div className="call-view call-view-text" data-tone="brand">
        <p className="text-small text-muted">{t.lastSigned}</p>
        {/* Not a live region: the conversation announces the same message. */}
        <p className="call-last">{last ? last.text : <span className="text-muted">{t.lastSignedNone}</span>}</p>
        <Button variant="secondary" size="sm" className="mt-auto self-start" leadingIcon={<Volume2 />} disabled={!last} onClick={read}>{t.readAloud}</Button>
      </div>
      {problem === "consent" && (
        <Notice
          tone="warning"
          live="polite"
          title={t.networkVoiceTitle}
          actions={
            <>
              <Button
                size="sm"
                onClick={() => {
                  speech.acceptNetworkVoice();
                  read();
                }}
              >
                {t.networkVoiceAccept}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setProblem(null)}>{t.cancel}</Button>
            </>
          }
        >
          {t.networkVoice}
        </Notice>
      )}
      {(problem === "unsupported" || problem === "failed") && (
        <Notice tone="danger" live="polite" compact>
          {problem === "unsupported" ? t.readAloudUnsupported : t.readAloudFailed}
        </Notice>
      )}
    </div>
  );
}
