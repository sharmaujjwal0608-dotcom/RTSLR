"use client";

/**
 * Call: one person signs, the other speaks or types, both read text. See src/features/call/README.md for how the
 * text travels and what is still experimental.
 *
 * Two screens: `CallSetup` asks who you are and which room, `CallRoom` is the call.
 */

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRoomCode, readRoomCode, useCallSession, type CallRole, type UseCallSessionOptions } from "@/features/call";
import { CallRoom } from "./CallRoom";
import { CallSetup } from "./CallSetup";
import { CALL_TITLE_ID } from "./messages";
import "./call.css";

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** Keeps the room in the address, after the "#", so a reload offers the same room again. No server sees that part. */
function setRoomInAddress(code: string | null) {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, "", `${pathname}${search}${code ? `#room=${code}` : ""}`);
}

export function CallClient({ createTransport }: Pick<UseCallSessionOptions, "createTransport"> = {}) {
  const [role, setRole] = useState<CallRole>("signer");
  const call = useCallSession({ role, createTransport });
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");
  // The code that was turned down, not just "turned down": a link to another room is a new invitation.
  const [ignoredInvite, setIgnoredInvite] = useState<string | null>(null);
  const linked = readRoomCode(hash);
  const invitedTo = linked !== null && linked !== ignoredInvite ? linked : null;

  // Going to another page and back keeps this screen (Next.js hides it) but loses the part after "#". Runs each time
  // the page is shown again; waits a moment, because the address may still be the one of the page left behind.
  const pathname = usePathname();
  useEffect(() => {
    const code = call.room;
    if (!code) return;
    const timer = window.setTimeout(() => {
      const onCallPage = window.location.pathname.replace(/\/$/, "").endsWith("/call");
      if (onCallPage && readRoomCode(window.location.hash) !== code) setRoomInAddress(code);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [call.room, pathname]);

  /* Creating, joining, trying again and leaving each take away the button that was pressed, and with it the focus.
     It goes to the heading of the screen that is there now, so a keyboard or a screen reader starts at its top.
     Counted, not done in a plain effect: effects also run when the page is shown again after a visit elsewhere. */
  const [moves, setMoves] = useState(0);
  const moved = useRef(0);
  useEffect(() => {
    if (moves === moved.current) return;
    moved.current = moves;
    document.getElementById(CALL_TITLE_ID)?.focus();
  }, [moves]);

  const enter = (code: string) => {
    if (!call.join(code)) return;
    setRoomInAddress(code);
    setMoves((count) => count + 1);
  };
  // After a room was closed the messages stay on this screen; only leaving clears them.
  const createRoom = () => enter(createRoomCode());

  // A browser without a way to connect never gets a room, but still has to be told.
  if (call.room === null && call.status !== "unsupported") {
    return (
      <CallSetup
        role={role}
        onRole={setRole}
        invitedTo={invitedTo}
        onIgnoreInvite={() => {
          setIgnoredInvite(invitedTo);
          setRoomInAddress(null);
        }}
        onCreate={createRoom}
        onJoin={enter}
      />
    );
  }

  return (
    <CallRoom
      call={call}
      role={role}
      onRetry={() => call.room && enter(call.room)}
      onNewRoom={createRoom}
      onLeave={() => {
        call.leave();
        call.clearCaptions();
        setRoomInAddress(null);
        setMoves((count) => count + 1);
      }}
    />
  );
}
