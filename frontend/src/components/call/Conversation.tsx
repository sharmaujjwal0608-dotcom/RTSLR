"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Send, Trash2 } from "lucide-react";
import { Button, ConfirmAction, Heading, Input, SegmentedControl } from "@/components/ui";
import { MAX_CAPTION_LENGTH, type CallRole, type UseCallSessionResult } from "@/features/call";
import { useMessages } from "@/i18n";
import { callMessages } from "./messages";

type TextSize = "normal" | "large" | "huge";

export interface ConversationProps {
  call: UseCallSessionResult;
  role: CallRole;
  /** The room is gone: the messages stay readable, nothing can be sent. */
  disabled: boolean;
}

/** Messages of both people, and typing as the way that always works. */
export function Conversation({ call, role, disabled }: ConversationProps) {
  const t = useMessages(callMessages);
  const [draft, setDraft] = useState("");
  const [size, setSize] = useState<TextSize>("normal");
  const field = useRef<HTMLInputElement>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (call.send(draft, "typed")) setDraft("");
  };

  // Keep the newest line in view, including a message that is still growing. A person who scrolled up to read
  // something older is left there.
  const log = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const last = call.captions.at(-1);
  const lastKey = last ? `${last.id}:${last.text.length}` : "";
  useEffect(() => {
    if (log.current && atEnd.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lastKey, size]);

  return (
    <section className="call-conversation" aria-labelledby="call-conversation-title">
      <div className="flex flex-wrap items-center gap-3">
        <Heading size="h4" as="h2" id="call-conversation-title" className="mr-auto">{t.conversation}</Heading>
        {call.captions.length > 0 && (
          <ConfirmAction
            label={t.clear}
            title={t.clearTitle}
            description={t.clearBody}
            confirmLabel={t.clearConfirm}
            cancelLabel={t.cancel}
            onConfirm={call.clearCaptions}
            focusAfterConfirm={field}
            variant="ghost"
            size="sm"
            leadingIcon={<Trash2 />}
          />
        )}
        <SegmentedControl
          label={t.textSize}
          hideLabel
          value={size}
          onValueChange={setSize}
          options={(["normal", "large", "huge"] as const).map((value) => ({ value, label: t.textSizes[value] }))}
        />
      </div>

      {/* The log role sits on the wrapper: on the list itself it would take away the list and its count of lines. */}
      <div
        ref={log}
        role="log"
        aria-live="polite"
        aria-label={t.conversation}
        tabIndex={0}
        data-size={size}
        className="call-log"
        onScroll={(event) => {
          const el = event.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        {call.captions.length === 0 && <p className="m-auto text-small text-muted">{t.empty}</p>}
        <ol className="call-log-list">
        {call.captions.map((caption) => {
          // Ours have no sender tag: two people with the same role still read correctly.
          const mine = caption.sender === undefined;
          const lost = call.unsent.has(caption.id);
          const held = !lost && call.queued.has(caption.id);
          const unread = !lost && !held && call.waiting.has(caption.id);
          return (
            <li
              key={caption.id}
              className="call-message"
              data-from={caption.from}
              data-mine={mine || undefined}
              data-lost={lost || undefined}
              data-held={held || undefined}
            >
              <span className="text-caption text-muted">
                {mine ? t.you : t.roleNames[caption.from]}, {t.sources[caption.source]}
              </span>
              <span className="call-message-text">{caption.text}</span>
              {held && <span className="text-caption text-ink">{t.queued}</span>}
              {unread && <span className="text-caption text-muted">{t.waitingForReader}</span>}
              {lost && (
                <span className="flex flex-wrap items-center gap-2 text-caption font-semibold text-danger-ink">
                  {t.unsent}
                  <Button size="sm" variant="secondary" disabled={disabled} onClick={() => call.send(caption.text, caption.source, { id: caption.id })}>
                    {t.sendAgain}
                  </Button>
                </span>
              )}
            </li>
          );
        })}
        </ol>
      </div>

      <div className="call-composer">
        <div className="call-quick" role="group" aria-label={t.quickLabel}>
          {t.quick[role].map((phrase) => (
            <Button key={phrase} variant="secondary" size="sm" disabled={disabled} onClick={() => call.send(phrase, "typed")}>
              {phrase}
            </Button>
          ))}
        </div>
        <form onSubmit={onSubmit} className="flex items-end gap-3">
          <Input
            ref={field}
            label={t.composerLabel}
            value={draft}
            maxLength={MAX_CAPTION_LENGTH}
            autoComplete="off"
            disabled={disabled}
            onChange={(event) => setDraft(event.target.value)}
            className="min-w-0 flex-1"
          />
          <Button type="submit" leadingIcon={<Send />} disabled={disabled || draft.trim() === ""}>{t.send}</Button>
        </form>
      </div>
    </section>
  );
}
