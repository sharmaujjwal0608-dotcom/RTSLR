"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/cn";
import { Button, type ButtonSize, type ButtonVariant } from "./Button";
import { FieldMessage } from "./Field";

export type ConfirmActionProps = {
  /** Text of the button that starts it, e.g. "Delete session". */
  label: ReactNode;
  /** The question, e.g. "Delete this session?" */
  title: ReactNode;
  /** What exactly will be deleted and whether it can come back. */
  description: ReactNode;
  /** Says the action again, e.g. "Delete session". Never "OK" or "Yes". */
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  /** Runs on the second press. While a returned promise is open, the button shows a spinner. */
  onConfirm: () => void | Promise<unknown>;
  /** Shown if the promise from `onConfirm` fails; the question stays open to try again. */
  failedLabel?: ReactNode;
  /** Look of the first button. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  disabled?: boolean;
  /**
   * Where focus goes afterwards. Needed when the deleted item takes this
   * button with it, e.g. the list heading (tabIndex -1). Default: this button.
   */
  focusAfterConfirm?: RefObject<HTMLElement | null>;
  className?: string;
};

/**
 * Two steps before anything is deleted, in place and without a dialog. The
 * first press swaps the button for the question; focus moves to the question,
 * so a held Enter key cannot confirm it. Escape or cancel goes back to the
 * button.
 */
export function ConfirmAction({
  label,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  failedLabel,
  variant = "ghost",
  size = "sm",
  leadingIcon,
  disabled,
  focusAfterConfirm,
  className,
}: ConfirmActionProps) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);

  // flushSync: the element that gets the focus has to be on the page first.
  const ask = () => {
    flushSync(() => {
      setFailed(false);
      setAsking(true);
    });
    questionRef.current?.focus();
  };

  const cancel = () => {
    if (busy) return;
    flushSync(() => setAsking(false));
    openerRef.current?.focus();
  };

  const confirm = async () => {
    setFailed(false);
    try {
      const result = onConfirm();
      if (result instanceof Promise) {
        setBusy(true);
        await result;
      }
    } catch (error) {
      setBusy(false);
      if (failedLabel === undefined) throw error;
      setFailed(true);
      return;
    }
    flushSync(() => {
      setBusy(false);
      setAsking(false);
    });
    (focusAfterConfirm?.current ?? openerRef.current)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // Escape answers this question only, not a dialog around it.
    event.preventDefault();
    event.stopPropagation();
    cancel();
  };

  if (!asking) {
    return (
      <Button
        ref={openerRef}
        variant={variant}
        size={size}
        leadingIcon={leadingIcon}
        disabled={disabled}
        onClick={ask}
        className={className}
      >
        {label}
      </Button>
    );
  }

  return (
    <div
      ref={questionRef}
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={cn("motion-enter flex max-w-reading flex-col gap-1 rounded-card bg-danger-soft p-4 text-small text-ink outline-none", className)}
    >
      <p id={`${id}-title`} className="font-semibold text-danger-ink">
        {title}
      </p>
      <p id={`${id}-description`}>{description}</p>
      <div role="alert">{failed ? <FieldMessage id={id} error={failedLabel} className="mt-1" /> : null}</div>
      <div className="mt-2 flex flex-wrap gap-3">
        <Button variant="danger" size="sm" leadingIcon={leadingIcon} loading={busy} onClick={() => void confirm()}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" size="sm" disabled={busy} onClick={cancel}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  );
}
