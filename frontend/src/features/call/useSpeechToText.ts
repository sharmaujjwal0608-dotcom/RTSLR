"use client";

/**
 * React binding for offline speech-to-text. The microphone is released when
 * the component unmounts and when the tab is hidden, the same rule the camera
 * follows. It never restarts by itself.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_STT_LANGUAGE,
  SpeechToTextController,
  type SttDeps,
  type SttHandlers,
  type SttLanguage,
  type SttSnapshot,
} from "./speechToText";

const SERVER_SNAPSHOT: SttSnapshot = { status: "idle", error: null, partial: "", language: DEFAULT_STT_LANGUAGE };
const getServerSnapshot = () => SERVER_SNAPSHOT;

export type UseSpeechToTextResult = SttSnapshot & {
  /** Call from a click. */
  start: (handlers: SttHandlers, language?: SttLanguage) => void;
  stop: () => void;
};

export function useSpeechToText(deps?: SttDeps): UseSpeechToTextResult {
  const [controller] = useState(() => new SpeechToTextController(deps));
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, getServerSnapshot);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") controller.stop();
    };
    const onPageHide = () => controller.stop();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
      controller.dispose();
    };
  }, [controller]);

  const start = useCallback(
    (handlers: SttHandlers, language?: SttLanguage) => {
      void controller.start(handlers, language);
    },
    [controller],
  );
  const stop = useCallback(() => controller.stop(), [controller]);

  return { ...snapshot, start, stop };
}
