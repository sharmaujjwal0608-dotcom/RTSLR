"use client";

import { cloneElement, useEffect, useId, useRef, useState } from "react";
import type { FocusEvent, PointerEvent, ReactElement, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TooltipSide = "top" | "bottom" | "left" | "right";

const HOVER_DELAY_MS = 300;

/* The gap to the control is padding of this box, not empty space, so the
   pointer can move onto the tooltip without closing it. */
const sides: Record<TooltipSide, string> = {
  top: "bottom-full left-1/2 -translate-x-1/2 pb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 pt-2",
  left: "right-full top-1/2 -translate-y-1/2 pr-2",
  right: "left-full top-1/2 -translate-y-1/2 pl-2",
};

export type TooltipProps = {
  /** A few words. Text only: nothing in a tooltip can be clicked. */
  content: ReactNode;
  /** One control that can take focus, such as a Button or IconButton. */
  children: ReactElement<{ "aria-describedby"?: string }>;
  side?: TooltipSide;
  /** Set false when the text only repeats the control's name. */
  describes?: boolean;
  className?: string;
};

/**
 * Extra words on hover and keyboard focus; Escape closes it. Touch screens
 * have neither, so never put something here that people need: write it on the
 * page, or use a hint.
 */
export function Tooltip({ content, children, side = "top", describes = true, className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = (delay: number) => {
    clearTimeout(timer.current);
    if (delay === 0) setOpen(true);
    else timer.current = setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  // On the document: the pointer can be over the control while focus is elsewhere.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Close the tooltip only, not a dialog around it.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const describedBy = [children.props["aria-describedby"], describes ? id : undefined].filter(Boolean).join(" ");

  return (
    <span
      className={cn("relative inline-flex", className)}
      onPointerEnter={(event: PointerEvent) => {
        if (event.pointerType !== "touch") show(HOVER_DELAY_MS);
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(event: FocusEvent) => {
        if (event.target.matches(":focus-visible")) show(0);
      }}
      onBlur={hide}
    >
      {cloneElement(children, { "aria-describedby": describedBy || undefined })}
      <span
        role="tooltip"
        id={id}
        hidden={!open}
        aria-hidden={describes ? undefined : true}
        className={cn("absolute z-dropdown w-max max-w-60 text-left", sides[side])}
      >
        <span className="block rounded-mark bg-ink px-2.5 py-1.5 text-caption font-medium text-on-ink shadow-lift">
          {content}
        </span>
      </span>
    </span>
  );
}
