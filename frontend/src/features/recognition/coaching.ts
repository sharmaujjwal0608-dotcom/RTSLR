"use client";

/**
 * One short piece of advice for the person signing, worked out from what the unified model reports on each frame.
 * The Studio and the call show it on the camera picture. It changes what is said, never what is recognised.
 */
import { useEffect, useState } from "react";
import { unifiedLive, type UnifiedLive } from "./models/unified";

export type SigningHint =
  /** No hand is in the picture. */
  | "show_hands"
  /** The model needs the shoulders to know where the hands are. */
  | "show_shoulders"
  /** Hands are up and still, but no letter is clear yet. */
  | "hold_still"
  /** Hands are moving: a word is read once they come down. */
  | "finish_word"
  /** A finished sign matched no word. */
  | "not_known";

/** A sign that matched nothing is worth mentioning for this long. */
const NOT_KNOWN_MS = 2500;
/** A letter scoring at least this is about to be written: say nothing. */
const LETTER_CLEAR = 0.5;

export function signingHint(live: UnifiedLive | null): SigningHint | null {
  if (!live) return null;
  if (live.body === "none") return live.hands === 0 ? "show_hands" : "show_shoulders";
  const check = live.lastCheck;
  if (check?.outcome === "no_word" && !live.raised && live.t - check.t < NOT_KNOWN_MS) return "not_known";
  if (live.hands === 0 || !live.raised) return "show_hands";
  if (live.moving) return "finish_word";
  return (live.letters[0]?.score ?? 0) >= LETTER_CLEAR ? null : "hold_still";
}

const POLL_MS = 200;
/** A hint stays at least this long, so the line can be read and does not flicker. */
export const HINT_MIN_MS = 1200;

/** The current hint while `active`, otherwise null. */
export function useSigningHint(active: boolean): SigningHint | null {
  const [hint, setHint] = useState<SigningHint | null>(null);
  useEffect(() => {
    if (!active) return;
    let shown: SigningHint | null = null;
    let since = -Infinity;
    const timer = setInterval(() => {
      const next = signingHint(unifiedLive.current);
      const now = performance.now();
      if (next === shown || now - since < HINT_MIN_MS) return;
      shown = next;
      since = now;
      setHint(next);
    }, POLL_MS);
    return () => {
      clearInterval(timer);
      setHint(null);
    };
  }, [active]);
  return active ? hint : null;
}
