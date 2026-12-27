"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { REVEAL_STEP_MS, observeInView, useReducedMotion } from "@/lib/motion";

/**
 * static: as sent by the server, no style. pending: hidden until it scrolls
 * into view. shown: the entrance is playing. done: finished, no style again.
 * The styles are in src/app/motion.css.
 */
type RevealPhase = "static" | "pending" | "shown" | "done";

/** Start a little before the block is fully on screen. */
const ROOT_MARGIN = "0px 0px -10% 0px";
/** The keyframes in motion.css. */
const REVEAL_ANIMATION = "motion-reveal";

/**
 * Decides whether a block may play an entrance. Anything on the first screen
 * when the script starts (or already scrolled past) is left alone for good, so
 * visible content never blinks. Only content further down is hidden, and it
 * is shown the first time it scrolls into view.
 */
function useRevealPhase(ref: RefObject<HTMLElement | null>): [RevealPhase, () => void] {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<RevealPhase>("static");

  useEffect(() => {
    const element = ref.current;
    if (!element || reduce) return;

    let first = true;
    let stop: (() => void) | null = null;
    stop = observeInView(
      element,
      (entry) => {
        const wasFirst = first;
        first = false;
        /* The first report also counts a block in the bottom margin, or above the screen, as seen. */
        const seen = entry.isIntersecting || (wasFirst && entry.boundingClientRect.top < window.innerHeight);
        if (!seen) {
          if (wasFirst) setPhase((previous) => (previous === "static" ? "pending" : previous));
          return;
        }
        setPhase((previous) => (previous === "pending" ? "shown" : previous));
        stop?.();
      },
      ROOT_MARGIN,
    );
    return () => stop?.();
  }, [ref, reduce]);

  /* Tidying up only: a block that stays "shown" is just as visible. */
  const finish = useCallback(() => {
    setPhase((previous) => (previous === "shown" ? "done" : previous));
  }, []);

  return [phase, finish];
}

/* ----------------------------------------------------------------- Reveal */

export type RevealProps = {
  children: ReactNode;
  /** Seconds to wait after entering the viewport. For several blocks in a row use `<RevealGroup>`. */
  delay?: number;
  /** Rise distance in px; 0 gives a pure fade. Leave it out to use the design token (`--rise`). */
  y?: number;
  as?: "div" | "section" | "li" | "span";
  className?: string;
};

/**
 * Fades content in once as it scrolls into view.
 *
 * It is decoration only. The content is visible when scripts are off, before
 * the page is interactive, on the first screen, when printing and under
 * `prefers-reduced-motion`. Use it on a few key blocks per page, and never in
 * the Studio or on a call.
 */
export function Reveal({ children, delay = 0, y, as: tag = "div", className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, finish] = useRevealPhase(ref);
  /* The four tags take the same props here; one name keeps the ref type simple. */
  const Tag = tag as "div";
  const style = {
    "--reveal-y": y === undefined ? undefined : `${y}px`,
    "--reveal-delay": delay > 0 ? `${delay}s` : undefined,
  } as CSSProperties;

  return (
    <Tag
      ref={ref}
      data-reveal={phase}
      className={className}
      style={style}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) finish();
      }}
    >
      {children}
    </Tag>
  );
}

/* ------------------------------------------------------------ RevealGroup */

export type RevealGroupProps = {
  /** Each direct child is one step: the first six follow each other, the rest come with the sixth. */
  children: ReactNode;
  /** Rise distance in px for every child. Leave it out to use the design token (`--rise`). */
  y?: number;
  as?: "div" | "section" | "ul" | "ol";
  className?: string;
};

/**
 * Reveals its direct children one after another when the group scrolls into
 * view: a list of cards, steps or tiles. The same guarantees as `<Reveal>`
 * apply. Do not put a `<Reveal>` directly inside it.
 */
export function RevealGroup({ children, y, as: tag = "div", className }: RevealGroupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, finish] = useRevealPhase(ref);
  const Tag = tag as "div";
  const style = {
    "--reveal-y": y === undefined ? undefined : `${y}px`,
    "--reveal-step": `${REVEAL_STEP_MS}ms`,
  } as CSSProperties;

  return (
    <Tag
      ref={ref}
      data-reveal-group={phase}
      className={className}
      style={style}
      onAnimationEnd={(event) => {
        /* The last child starts last, so when it ends they have all ended. */
        const last = event.currentTarget.lastElementChild;
        if (event.animationName === REVEAL_ANIMATION && event.target === last) finish();
      }}
    >
      {children}
    </Tag>
  );
}
