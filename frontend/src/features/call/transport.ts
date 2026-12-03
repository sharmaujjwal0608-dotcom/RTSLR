/**
 * Call transports.
 *
 * SKELETON. Two stand-ins exist. The relay (bottom of this file) is what the page
 * uses. The loopback is kept for tests: two tabs of the same
 * browser on the same device, joined by a BroadcastChannel. It needs no server
 * and nothing leaves the device, which is enough to build and test the call
 * screen. It is NOT a real call.
 *
 * The real transport (a WebRTC data channel, with a signalling route on the
 * backend and a TURN server) is not written. `createWebRtcTransport` is the
 * place it goes; today it reports "unsupported".
 */

import { parseCallMessage } from "./captions";
import type { CallMessage, CallTransport, TransportStatus } from "./types";

const CHANNEL_PREFIX = "rtslr-call:";

/** Minimal shape of BroadcastChannel, so tests can pass a fake. */
export type ChannelLike = {
  postMessage(data: unknown): void;
  close(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
};

export type LoopbackDeps = {
  createChannel?: (name: string) => ChannelLike;
};

export function isLoopbackSupported(): boolean {
  return typeof BroadcastChannel === "function";
}

class ListenerSet {
  private listeners = new Set<(message: CallMessage) => void>();
  add(listener: (message: CallMessage) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  emit(message: CallMessage): void {
    for (const listener of [...this.listeners]) listener(message);
  }
  clear(): void {
    this.listeners.clear();
  }
}

/** Two tabs, one browser, one device. `room` must already be normalised. */
export function createLoopbackTransport(room: string, deps: LoopbackDeps = {}): CallTransport {
  const listeners = new ListenerSet();
  let status: TransportStatus = "idle";
  let channel: ChannelLike | null = null;

  const factory =
    deps.createChannel ?? (isLoopbackSupported() ? (name: string) => new BroadcastChannel(name) as ChannelLike : null);

  if (!factory || !room) {
    status = "unsupported";
  } else {
    channel = factory(CHANNEL_PREFIX + room);
    channel.onmessage = (event) => {
      const message = parseCallMessage(event.data);
      if (message) listeners.emit(message);
    };
    status = "connected";
  }

  return {
    kind: "loopback",
    get status() {
      return status;
    },
    send(message) {
      if (status !== "connected" || !channel) return;
      channel.postMessage(message);
    },
    onMessage(listener) {
      return listeners.add(listener);
    },
    close() {
      if (status === "closed") return;
      channel?.close();
      channel = null;
      listeners.clear();
      status = "closed";
    },
  };
}

export const WEBRTC_NOT_IMPLEMENTED =
  "Calls between two different devices are not built yet. They need a WebRTC connection and a signalling server.";

/** Placeholder for the real transport. Always "unsupported" today. */
export function createWebRtcTransport(): CallTransport {
  return {
    kind: "webrtc",
    status: "unsupported",
    send() {},
    onMessage() {
      return () => {};
    },
    close() {},
  };
}

/* ------------------------------------------------------------------ */
/* Relay transport: through the RTSLR server (src/app/api/call)         */
/* ------------------------------------------------------------------ */

export type RelayDeps = {
  /** Tests: stand-ins for the browser APIs. */
  createEventSource?: (url: string) => EventSourceLike;
  fetchImpl?: typeof fetch;
  clientId?: string;
};

export type EventSourceLike = {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  close(): void;
};

function newClientId(): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return random.toLowerCase().slice(0, 40);
}

export function isRelaySupported(): boolean {
  return typeof EventSource === "function" && typeof fetch === "function";
}

/**
 * Any two browser windows that opened the page from the same RTSLR server.
 * Messages go to the server and on to the other people in the room; the
 * server keeps nothing. `room` must already be normalised.
 */
export function createRelayTransport(room: string, deps: RelayDeps = {}): CallTransport {
  const listeners = new ListenerSet();
  const clientId = deps.clientId ?? newClientId();
  const url = `/api/call/${encodeURIComponent(room)}`;
  const doFetch = deps.fetchImpl ?? (typeof fetch === "function" ? fetch.bind(globalThis) : null);
  const makeSource =
    deps.createEventSource ?? (typeof EventSource === "function" ? (u: string) => new EventSource(u) as EventSourceLike : null);

  let status: TransportStatus = "idle";
  let source: EventSourceLike | null = null;
  let open = false;
  // Held until our own stream is open, so the answer to our hello is not missed.
  let queue: CallMessage[] = [];

  const post = (message: CallMessage) => {
    void doFetch?.(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client: clientId, message }),
      // Lets the goodbye go out while the page is closing.
      keepalive: true,
    }).catch(() => {
      /* offline: the message is lost; this skeleton does not retry */
    });
  };

  if (!room || !doFetch || !makeSource) {
    status = "unsupported";
  } else {
    source = makeSource(`${url}?client=${clientId}`);
    source.onopen = () => {
      open = true;
      const pending = queue;
      queue = [];
      for (const message of pending) post(message);
    };
    source.onmessage = (event) => {
      let data: unknown;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      const message = parseCallMessage(data);
      if (message) listeners.emit(message);
    };
    status = "connected";
  }

  return {
    kind: "relay",
    get status() {
      return status;
    },
    send(message) {
      if (status !== "connected") return;
      if (open) post(message);
      else queue.push(message);
    },
    onMessage(listener) {
      return listeners.add(listener);
    },
    close() {
      if (status === "closed") return;
      source?.close();
      source = null;
      queue = [];
      listeners.clear();
      status = "closed";
    },
  };
}
