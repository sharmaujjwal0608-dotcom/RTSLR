"use client";

import { Camera, Delete, Space, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui";
import { languageMessages } from "@/features/language";
import { useMessages } from "@/i18n";
import { studioMessages } from "./messages";
import type { TranscriptOutput } from "./studioHooks";
import type { Studio } from "./useStudio";

/** Phone only: the four things done most while signing, within reach of a thumb at the bottom of the screen. */
export function StudioBar({ studio, output }: { studio: Studio; output: TranscriptOutput }) {
  const t = useMessages(studioMessages);
  const m = useMessages(languageMessages);
  const { st, transcript, hasSource, isSim, cameraPending, startCamera, stop, resume } = studio;
  const paused = st.status === "paused_hidden";
  const on = hasSource || cameraPending;

  return (
    <div role="toolbar" aria-label={t.barLabel} className="studio-bar">
      {paused ? (
        <Button variant="accent" fullWidth leadingIcon={<Camera />} aria-label={t.resume} onClick={() => void resume()}>{t.barResume}</Button>
      ) : on ? (
        <Button variant="secondary" fullWidth leadingIcon={<Square />} aria-label={isSim ? t.stopSimulator : t.stopCamera} onClick={stop}>{t.barStop}</Button>
      ) : (
        <Button variant="accent" fullWidth leadingIcon={<Camera />} aria-label={t.startCamera} onClick={() => void startCamera()}>{t.barStart}</Button>
      )}
      <Button variant="secondary" fullWidth leadingIcon={<Space />} onClick={transcript.insertSpace}>{m.insertSpace}</Button>
      <Button variant="secondary" fullWidth leadingIcon={<Delete />} disabled={transcript.isEmpty} onClick={transcript.backspace}>{m.backspace}</Button>
      <Button variant="secondary" fullWidth leadingIcon={<Volume2 />} disabled={!output.canSpeak} onClick={output.speak}>{m.speak}</Button>
    </div>
  );
}
