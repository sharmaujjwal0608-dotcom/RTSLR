"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { Button, Input, TextLink } from "@/components/ui";
import type { DemoLetter } from "@/content/demo/islLetterPoses";
import { cn } from "@/lib/cn";
import { useInView, useReducedMotion } from "@/lib/motion";
import { HandFigure } from "./HandFigure";
import { handsOf, leavesSomethingOut, mixHands, toDemoLetters, type DrawnHands } from "./handShape";
import "./signStage.css";

const MORPH_MS = 520;
/** How long a letter is held before it counts, the same half second the Studio uses, plus time to look at it. */
const HOLD_MS = 900;
const PAUSE_MS = 260;
const MAX_LETTERS = 12;

export interface SignStageProps {
  /** Letters shown first. */
  word: string;
  text: {
    /** Name of the drawing; `{letter}` is replaced. */
    figure: string;
    inputLabel: string;
    inputHint: string;
    /** Shown in place of the hint while something typed has no drawing and is left out. */
    skipped: string;
    play: string;
    stop: string;
    /** Where the hand shapes come from. */
    source: string;
    /** Text of the link to the credits page, where those datasets are named in full. */
    credits: string;
  };
  className?: string;
}

/** Moves the drawn hands to `letter`. Jumps there at once when motion is reduced. */
function useMorphedHands(letter: DemoLetter, still: boolean): DrawnHands {
  const [hands, setHands] = useState<DrawnHands>(() => handsOf(letter));
  const current = useRef(hands);
  useEffect(() => {
    const from = current.current;
    const to = handsOf(letter);
    const startedAt = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - startedAt) / MORPH_MS));
      current.current = t === 1 ? to : mixHands(from, to, 1 - (1 - t) ** 3);
      setHands(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [letter, still]);
  return hands;
}

/**
 * The stage from the page briefs: hands go in, text comes out. It draws real ISL letter shapes and spells a word
 * with them. It is a drawing, not recognition, and the source line under it says so.
 *
 * It plays the first word once when it comes into view, then waits. Nothing moves with reduced motion. Without
 * scripts the first letter and the whole word are shown.
 */
export function SignStage({ word, text, className }: SignStageProps) {
  const [value, setValue] = useState(word);
  const letters = toDemoLetters(value, MAX_LETTERS);
  /** Letter being shown. */
  const [index, setIndex] = useState(0);
  /** While playing: how many letters are already in the text. Null when resting: all of them are. */
  const [written, setWritten] = useState<number | null>(null);
  const still = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { hasEntered } = useInView(ref, { once: true });
  const playedOnce = useRef(false);
  const inputId = useId();

  const playing = written !== null;
  const letter = letters[Math.min(index, letters.length - 1)] ?? "A";
  const hands = useMorphedHands(letter, still);

  const play = () => {
    setIndex(0);
    setWritten(0);
  };
  const stop = () => setWritten(null);

  // The first word plays by itself, once, and only for people who have not asked for less motion.
  useEffect(() => {
    if (!hasEntered || still || playedOnce.current) return;
    playedOnce.current = true;
    const timer = setTimeout(play, 500);
    return () => clearTimeout(timer);
  }, [hasEntered, still]);

  const count = letters.length;
  useEffect(() => {
    if (written === null) return;
    if (written >= count) {
      const timer = setTimeout(() => setWritten(null), PAUSE_MS);
      return () => clearTimeout(timer);
    }
    const isHeld = written === index + 1;
    const timer = setTimeout(
      () => (isHeld ? setIndex(index + 1) : setWritten(index + 1)),
      isHeld ? PAUSE_MS : HOLD_MS + (index > 0 && !still ? MORPH_MS : 0),
    );
    return () => clearTimeout(timer);
  }, [written, index, count, still]);

  return (
    <div ref={ref} className={cn("sign-stage", className)} data-playing={playing || undefined}>
      <div className="sign-stage-view">
        <HandFigure hands={hands} label={text.figure.replace("{letter}", letter)} />
        <div className="sign-stage-readout" aria-hidden="true">
          <span className="sign-stage-ring" key={`${index}-${playing}`}>
            <svg viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="36" />
              <circle cx="40" cy="40" r="36" pathLength="1" className="sign-stage-ring-fill" />
            </svg>
            <span>{letter}</span>
          </span>
          <p className="sign-stage-text">
            {letters.map((l, i) => (
              <span key={i} data-written={written === null || i < written || undefined}>{l}</span>
            ))}
            <span className="sign-stage-caret" />
          </p>
        </div>
      </div>

      <div className="sign-stage-controls">
        <Input
          id={inputId}
          label={text.inputLabel}
          hint={leavesSomethingOut(value) ? text.skipped : text.inputHint}
          value={value}
          maxLength={MAX_LETTERS}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(event) => {
            const next = event.target.value;
            setValue(next);
            stop();
            setIndex(Math.max(0, toDemoLetters(next, MAX_LETTERS).length - 1));
          }}
          className="min-w-0 flex-1"
        />
        <Button variant="secondary" leadingIcon={playing ? <Square /> : <Play />} disabled={count === 0} onClick={playing ? stop : play}>
          {playing ? text.stop : text.play}
        </Button>
      </div>
      <p className="text-caption text-muted">
        {text.source} <TextLink href="/credits">{text.credits}</TextLink>
      </p>
    </div>
  );
}
