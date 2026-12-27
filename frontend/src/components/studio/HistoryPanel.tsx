"use client";

import { useRef } from "react";
import { Button, ConfirmAction, EmptyState, Notice, Switch } from "@/components/ui";
import { useI18n, useMessages } from "@/i18n";
import { formatMessage, languageMessages, type UseTranscriptResult } from "@/features/language";
import { studioMessages } from "./messages";
import { counted } from "./studioHooks";

/** Finished sessions. Deleting one, or all of them, asks first and names what goes. */
export function HistoryPanel({ transcript }: { transcript: UseTranscriptResult }) {
  const t = useMessages(studioMessages);
  const m = useMessages(languageMessages);
  const { locale } = useI18n();
  const headingRef = useRef<HTMLParagraphElement>(null);
  const err = transcript.historyStorageError;
  const dateOf = (endedAt: number) => new Date(endedAt).toLocaleString(locale === "hi" ? "hi-IN" : "en-IN");

  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-muted">{m.finishSessionHelp}</p>
      <div>
        <Button variant="primary" size="sm" disabled={transcript.isEmpty} onClick={() => {
            transcript.finishSession();
            // The button is switched off once the transcript is empty: go to the list the session went to.
            headingRef.current?.focus();
          }}
        >
          {m.finishSession}
        </Button>
      </div>
      <Switch label={m.keepHistory} hint={m.keepHistoryHelp} checked={transcript.keepHistory} onChange={(e) => transcript.setKeepHistory(e.target.checked)} />
      {err && (
        <Notice tone="warning" compact>
          {err === "quota" ? m.historyQuota : err === "invalid" ? m.historyInvalid : m.historyUnavailable}
        </Notice>
      )}
      {!transcript.keepHistory && <p className="text-caption text-muted">{m.historyMemoryNote}</p>}

      <p ref={headingRef} tabIndex={-1} className="text-small font-semibold text-ink">
        {transcript.history.length === 0 ? m.historyTitle : formatMessage(t.historyShown, { count: transcript.history.length })}
      </p>
      {transcript.history.length === 0 ? (
        <EmptyState compact title={m.historyEmpty} />
      ) : (
        <ul className="studio-history">
          {transcript.history.map((s) => {
            const date = dateOf(s.endedAt);
            return (
              <li key={s.id} className="flex flex-col gap-1 py-3 text-small">
                <span className="font-semibold text-ink">{formatMessage(m.sessionLabel, { date })}</span>
                <p className="line-clamp-3 wrap-anywhere text-muted" lang={s.outputLanguage}>
                  {s.text[s.outputLanguage] || m.sessionTypedOnly}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-caption text-muted">
                    {counted(s.tokens.length, t.itemsOne, t.itemsMany)}
                  </span>
                  <ConfirmAction
                    label={<>{m.deleteSession}<span className="sr-only">: {date}</span></>}
                    title={t.deleteSessionTitle}
                    description={formatMessage(t.deleteSessionBody, { date })}
                    confirmLabel={m.deleteSession}
                    cancelLabel={t.keep}
                    onConfirm={() => transcript.deleteSession(s.id)}
                    focusAfterConfirm={headingRef}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {transcript.history.length > 0 && (
        <ConfirmAction
          label={m.deleteAllSessions}
          title={t.deleteAllTitle}
          description={formatMessage(t.deleteAllBody, { count: transcript.history.length })}
          confirmLabel={m.deleteAllSessions}
          cancelLabel={t.keep}
          onConfirm={transcript.deleteAllSessions}
          focusAfterConfirm={headingRef}
        />
      )}
    </div>
  );
}
