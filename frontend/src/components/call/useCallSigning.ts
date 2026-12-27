"use client";

import { useCallback, useEffect, useRef } from "react";
import { EMPTY_SIGNING, nextSigning, type SigningState, type UseCallSessionResult } from "@/features/call";
import { StrayLetters, unifiedLive } from "@/features/recognition";
import type { CommitEvent } from "@/types/recognition";

/**
 * Turns recognised signs into messages. Signs that follow each other closely grow one message; a pause starts a new
 * word, a longer pause a new message. When `clears` changes (the conversation was cleared) the next sign starts a
 * new message: the old one is gone from the screen and must not come back with a letter added.
 */
export function useCallSigning(send: UseCallSessionResult["send"], clears = 0): (event: CommitEvent) => void {
  const message = useRef<SigningState>(EMPTY_SIGNING);
  const stray = useRef<StrayLetters | null>(null);
  useEffect(() => {
    message.current = EMPTY_SIGNING;
    stray.current = null;
  }, [clears]);
  return useCallback(
    (event) => {
      stray.current ??= new StrayLetters();
      const remove = stray.current.before(event, unifiedLive.current?.wordSegmentStart);
      const next = nextSigning(message.current, event.label, Date.now(), remove);
      const id = send(next.text, "sign", { id: next.id ?? undefined, showWhenNotJoined: true });
      message.current = id ? { ...next, id } : EMPTY_SIGNING;
    },
    [send],
  );
}
