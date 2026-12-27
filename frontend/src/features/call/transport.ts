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

class ListenerSet<T = CallMessage> {
  private listeners = new Set<(value: T) => void>();
  add(listener: (value: T) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  emit(value: T): void {
    for (const listener of [...this.listeners]) listener(value);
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

/** What the session hands to a transport it creates. */
export type TransportOptions = {
  /** The same id for the same room, so the relay stamps the same sender tag after "Try again" or a return to the page. */
  clientId?: string;
};

export type RelayDeps = TransportOptions & {
  /** Tests: stand-ins for the browser APIs. */
  createEventSource?: (url: string) => EventSourceLike;
  fetchImpl?: typeof fetch;
};

export type EventSourceLike = {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onerror?: (() => void) | null;
  /** 2 means the browser has given up (EventSource.CLOSED). */
  readonly readyState?: number;
  /** The relay's own events: "people", "full" and "closed". */
  addEventListener?(type: string, listener: (event: { data: string }) => void): void;
  close(): void;
};

const GAVE_UP = 2;
/**
 * Messages waiting to go out. A growing caption takes one place however often
 * it changes, so this is more than a conversation holds. Beyond it the oldest
 * are reported as not sent.
 */
const MAX_QUEUED = 250;
/** Time between two posts: under the relay's limit (relayHub MESSAGES_PER_SECOND), so a backlog never trips it. */
export const SEND_PACE_MS = 80;
/** After the relay said "too many messages": wait, then send the same message again. */
export const SEND_RETRY_MS = 1000;
const MAX_TRIES = 5;
const TOO_MANY = 429;
/** The relay no longer knows our stream: the browser has not noticed the lost connection yet and will open a new one. */
const NOT_JOINED = 403;
/** A message the server answers with an error is tried this many times. Without any answer it waits for the network. */
const MAX_REFUSALS = 30;
/** EventSource.CONNECTING: the browser is opening the stream again. */
const CONNECTING = 0;

/** The id proves to the relay that a message comes from an open connection, so it must not be guessable. */
export function newClientId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function isRelaySupported(): boolean {
  return typeof EventSource === "function" && typeof fetch === "function";
}

/**
 * Any two browser windows that opened the page from the same RTSLR server.
 * Messages go to the server and on to the other people in the room; the
 * server keeps nothing. The server only accepts generated codes (roomCode.ts).
 */
export function createRelayTransport(room: string, deps: RelayDeps = {}): CallTransport {
  const listeners = new ListenerSet();
  const statusListeners = new ListenerSet<TransportStatus>();
  const peopleListeners = new ListenerSet<number>();
  const failedListeners = new ListenerSet();
  const heldListeners = new ListenerSet<CallMessage>();
  const deliveredListeners = new ListenerSet<{ message: CallMessage; delivered: number }>();
  const clientId = deps.clientId ?? newClientId();
  const url = `/api/call/${encodeURIComponent(room)}`;
  const doFetch = deps.fetchImpl ?? (typeof fetch === "function" ? fetch.bind(globalThis) : null);
  const makeSource =
    deps.createEventSource ?? (typeof EventSource === "function" ? (u: string) => new EventSource(u) as EventSourceLike : null);

  let status: TransportStatus = "idle";
  let source: EventSourceLike | null = null;
  /* Everything goes out through this line, one at a time and in order: while
     our own stream is not open (so the answer to our hello is not missed),
     and when it is, so a burst cannot run into the relay's limit. */
  let outbox: CallMessage[] = [];
  let posting = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let nextPostAt = 0;
  const tries = new WeakMap<CallMessage, number>();
  /** The last post did not get through. Until one does, we count as cut off, even if the browser has not noticed. */
  let cutOff = false;
  /** The last number the relay told us: said again after a loss during which the stream itself stayed open. */
  let lastPeople: number | null = null;

  const setStatus = (next: TransportStatus) => {
    if (status === next || status === "closed") return;
    status = next;
    statusListeners.emit(next);
  };

  const post = (message: CallMessage) =>
    doFetch!(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client: clientId, message }),
      // Lets the goodbye go out while the page is closing.
      keepalive: true,
    });

  const sameCaption = (a: CallMessage, b: CallMessage) => a.type === "caption" && b.type === "caption" && a.caption.id === b.caption.id;

  /** A newer version of a caption takes the place of the one still waiting: only the latest is worth sending. */
  const enqueue = (message: CallMessage) => {
    const at = outbox.findIndex((waiting) => sameCaption(waiting, message));
    if (at !== -1) {
      outbox[at] = message;
      return;
    }
    outbox.push(message);
    if (outbox.length > MAX_QUEUED) failedListeners.emit(outbox.shift()!);
  };

