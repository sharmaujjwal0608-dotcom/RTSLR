"use client";

/**
 * React binding for one side of a call: join a room, send captions, receive
 * the other side's captions. Captions are kept in memory only.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { appendCaption, createCaption, normalizeRoom } from "./captions";
import { createRelayTransport } from "./transport";
import type { CallRole, CallTransport, Caption, CaptionSource, TransportStatus } from "./types";

export type UseCallSessionOptions = {
  role: CallRole;
  /** Tests: supply a transport instead of the server relay. */
  createTransport?: (room: string) => CallTransport;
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
  captions: readonly Caption[];
  /** Returns false when the room code is empty or the transport cannot start. */
  join: (room: string) => boolean;
  leave: () => void;
  /**
   * Adds a caption locally and sends it. Returns the caption id, or null when
   * nothing was added. `id` replaces an earlier caption of ours with that id.
   * `showWhenNotJoined` still shows the caption on this screen outside a call.
   */
  send: (text: string, source: CaptionSource, options?: SendOptions) => string | null;
  clearCaptions: () => void;
};

export function useCallSession(options: UseCallSessionOptions): UseCallSessionResult {
  const { role, createTransport, onRemoteCaption } = options;

  const [room, setRoom] = useState<string | null>(null);
  const [status, setStatus] = useState<TransportStatus>("idle");
  const [peerPresent, setPeerPresent] = useState(false);
  const [captions, setCaptions] = useState<readonly Caption[]>([]);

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
    setRoom(null);
    setStatus("idle");
    setPeerPresent(false);
  }, [closeTransport]);

  const join = useCallback(
    (requested: string) => {
      const code = normalizeRoom(requested);
      if (!code) return false;
      closeTransport();

      const transport = (createTransport ?? createRelayTransport)(code);
      if (transport.status !== "connected") {
        transport.close();
        setRoom(null);
        setStatus("unsupported");
        setPeerPresent(false);
        return false;
      }

      transport.onMessage((message) => {
        if (message.type === "caption") {
          setCaptions((log) => appendCaption(log, message.caption));
          onRemoteRef.current?.(message.caption);
        } else if (message.type === "hello") {
          // Answer every hello, so a tab that joins late, or reloads and joins
          // again, always learns that we are here. An ack is never answered.
          if (!message.ack) transport.send({ type: "hello", role: roleRef.current, ack: true });
          setPeerPresent(true);
        } else {
          setPeerPresent(false);
        }
      });

      transportRef.current = transport;
      setRoom(code);
      setStatus("connected");
      setPeerPresent(false);
      transport.send({ type: "hello", role: roleRef.current });
      return true;
    },
    [closeTransport, createTransport],
  );

  const send = useCallback((text: string, source: CaptionSource, options: SendOptions = {}) => {
    const transport = transportRef.current;
    const connected = transport !== null && transport.status === "connected";
    if (!connected && !options.showWhenNotJoined) return null;
    const caption = createCaption(roleRef.current, source, text, Date.now(), options.id);
    if (!caption) return null;
    setCaptions((log) => appendCaption(log, caption));
    if (connected) transport.send({ type: "caption", caption });
    return caption.id;
  }, []);

  const clearCaptions = useCallback(() => setCaptions([]), []);

  useEffect(() => closeTransport, [closeTransport]);

  // Closing or reloading the tab does not run React cleanup: say goodbye here.
  useEffect(() => {
    const onPageHide = () => transportRef.current?.send({ type: "bye", role: roleRef.current });
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  return { room, status, peerPresent, captions, join, leave, send, clearCaptions };
}
