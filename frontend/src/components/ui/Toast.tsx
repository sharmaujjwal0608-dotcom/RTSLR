"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FocusEvent } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { ToneIcon, toneText, type Tone } from "./Badge";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { useTopDialog } from "./openDialogs";

export type ToastOptions = {
  /** One short sentence about what just happened, e.g. "Session deleted". */
  message: string;
  tone?: Tone;
  /** One thing the person can still do, such as undo. */
  action?: { label: string; onAction: () => void };
  /** Milliseconds on screen. Default 6000, or 10000 with an action. */
  duration?: number;
};

type ToastItem = ToastOptions & { id: number };

/* ------------------------------------------------------------------ Store */

/* Outside React, so any handler can call showToast() without a provider. */
const MAX_TOASTS = 3;
const NONE: readonly ToastItem[] = [];
let toasts: readonly ToastItem[] = NONE;
let nextId = 1;
const listeners = new Set<() => void>();

function publish(next: readonly ToastItem[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Shows a short message at the bottom of the screen. Needs one `<Toaster />`
 * on the page. For errors a person has to act on use `<Notice>`: a toast goes
 * away by itself. Returns an id for `dismissToast`.
 */
export function showToast(options: ToastOptions): number {
  const id = nextId++;
  publish([...toasts, { ...options, id }].slice(-MAX_TOASTS));
  return id;
}

/** Takes one message away, or all of them when no id is given. */
export function dismissToast(id?: number) {
  publish(id === undefined ? NONE : toasts.filter((toast) => toast.id !== id));
}

/* --------------------------------------------------------------- Toaster */

function ToastRow({
  toast,
  closeLabel,
  paused,
  onDone,
}: {
  toast: ToastItem;
  closeLabel: string;
  paused: boolean;
  onDone: () => void;
}) {
  const { id, duration = toast.action ? 10_000 : 6_000 } = toast;

  // The time starts again after a pause, so nobody loses the undo while reading.
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => dismissToast(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, paused]);

  const { tone = "neutral", action } = toast;
  return (
    <div className="pointer-events-auto flex w-full max-w-md motion-enter items-center gap-3 rounded-card border border-line-strong bg-surface py-2 pr-2 pl-4 text-small text-ink shadow-float">
      {tone === "neutral" ? null : <ToneIcon tone={tone} className={cn("size-5 shrink-0", toneText[tone])} />}
      <p className="min-w-0 flex-1 py-1 break-words">{toast.message}</p>
      {action ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            action.onAction();
            onDone();
          }}
        >
          {action.label}
        </Button>
      ) : null}
      <IconButton label={closeLabel} size="sm" onClick={onDone}>
        <X />
      </IconButton>
    </div>
  );
}

export type ToasterProps = {
  /** Name of the close button on each message, e.g. "Close". */
  closeLabel: string;
  className?: string;
};

/**
 * The place where messages from `showToast()` appear: one polite live region
 * for the whole site. Put it once in the layout. Time stops while the pointer
 * or the keyboard focus is on a message.
 *
 * An open `<Dialog>` makes everything outside it unusable, so the region moves
 * into the dialog on top and back again. Each move starts the time anew.
 */
export function Toaster(props: ToasterProps) {
  const dialog = useTopDialog();
  return dialog ? createPortal(<ToastRegion {...props} inDialog />, dialog) : <ToastRegion {...props} />;
}

function ToastRegion({ closeLabel, className, inDialog = false }: ToasterProps & { inDialog?: boolean }) {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => NONE,
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const cameFrom = useRef<HTMLElement | null>(null);
  const regionRef = useRef<HTMLDivElement>(null);

  /* As a popover it is placed on the window, not on the dialog, and the
     dialog neither cuts it off nor moves it while it opens. */
  useEffect(() => {
    const region = regionRef.current;
    if (!inDialog || !region || typeof region.showPopover !== "function") return;
    region.popover = "manual";
    region.showPopover();
    return () => {
      if (region.isConnected) region.hidePopover();
    };
  }, [inDialog]);

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !event.currentTarget.contains(from)) cameFrom.current = from;
    setFocused(true);
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };

  /* The pressed button disappears with its message, without a blur or leave
     event to rely on: give focus back and let the time run again. */
  const finish = (id: number) => {
    if (focused && cameFrom.current?.isConnected) cameFrom.current.focus();
    setFocused(false);
    setHovered(false);
    dismissToast(id);
  };

  return (
    <div
      ref={regionRef}
      role="status"
      aria-live="polite"
      aria-atomic="false"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cn(
        "pointer-events-none fixed inset-x-0 top-auto bottom-0 z-toast m-0 flex h-auto w-auto flex-col items-center gap-2 overflow-visible bg-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-end sm:px-6",
        className,
      )}
    >
      {items.map((toast) => (
        <ToastRow
          key={toast.id}
          toast={toast}
          closeLabel={closeLabel}
          paused={hovered || focused}
          onDone={() => finish(toast.id)}
        />
      ))}
    </div>
  );
}
