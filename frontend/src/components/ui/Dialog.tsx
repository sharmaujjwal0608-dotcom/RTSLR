"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { MouseEvent, PointerEvent, ReactNode, RefObject, SyntheticEvent } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./IconButton";
import { addOpenDialog } from "./openDialogs";

export type DialogSize = "sm" | "md" | "lg";

const sizes: Record<DialogSize, string> = {
  sm: "w-[min(92vw,28rem)]",
  md: "w-[min(92vw,36rem)]",
  lg: "w-[min(94vw,48rem)]",
};

export type DialogProps = {
  open: boolean;
  /** Called for every way out: Escape, the close button, a press outside. Set `open` to false here. */
  onClose: () => void;
  title: ReactNode;
  /** One or two sentences under the title; read out when the dialog opens. */
  description?: ReactNode;
  /** Buttons at the end. On a phone they wrap. */
  actions?: ReactNode;
  /** Name of the close button in the corner, e.g. "Close". Leave it out to show no such button. */
  closeLabel?: string;
  size?: DialogSize;
  /** A press outside closes the dialog. Leave it off when something typed could be lost. */
  dismissOnOutsidePress?: boolean;
  /** While true, nothing but your own code closes the dialog (work that must not be interrupted). */
  locked?: boolean;
  /** What gets focus on opening. Defaults to the title, so the dialog is read from the start. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Where focus goes on closing if not back to what opened it. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
  children?: ReactNode;
};

/** Reads the refs at closing time: the target may have been re-rendered while the dialog was open. */
function restoreFocus(...candidates: (RefObject<HTMLElement | null> | undefined)[]) {
  candidates.find((ref) => ref?.current?.isConnected)?.current?.focus();
}

/**
 * A modal dialog on the native `<dialog>`: the browser keeps focus inside and
 * makes the page behind it inert; the page does not scroll meanwhile. Its content stays mounted while closed; give
 * the children a `key` to start fresh each time. For a yes/no before deleting
 * something, prefer `<ConfirmAction>`: it does not cover the page.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  actions,
  closeLabel,
  size = "sm",
  dismissOnOutsidePress = false,
  locked = false,
  initialFocusRef,
  returnFocusRef,
  className,
  children,
}: DialogProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const pressBeganOutside = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;

    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    const removeOpenDialog = addOpenDialog(dialog);
    (initialFocusRef?.current ?? titleRef.current)?.focus();

    // Runs when `open` turns false and also when the dialog is taken off the page.
    return () => {
      if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
      }
      removeOpenDialog();
      restoreFocus(returnFocusRef, openerRef);
    };
  }, [open, initialFocusRef, returnFocusRef]);

  /* Escape asks first; the owner decides by changing `open`. A file input
     inside the dialog sends a "cancel" of its own, which is not ours. */
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if (!locked) onClose();
  };

  /* The panel fills the dialog, so only the backdrop can be the target. A drag
     that starts inside, such as selecting text, does not count. */
  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressBeganOutside.current = event.target === event.currentTarget;
  };

  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
    const outside = pressBeganOutside.current && event.target === event.currentTarget;
    pressBeganOutside.current = false;
    if (outside && dismissOnOutsidePress && !locked) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={onCancel}
      /* Some browsers close on a second Escape without asking. */
      onClose={() => {
        if (open && !dialogRef.current?.open) onClose();
      }}
      onPointerDown={onPointerDown}
      onClick={onClick}
      className={cn(
        "motion-dialog m-auto max-h-[90dvh] overflow-y-auto overscroll-contain rounded-card border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-scrim",
        sizes[size],
        className,
      )}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 ref={titleRef} id={`${id}-title`} tabIndex={-1} className="text-h3 text-ink outline-none">
              {title}
            </h2>
            {description ? (
              <p id={`${id}-description`} className="text-small text-muted">
                {description}
              </p>
            ) : null}
          </div>
          {closeLabel ? (
            <IconButton label={closeLabel} disabled={locked} onClick={onClose} className="-mt-2 -mr-2">
              <X />
            </IconButton>
          ) : null}
        </div>
        {children}
        {actions ? <div className="flex flex-wrap justify-end gap-3">{actions}</div> : null}
      </div>
    </dialog>
  );
}
