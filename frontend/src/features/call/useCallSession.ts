"use client";

/**
 * React binding for one side of a call: join a room, send captions, receive
 * the other side's captions. Captions are kept in memory only.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { appendCaption, createCaption, normalizeRoom } from "./captions";
import { isRoomCode } from "./roomCode";
import { createRelayTransport, newClientId, type TransportOptions } from "./transport";
import { MAX_CAPTIONS, type CallRole, type CallTransport, type Caption, type CaptionSource, type TransportStatus } from "./types";

export type UseCallSessionOptions = {
  role: CallRole;
  /** Tests: supply a transport instead of the server relay. `options.clientId` stays the same for a room. */
  createTransport?: (room: string, options: TransportOptions) => CallTransport;
  /** Called for each caption received from the other person. */
  onRemoteCaption?: (caption: Caption) => void;
};

export type SendOptions = { id?: string; showWhenNotJoined?: boolean };

export type UseCallSessionResult = {
  /** Normalised room code while joined, otherwise null. */
  room: string | null;
  status: TransportStatus;
  /** True once the other side has announced itself in this room. */
  peerPresent: boolean;
  /** Open connections in this room, this one included. Null until the server has said. */
  people: number | null;
  captions: readonly Caption[];
  /** Ids of our own captions that did not reach the server. */
  unsent: ReadonlySet<string>;
  /** Ids of our own captions the server took while nobody else was connected. They are sent again when someone joins. */
  waiting: ReadonlySet<string>;
  /** Ids of our own captions written while the connection was down. They go out by themselves when it is back. */
  queued: ReadonlySet<string>;
  /** Counts the times the conversation was cleared: whatever builds a growing message starts a new one then. */
  clears: number;
  /** Returns false when the code is not a room code or the transport cannot start. */
  join: (room: string) => boolean;
  leave: () => void;
  /**
   * Adds a caption locally and sends it. Returns the caption id, or null when
   * nothing was added. `id` replaces an earlier caption of ours with that id.
   * `showWhenNotJoined` still shows the caption on this screen when it cannot
   * be sent now; in a room it is then marked as not sent.
   */
  send: (text: string, source: CaptionSource, options?: SendOptions) => string | null;
  clearCaptions: () => void;
};

const NONE: ReadonlySet<string> = new Set();
/** How many of our captions that already arrived are sent again to a person who joins or comes back. */
const MAX_RESENT = 20;
/** Stands in for the relay's sender tag on transports that have no relay. Never equal to "no sender", which means us. */
const UNKNOWN_SENDER = "unknown";

const without = (ids: ReadonlySet<string>, id: string): ReadonlySet<string> => {
  if (!ids.has(id)) return ids;
  const rest = new Set(ids);
  rest.delete(id);
  return rest;
};
const withId = (ids: ReadonlySet<string>, id: string): ReadonlySet<string> => (ids.has(id) ? ids : new Set(ids).add(id));
/** The transport is working or still trying: a caption can be handed to it. */
const canSend = (status: TransportStatus) => status === "connected" || status === "connecting" || status === "reconnecting";
const seqOf = (caption: Caption) => caption.seq ?? 0;
/** One caption of one person, for remembering what was cleared. */
const keyOf = (caption: Caption) => `${caption.sender ?? ""}:${caption.id}`;

/** A caption of ours and whether its latest version has reached another person. */
type Own = { caption: Caption; delivered: boolean };

