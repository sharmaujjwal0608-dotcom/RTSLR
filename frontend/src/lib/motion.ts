"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";

/**
 * Motion helpers shared by the whole site. The durations and easings live in
 * globals.css as CSS tokens; this file only holds what CSS cannot express.
 * See docs/frontend-transformation/MOTION.md.
 */

/** Delay between two children of a `<RevealGroup>`, and how many steps at most. */
export const REVEAL_STEP_MS = 60;
export const REVEAL_MAX_STEPS = 6;

/* ---------------------------------------------------------- reduced motion */

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function canMatchMedia(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function";
}

/** For code outside React (canvas loops, timers). Inside a component use `useReducedMotion`. */
export function prefersReducedMotion(): boolean {
  return canMatchMedia() && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function subscribeReducedMotion(onChange: () => void): () => void {
  if (!canMatchMedia()) return () => {};
  const list = window.matchMedia(REDUCED_MOTION_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

const serverFalse = () => false;

/**
 * True when the person asked their device to reduce motion. False on the
 * server and while hydrating, then the real value, so the markup never differs.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, serverFalse);
}

/* ---------------------------------------------------------- page visibility */

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

const isPageVisible = () => document.visibilityState !== "hidden";
const serverTrue = () => true;

/** False while the browser tab is hidden. Pause loops and timers on it. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, isPageVisible, serverTrue);
}

/* ------------------------------------------------------------------ in view */

export type InViewCallback = (entry: IntersectionObserverEntry) => void;

type SharedObserver = {
  observer: IntersectionObserver;
  targets: Map<Element, Set<InViewCallback>>;
};

/** One observer per root margin, shared by every caller. */
const sharedObservers = new Map<string, SharedObserver>();

/**
 * Watches `element` with the shared IntersectionObserver and returns the
 * function that stops watching. Returns null where IntersectionObserver does
 * not exist: the caller should then treat the element as in view.
 */
export function observeInView(
  element: Element,
  callback: InViewCallback,
  rootMargin = "0px",
): (() => void) | null {
  if (typeof IntersectionObserver === "undefined") return null;

  let shared = sharedObservers.get(rootMargin);
  if (!shared) {
    const targets = new Map<Element, Set<InViewCallback>>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const callbacks = targets.get(entry.target);
          if (callbacks) for (const each of [...callbacks]) each(entry);
        }
      },
      { rootMargin },
    );
    shared = { observer, targets };
    sharedObservers.set(rootMargin, shared);
  }

  const { observer, targets } = shared;
  let callbacks = targets.get(element);
  if (!callbacks) {
    callbacks = new Set();
    targets.set(element, callbacks);
    observer.observe(element);
  }
  callbacks.add(callback);

  return () => {
    const current = targets.get(element);
    if (!current || !current.delete(callback) || current.size > 0) return;
    targets.delete(element);
    observer.unobserve(element);
    if (targets.size === 0) {
      observer.disconnect();
      sharedObservers.delete(rootMargin);
    }
  };
}

export type InViewOptions = {
  /** Grows or shrinks the viewport, like CSS margin: "200px" or "0px 0px -10% 0px". */
  rootMargin?: string;
  /** Stop watching after the first time the element is in view. */
  once?: boolean;
};

export type InViewState = {
  /** The element is in the viewport (plus `rootMargin`) right now. */
  inView: boolean;
  /** The element has been in view at least once. */
  hasEntered: boolean;
};

const NOT_SEEN: InViewState = { inView: false, hasEntered: false };
const SEEN: InViewState = { inView: true, hasEntered: true };

/** Tells whether the element behind `ref` is in the viewport. */
export function useInView(
  ref: RefObject<Element | null>,
  { rootMargin = "0px", once = false }: InViewOptions = {},
): InViewState {
  const [state, setState] = useState<InViewState>(NOT_SEEN);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    let stop: (() => void) | null = null;
    stop = observeInView(
      element,
      (entry) => {
        const inView = entry.isIntersecting;
        setState((previous) =>
          previous.inView === inView && (previous.hasEntered || !inView)
            ? previous
            : { inView, hasEntered: previous.hasEntered || inView },
        );
        if (inView && once) stop?.();
      },
      rootMargin,
    );
    if (stop) return stop;

    // No IntersectionObserver: report "in view" so nothing stays switched off.
    const id = window.setTimeout(() => setState(SEEN), 0);
    return () => window.clearTimeout(id);
  }, [ref, rootMargin, once]);

  return state;
}