  const postLost = (message: CallMessage, answered: boolean) => {
    const tried = (tries.get(message) ?? 0) + 1;
    tries.set(message, tried);
    nextPostAt = Date.now() + SEND_RETRY_MS;
    if (status === "closed" || !source) return failedListeners.emit(message);
    // A server that keeps refusing one message must not hold up the others for ever. No answer at all: wait for the network.
    if (answered && tried >= MAX_REFUSALS) {
      failedListeners.emit(message);
      return backOnline();
    }
    if (!outbox.some((waiting) => sameCaption(waiting, message))) outbox.unshift(message);
    if (!cutOff) {
      cutOff = true;
      for (const waiting of outbox) heldListeners.emit(waiting);
      setStatus("reconnecting");
    }
  };

  /** A post was answered. If the stream was open all along, nothing else will say that the connection is back. */
  const backOnline = () => {
    if (!cutOff) return;
    cutOff = false;
    if (!source || source.readyState === CONNECTING) return;
    setStatus("connected");
    if (lastPeople !== null) peopleListeners.emit(lastPeople);
  };

  const pump = () => {
    const open = status === "connected" || (cutOff && status === "reconnecting" && source?.readyState !== CONNECTING);
    if (posting || timer !== undefined || !open || outbox.length === 0) return;
    const wait = nextPostAt - Date.now();
    if (wait > 0) {
      timer = setTimeout(() => {
        timer = undefined;
        pump();
      }, wait);
      return;
    }
    const message = outbox.shift()!;
    posting = true;
    nextPostAt = Date.now() + SEND_PACE_MS;
    post(message)
      .then(
        (response) => {
          if (response.status === TOO_MANY) {
            const tried = (tries.get(message) ?? 0) + 1;
            tries.set(message, tried);
            nextPostAt = Date.now() + SEND_RETRY_MS;
            // A newer version that is already waiting makes this one unnecessary.
            if (outbox.some((waiting) => sameCaption(waiting, message))) return;
            if (tried < MAX_TRIES && status !== "closed") outbox.unshift(message);
            else failedListeners.emit(message);
            return;
          }
          if (response.status === NOT_JOINED || response.status >= 500) return postLost(message, true);
          backOnline();
          if (!response.ok) return failedListeners.emit(message);
          // How many others got it. Zero: the server took it and nobody was there to read it.
          const delivered = Number(response.headers.get("X-Delivered") ?? Number.NaN);
          if (Number.isInteger(delivered) && delivered >= 0) deliveredListeners.emit({ message, delivered });
        },
        () => postLost(message, false),
      )
      .finally(() => {
        posting = false;
        pump();
      });
  };

  /** Ends the connection for good and reports what was still waiting. */
  const giveUp = (reason: "full" | "failed" | "closed") => {
    source?.close();
    source = null;
    clearTimeout(timer);
    timer = undefined;
    const lost = outbox;
    outbox = [];
    setStatus(reason);
    for (const message of lost) failedListeners.emit(message);
  };

  if (!room || !doFetch || !makeSource) {
    status = "unsupported";
  } else {
    status = "connecting";
    source = makeSource(`${url}?client=${clientId}`);
    source.onopen = () => {
      cutOff = false;
      setStatus("connected");
      pump();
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
    source.onerror = () => {
      if (!source) return;
      if (source.readyState === GAVE_UP) giveUp("failed");
      else if (status === "connected") setStatus("reconnecting");
    };
    source.addEventListener?.("people", (event) => {
      const people = Number(event.data);
      if (!Number.isInteger(people) || people <= 0) return;
      lastPeople = people;
      peopleListeners.emit(people);
    });
    source.addEventListener?.("full", () => giveUp("full"));
    // The server closed the room (its age, or to make place). Not the same as "no place for you".
    source.addEventListener?.("closed", () => giveUp("closed"));
  }

  return {
    kind: "relay",
    get status() {
      return status;
    },
    send(message) {
      if (status !== "connected" && status !== "connecting" && status !== "reconnecting") return;
      // A goodbye is said while the page closes: it cannot wait in line.
      if (message.type === "bye" && status === "connected") {
        void post(message).catch(() => {});
        return;
      }
      enqueue(message);
      pump();
    },
    onMessage(listener) {
      return listeners.add(listener);
    },
    onStatus(listener) {
      return statusListeners.add(listener);
    },
    onPeople(listener) {
      return peopleListeners.add(listener);
    },
    onSendFailed(listener) {
      return failedListeners.add(listener);
    },
    onHeld(listener) {
      return heldListeners.add(listener);
    },
    onDelivered(listener) {
      return deliveredListeners.add(listener);
    },
    close() {
      if (status === "closed") return;
      source?.close();
      source = null;
      clearTimeout(timer);
      timer = undefined;
      outbox = [];
      for (const set of [listeners, statusListeners, peopleListeners, failedListeners, heldListeners, deliveredListeners]) set.clear();
      status = "closed";
    },
  };
}
