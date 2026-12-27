"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  copyText,
  exportSessionAsJson,
  exportSessionAsText,
  formatMessage,
  languageMessages,
  useSpeech,
  type UseTranscriptResult,
} from "@/features/language";
import { useMessages } from "@/i18n";

/** From this width the panel stands beside the camera; below it the panel is a sheet and the quick bar shows. */
const WIDE_QUERY = "(min-width: 64rem)";

function subscribeWide(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isWide = () => typeof window.matchMedia !== "function" || window.matchMedia(WIDE_QUERY).matches;
const serverWide = () => true;

/** True on a screen of 1024 px or more. True on the server and while hydrating, so the markup never differs. */
export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribeWide, isWide, serverWide);
}

/**
 * Shows `text`, but keeps each text at least `minMs` on screen, so a line that
 * changes fast can be read and does not flicker. The latest text wins.
 */
/** "1 hand" or "3 hands": the message for exactly one, or the message for any other number. */
export function counted(count: number, one: string, many: string): string {
  return formatMessage(count === 1 ? one : many, { count });
}

export function useSteadyText(text: string, minMs: number): string {
  const [shown, setShown] = useState(text);
  const since = useRef(-Infinity);
  useEffect(() => {
    if (text === shown) return;
    const wait = Math.max(0, minMs - (performance.now() - since.current));
    const timer = setTimeout(() => {
      since.current = performance.now();
      setShown(text);
    }, wait);
    return () => clearTimeout(timer);
  }, [text, shown, minMs]);
  return shown;
}

export type TranscriptOutput = ReturnType<typeof useTranscriptOutput>;

/** Copy, download and speech for the transcript, shared by the transcript block and the quick bar on a phone. */
export function useTranscriptOutput(transcript: UseTranscriptResult) {
  const m = useMessages(languageMessages);
  const speech = useSpeech();
  /** What the last action answered, e.g. "Transcript copied." */
  const [message, setMessage] = useState<string | null>(null);
  const { text, outputLanguage: language, currentSession } = transcript;

  const speak = useCallback(() => {
    const result = speech.speak(text, language);
    if (result.ok || result.reason === "network_consent_required") return; // the consent step is on screen
    setMessage(result.reason === "empty" ? m.speechNothingToSpeak : result.reason === "unsupported" ? m.speechUnsupported : m.speechFailed);
  }, [speech, text, language, m]);

  const copy = useCallback(async () => {
    const result = await copyText(text);
    setMessage(result.ok ? m.copySuccess : result.reason === "empty" ? m.copyEmpty : result.reason === "unsupported" ? m.copyUnsupported : m.copyFailed);
  }, [text, m]);

  const download = useCallback(
    (kind: "txt" | "json") => {
      const session = currentSession();
      if (!session) return setMessage(m.exportEmpty);
      const result = kind === "txt" ? exportSessionAsText(session, { language }) : exportSessionAsJson(session, { language });
      setMessage(result.ok ? formatMessage(m.exportSuccess, { filename: result.filename }) : m.exportFailed);
    },
    [currentSession, language, m],
  );

  return {
    speech,
    message,
    speak,
    copy,
    download,
    /** The voice for this language works online: the person must agree before any text leaves the browser. */
    needsConsent: speech.supported && speech.networkVoice[language] && !speech.networkVoiceAccepted,
    canSpeak: speech.supported && !transcript.isEmpty,
  };
}
