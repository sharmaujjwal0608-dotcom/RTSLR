"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Clipboard, CornerDownLeft, Delete, Download, Pause, Play, Space, Square, Undo2, Volume2 } from "lucide-react";
import { Button, Disclosure, IconButton, Notice, SegmentedControl, Slider } from "@/components/ui";
import { useMessages } from "@/i18n";
import { formatMessage, languageMessages, type OutputLanguage, type UseTranscriptResult } from "@/features/language";
import { studioMessages } from "./messages";
import { counted, type TranscriptOutput } from "./studioHooks";

export interface TranscriptPanelProps {
  transcript: UseTranscriptResult;
  output: TranscriptOutput;
  /** Phone: Space, Delete last and Speak are in the quick bar, so they are left out here. */
  compact?: boolean;
  /** The text box, so that "Type instead" can put the cursor in it. */
  textRef?: RefObject<HTMLTextAreaElement | null>;
}

/** What was read, large and editable, with the actions used while signing. It sits on the stage, under the camera. */
export function TranscriptPanel({ transcript, output, compact = false, textRef }: TranscriptPanelProps) {
  const m = useMessages(languageMessages);
  const t = useMessages(studioMessages);
  const { speech } = output;
  const id = useId();
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const boxRef = textRef ?? ownRef;

  // A new sign is added at the end: keep the end in view unless the person is editing.
  const { text } = transcript;
  useEffect(() => {
    const box = boxRef.current;
    if (box && document.activeElement !== box) box.scrollTop = box.scrollHeight;
  }, [text, boxRef]);

  const [cleared, setCleared] = useState(false);
  if (cleared && !transcript.isEmpty) setCleared(false);
  const clearRef = useRef<HTMLButtonElement>(null);
  const undoClearRef = useRef<HTMLButtonElement>(null);
  // Each press takes its own button away (Clear is switched off, "Undo clear" leaves), so focus goes to the other.
  const clear = () => {
    flushSync(() => {
      transcript.clear();
      setCleared(true);
    });
    undoClearRef.current?.focus();
  };
  const undoClear = () => {
    flushSync(() => {
      transcript.undo();
      setCleared(false);
    });
    clearRef.current?.focus();
  };

  // Stop switches itself off, and on a phone the whole group leaves: focus moves on first.
  const speakRef = useRef<HTMLButtonElement>(null);
  const stopSpeaking = () => {
    (compact ? clearRef : speakRef).current?.focus();
    speech.stop();
  };

  const speaking = speech.state === "speaking" || speech.state === "paused";

  return (
    <div className="studio-transcript">
      <label htmlFor={id} className="sr-only">{m.transcriptLabel}</label>
      <textarea
        ref={boxRef}
        id={id}
        {...transcript.textareaProps}
        rows={2}
        placeholder={m.transcriptPlaceholder}
        className="studio-transcript-text text-readout"
      />

      <div className="studio-transcript-tools">
        {!compact && (
          <>
            <Button variant="secondary" size="sm" leadingIcon={<Space />} onClick={transcript.insertSpace}>{m.insertSpace}</Button>
            <Button variant="secondary" size="sm" leadingIcon={<Delete />} onClick={transcript.backspace} disabled={transcript.isEmpty}>{m.backspace}</Button>
          </>
        )}
        <Button variant="secondary" size="sm" leadingIcon={<Undo2 />} onClick={transcript.undo} disabled={!transcript.canUndo}>{m.undo}</Button>
        <Button ref={clearRef} variant="ghost" size="sm" onClick={clear} disabled={transcript.isEmpty}>{m.clear}</Button>
        <div className="studio-output">
        <Button variant="secondary" size="sm" leadingIcon={<Clipboard />} disabled={!text.trim()} onClick={() => void output.copy()}>{m.copy}</Button>
        <IconButton label={m.exportText} variant="secondary" size="sm" tooltip disabled={transcript.isEmpty} onClick={() => output.download("txt")}>
          <Download />
        </IconButton>
        {/* One group that never breaks apart. Stop is always there (off until something is spoken), so nothing jumps. */}
        {(!compact || speaking) && (
          <span className="studio-speak">
            {speech.state === "speaking" ? (
              <Button variant="secondary" size="sm" leadingIcon={<Pause />} ref={speakRef} onClick={speech.pause}>{m.pause}</Button>
            ) : speech.state === "paused" ? (
              <Button variant="secondary" size="sm" leadingIcon={<Play />} ref={speakRef} onClick={speech.resume}>{m.resume}</Button>
            ) : (
              <Button variant="secondary" size="sm" leadingIcon={<Volume2 />} ref={speakRef} onClick={output.speak} disabled={!output.canSpeak}>{m.speak}</Button>
            )}
            <IconButton label={t.stopSpeaking} variant="secondary" size="sm" tooltip disabled={!speaking} onClick={stopSpeaking}>
              <Square />
            </IconButton>
          </span>
        )}
        </div>
      </div>

      <div role="status" className="studio-transcript-status text-small text-ink">
        {cleared ? (
          <>
            <span>{t.cleared}</span>
            <Button ref={undoClearRef} variant="secondary" size="sm" leadingIcon={<Undo2 />} onClick={undoClear}>{t.undoClear}</Button>
          </>
        ) : (
          output.message
        )}
      </div>

      {output.needsConsent && (
        <Notice
          tone="warning"
          compact
          title={m.networkVoiceTitle}
          actions={<Button variant="secondary" size="sm" onClick={speech.acceptNetworkVoice}>{m.networkVoiceAccept}</Button>}
        >
          {formatMessage(m.networkVoiceWarning, { language: transcript.outputLanguage === "hi" ? m.outputHindi : m.outputEnglish })}
        </Notice>
      )}
      {speech.ready && !speech.supported && <p className="text-caption text-muted">{m.speechUnsupported}</p>}
      {transcript.showsMissingHindi && <p className="text-caption text-muted">{m.noHindiMappingDetail}</p>}
      {transcript.showsUnreviewedHindi && <p className="text-caption text-muted">{m.hindiNotReviewedDetail}</p>}
    </div>
  );
}

/** The transcript controls that are not needed while signing. They open in place under the stage. */
export function TranscriptOptions({ transcript, output }: Pick<TranscriptPanelProps, "transcript" | "output">) {
  const m = useMessages(languageMessages);
  const t = useMessages(studioMessages);
  const { speech } = output;
  return (
    <Disclosure
      summary={t.more}
      aside={`${counted(transcript.characterCount, m.characterCountOne, m.characterCount)} · ${counted(transcript.wordCount, m.wordCountOne, m.wordCount)}`}
    >
      <div className="flex flex-col gap-5 text-ink">
        <SegmentedControl<OutputLanguage>
          label={m.outputLanguageLabel}
          hint={m.outputLanguageHelp}
          value={transcript.outputLanguage}
          onValueChange={transcript.setOutputLanguage}
          options={[
            { value: "en", label: m.outputEnglish },
            { value: "hi", label: m.outputHindi },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" leadingIcon={<CornerDownLeft />} onClick={transcript.insertNewLine}>{m.insertNewLine}</Button>
          <Button variant="secondary" size="sm" leadingIcon={<Download />} disabled={transcript.isEmpty} onClick={() => output.download("json")}>{m.exportJson}</Button>
        </div>
        <Slider
          label={m.speechRate}
          hint={m.speechReadsLabels}
          min={0.5}
          max={1.5}
          step={0.1}
          value={speech.rate}
          onValueChange={speech.setRate}
          formatValue={(v) => `${v.toFixed(1)}×`}
        />
      </div>
    </Disclosure>
  );
}