export function useCallSession(options: UseCallSessionOptions): UseCallSessionResult {
  const { role, createTransport, onRemoteCaption } = options;

  const [room, setRoom] = useState<string | null>(null);
  const [status, setStatus] = useState<TransportStatus>("idle");
  const [peerPresent, setPeerPresent] = useState(false);
  const [people, setPeople] = useState<number | null>(null);
  const [captions, setCaptions] = useState<readonly Caption[]>([]);
  const [unsent, setUnsent] = useState<ReadonlySet<string>>(NONE);
  const [waiting, setWaiting] = useState<ReadonlySet<string>>(NONE);
  const [queued, setQueued] = useState<ReadonlySet<string>>(NONE);
  const [clears, setClears] = useState(0);

  /* Kept for as long as the person stays with one room, across "Try again"
     and a return to the page: the other side knows our captions by the sender
     tag of this client id and by their version numbers. */
  const identity = useRef<{ room: string; clientId: string } | null>(null);
  /** Our captions in this room, oldest first, each with its latest version. */
  const own = useRef(new Map<string, Own>());
  /** Latest version number of each caption of ours. */
  const versions = useRef(new Map<string, number>());
  /** Captions cleared from this screen. They do not come back when the other side sends them again. */
  const cleared = useRef(new Set<string>());
  const peopleRef = useRef<number | null>(null);
  /** The room the person is in until they leave it, also while the page is kept hidden. */
  const stayingIn = useRef<string | null>(null);
  /** The page was hidden while the call was working: join again when it is shown. */
  const resume = useRef(false);

  const transportRef = useRef<CallTransport | null>(null);
  const roleRef = useRef(role);
  const onRemoteRef = useRef(onRemoteCaption);
  useEffect(() => {
    roleRef.current = role;
    onRemoteRef.current = onRemoteCaption;
  }, [role, onRemoteCaption]);

  const closeTransport = useCallback(() => {
    const transport = transportRef.current;
    if (!transport) return;
    transport.send({ type: "bye", role: roleRef.current });
    transport.close();
    transportRef.current = null;
  }, []);

  const leave = useCallback(() => {
    closeTransport();
    stayingIn.current = null;
    identity.current = null;
    setRoom(null);
    setStatus("idle");
    setPeerPresent(false);
    setPeople(null);
    peopleRef.current = null;
    setWaiting(NONE);
  }, [closeTransport]);

  /**
   * Sends our captions again: everything that has not reached anyone, and the
   * last few that have (for a person who was not there). `history: false`
   * leaves the second part out. The transport paces them; ids and version
   * numbers keep the others from seeing a line twice.
   */
  const resend = useCallback((transport: CallTransport, history: boolean) => {
    const all = [...own.current.values()];
    const recent = new Set(history ? all.filter((one) => one.delivered).slice(-MAX_RESENT) : []);
    for (const one of all) {
      if (!one.delivered || recent.has(one)) transport.send({ type: "caption", caption: one.caption });
    }
  }, []);

  const join = useCallback(
    (requested: string) => {
      const code = normalizeRoom(requested);
      // Tests bring their own transport and plain codes. The server takes generated codes only.
      if (!code || (!createTransport && !isRoomCode(code))) return false;
      closeTransport();

      const sameRoom = identity.current?.room === code;
      if (!sameRoom) {
        identity.current = { room: code, clientId: newClientId() };
        own.current.clear();
        versions.current.clear();
        cleared.current.clear();
        setWaiting(NONE);
        setQueued(NONE);
      }
      const transport = (createTransport ?? createRelayTransport)(code, { clientId: identity.current!.clientId });
      if (!canSend(transport.status)) {
        transport.close();
        stayingIn.current = null;
        identity.current = null;
        setRoom(null);
        setStatus("unsupported");
        setPeerPresent(false);
        setPeople(null);
        return false;
      }

      let dropped = false;
      transport.onStatus?.((next) => {
        setStatus(next);
        if (next === "connected") {
          // The relay forgot us when the connection dropped: introduce ourselves again.
          if (dropped) transport.send({ type: "hello", role: roleRef.current });
          dropped = false;
          // A transport that never says what arrived: the line is on its way now, which is all that can be known.
          if (!transport.onDelivered) setQueued(NONE);
        } else {
          dropped = true;
          setPeerPresent(false);
          setPeople(null);
          peopleRef.current = null;
        }
      });
      transport.onPeople?.((count) => {
        peopleRef.current = count;
        setPeople(count);
        if (count <= 1) setPeerPresent(false);
      });
      transport.onSendFailed?.((message) => {
        if (message.type !== "caption") return;
        const { id } = message.caption;
        // An older version failed after a newer one was written: the newer one decides.
        if (seqOf(message.caption) < (versions.current.get(id) ?? 0)) return;
        setUnsent((ids) => withId(ids, id));
        setQueued((ids) => without(ids, id));
      });
      transport.onHeld?.((message) => {
        if (message.type !== "caption") return;
        setUnsent((ids) => without(ids, message.caption.id));
        setQueued((ids) => withId(ids, message.caption.id));
      });
      transport.onDelivered?.(({ message, delivered }) => {
        if (message.type !== "caption") return;
        const { id } = message.caption;
        const mine = own.current.get(id);
        // The answer is about an older version: the newest is still on its way.
        if (!mine || seqOf(message.caption) < seqOf(mine.caption)) return;
        mine.delivered = delivered > 0;
        // The server took it, so it is not "not sent", whatever an earlier try said.
        setUnsent((ids) => without(ids, id));
        setQueued((ids) => without(ids, id));
        setWaiting((ids) => (delivered > 0 ? without(ids, id) : withId(ids, id)));
      });

      transport.onMessage((message) => {
        if (message.type === "caption") {
          // Without a sender it would count as ours. The relay always stamps one.
          const caption = message.caption.sender ? message.caption : { ...message.caption, sender: UNKNOWN_SENDER };
          if (cleared.current.has(keyOf(caption))) return;
          setCaptions((log) => appendCaption(log, caption));
          onRemoteRef.current?.(caption);
        } else if (message.type === "hello") {
          setPeerPresent(true);
          if (message.ack) return;
          // Answer every hello, so a tab that joins late, or reloads and joins
          // again, always learns that we are here. An ack is never answered.
          transport.send({ type: "hello", role: roleRef.current, ack: true });
          // What we said before they came, or while their connection was down,
          // never reached them.
          resend(transport, true);
        } else {
          // One person left. Others may remain: the count still includes the one who left and us.
          const count = peopleRef.current;
          if (count === null || count <= 2) setPeerPresent(false);
        }
      });

      transportRef.current = transport;
      stayingIn.current = code;
      setRoom(code);
      setStatus(transport.status);
      setPeerPresent(false);
      setPeople(null);
      peopleRef.current = null;
      transport.send({ type: "hello", role: roleRef.current });
      // Back in the same room ("Try again", or the page was shown again): what did not get through goes out now.
      if (sameRoom) resend(transport, false);
      return true;
    },
    [closeTransport, createTransport, resend],
  );

  const send = useCallback((text: string, source: CaptionSource, options: SendOptions = {}) => {
    const transport = transportRef.current;
    const connected = transport !== null && canSend(transport.status);
    if (!connected && !options.showWhenNotJoined) return null;
    // Each version of a growing caption gets the next number, so one that arrives late is ignored.
    const seq = options.id === undefined ? 0 : (versions.current.get(options.id) ?? 0) + 1;
    const caption = createCaption(roleRef.current, source, text, Date.now(), options.id, seq);
    if (!caption) return null;
    versions.current.set(caption.id, seq);
    setCaptions((log) => appendCaption(log, caption));
    if (stayingIn.current !== null) {
      own.current.set(caption.id, { caption, delivered: false });
      // The conversation keeps MAX_CAPTIONS lines: nothing older needs to be sent again.
      if (own.current.size > MAX_CAPTIONS) own.current.delete(own.current.keys().next().value!);
    }
    if (connected) {
      // A growing caption carries its whole text each time, so a later one makes up for a lost one.
      setUnsent((ids) => without(ids, caption.id));
      // Not connected at this moment: the transport holds the line until it is.
      if (transport.status !== "connected") setQueued((ids) => withId(ids, caption.id));
      transport.send({ type: "caption", caption });
    } else if (stayingIn.current !== null) {
      // The room is full, closed or unreachable. The line is on this screen only, and must say so.
      setUnsent((ids) => withId(ids, caption.id));
    }
    return caption.id;
  }, []);

  const clearCaptions = useCallback(() => {
    setCaptions((log) => {
      // What was cleared here stays cleared when the other side sends its recent lines again.
      for (const caption of log) cleared.current.add(keyOf(caption));
      return [];
    });
    setUnsent(NONE);
    setWaiting(NONE);
    setQueued(NONE);
    setClears((count) => count + 1);
    // And it is not sent to a person who joins later.
    own.current.clear();
  }, []);

  /* Next.js keeps a page mounted and hidden when the person goes to another
     page (cacheComponents), and runs effects again when they come back. While
     hidden the connection is closed, so the other side sees us gone; on return
     the same room is joined again with the same client id. Leaving the call
     clears `stayingIn`, and then nothing happens here. */
  const joinRef = useRef(join);
  useEffect(() => {
    joinRef.current = join;
  }, [join]);
  useEffect(() => {
    if (resume.current && stayingIn.current !== null && transportRef.current === null) joinRef.current(stayingIn.current);
    resume.current = false;
    return () => {
      const transport = transportRef.current;
      resume.current = transport !== null && canSend(transport.status);
      closeTransport();
    };
  }, [closeTransport]);

  // Closing or reloading the tab does not run React cleanup: say goodbye here.
  useEffect(() => {
    const onPageHide = () => transportRef.current?.send({ type: "bye", role: roleRef.current });
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  return { room, status, peerPresent, people, captions, unsent, waiting, queued, clears, join, leave, send, clearCaptions };
}
