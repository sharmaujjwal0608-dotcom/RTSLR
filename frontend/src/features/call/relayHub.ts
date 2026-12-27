/**
 * In-memory relay for call messages. Runs on the server (the route handler in
 * src/app/api/call/[room]/route.ts) and passes text between the people in a room.
 *
 * Who can read a room: the people whose connection is open in it, and nobody
 * else. The room code is the key, so it is long and generated (roomCode.ts).
 * Every open connection is counted and the number is told to everyone in the
 * room, so nobody can listen unseen. Only an open connection can send, and its
 * messages always carry the role it first announced and a sender tag that the
 * hub makes from its client id (the id itself is never passed on: it is what
 * lets a client send). A room is closed when it is older than MAX_ROOM_AGE_MS.
 *
 * WHAT THE OPERATOR CAN SEE. Whoever runs the server process can read the text
 * while it passes, and the room code and client id are in the address of each
 * request, so they are in any access log the host keeps.
 *
 * LIMITS. It lives in the memory of one server process and stores nothing. It
 * does not work on serverless or multi-instance hosting, has no accounts, and
 * has no encryption beyond the page's own HTTPS: the server itself sees the
 * text while passing it on. It does not limit connections per address; that
 * belongs in the host's proxy. The real design is a WebRTC data channel with a
 * signalling server.
 */

import { createHmac, randomBytes } from "node:crypto";
import { parseCallMessage } from "./captions";
import type { CallMessage, CallRole } from "./types";

export const MAX_ROOMS = 200;
export const MAX_CLIENTS_PER_ROOM = 6;
export const MAX_MESSAGE_BYTES = 4096;

/** A sentence that is being spoken updates its caption several times a second. */
export const MESSAGES_PER_SECOND = 15;
export const MESSAGE_BURST = 40;
/** When all rooms are taken, a room where someone has waited alone this long makes place. */
export const LONELY_ROOM_MS = 120_000;
/** A connection nobody has started to read by now is dropped: it was never a listener. */
export const FIRST_READ_MS = 15_000;
/** A reader that has taken nothing for this long, with text waiting, is dropped. */
export const STALLED_MS = 45_000;
/** The server ends a connection of this age. The page connects again by itself and loses nothing. */
export const MAX_CONNECTION_MS = 30 * 60_000;
/** No call lasts longer than this. The people in it are told the room is closed. */
export const MAX_ROOM_AGE_MS = 8 * 60 * 60 * 1000;

const CLIENT_ID = /^[a-z0-9-]{8,40}$/;

export function isValidClientId(value: unknown): value is string {
  return typeof value === "string" && CLIENT_ID.test(value);
}

export type SubscribeOptions = {
  /** Told how many connections are open in the room, now and at every change. */
  onPeople?: (people: number) => void;
  /** The hub closed the room (to make place, or because of its age). The connection should be closed. */
  onEvicted?: () => void;
  /** A newer connection with the same client id took this one's place. It should be closed. */
  onReplaced?: () => void;
};

export type PublishResult = "sent" | "bad_message" | "not_in_room" | "too_fast";
/** `delivered`: how many other connections the message was handed to. */
export type Delivery = { result: PublishResult; delivered: number };

type Client = SubscribeOptions & {
  send: (message: CallMessage) => void;
  /** Stamped on this client's captions. The same client id gets the same tag again after a reconnect. */
  tag: string;
  /** Set by the client's first message and fixed from then on. */
  role: CallRole | null;
  tokens: number;
  refilledAt: number;
};

type Room = { clients: Map<string, Client>; createdAt: number; /** Last time the number of people changed. */ changedAt: number };

export class RelayHub {
  private rooms = new Map<string, Room>();
  /** Made new with every server process, so a tag cannot be traced back to a client id. */
  private readonly tagKey = randomBytes(32);

  private tagFor(code: string, clientId: string): string {
    return createHmac("sha256", this.tagKey).update(`${code}\n${clientId}`).digest("hex").slice(0, 16);
  }

  constructor(private readonly now: () => number = () => Date.now()) {}

  /** Returns an unsubscribe function, or null when the room or the hub is full. */
  subscribe(
    code: string,
    clientId: string,
    send: (message: CallMessage) => void,
    options: SubscribeOptions = {},
  ): (() => void) | null {
    this.closeOldRooms();
    let room = this.rooms.get(code);
    if (!room) {
      if (this.rooms.size >= MAX_ROOMS && !this.evictLonelyRoom()) return null;
      room = { clients: new Map(), createdAt: this.now(), changedAt: this.now() };
      this.rooms.set(code, room);
    }
    const { clients } = room;
    const earlier = clients.get(clientId);
    if (!earlier && clients.size >= MAX_CLIENTS_PER_ROOM) return null;

    const client: Client = {
      ...options,
      send,
      tag: this.tagFor(code, clientId),
      role: earlier?.role ?? null,
      // A second stream must not be a way around the limit.
      tokens: earlier?.tokens ?? MESSAGE_BURST,
      refilledAt: earlier?.refilledAt ?? this.now(),
    };
    clients.set(clientId, client);
    // The earlier stream of this client would stay open with nothing coming: have it closed.
    try {
      earlier?.onReplaced?.();
    } catch {
      /* its own cleanup */
    }
    this.announcePeople(room);

    return () => {
      const current = this.rooms.get(code);
      // A reconnect may have replaced this entry already: leave the new one alone.
      if (!current || current.clients.get(clientId) !== client) return;
      current.clients.delete(clientId);
      if (current.clients.size === 0) {
        this.rooms.delete(code);
        return;
      }
      if (client.role) this.deliver(current, clientId, { type: "bye", role: client.role });
      this.announcePeople(current);
    };
  }

  /** Validates and forwards to everyone else in the room. Only a client that is in the room can send. */
  publish(code: string, fromClientId: string, raw: unknown): PublishResult {
    return this.send(code, fromClientId, raw).result;
  }

  /** `publish`, and says how many others got the message: with nobody there it is gone, and the sender must know. */
  send(code: string, fromClientId: string, raw: unknown): Delivery {
    this.closeOldRooms();
    const refused = (result: PublishResult): Delivery => ({ result, delivered: 0 });
    const room = this.rooms.get(code);
    const sender = room?.clients.get(fromClientId);
    if (!room || !sender) return refused("not_in_room");
    if (!this.takeToken(sender)) return refused("too_fast");
    const message = parseCallMessage(raw);
    if (!message) return refused("bad_message");

    sender.role ??= message.type === "caption" ? message.caption.from : message.role;
    const role = sender.role;
    const delivered = this.deliver(
      room,
      fromClientId,
      message.type === "caption"
        ? // Role and sender are what the hub knows, never what the message claims.
          { ...message, caption: { ...message.caption, from: role, sender: sender.tag } }
        : { ...message, role },
    );
    return { result: "sent", delivered };
  }

  /** Closes every room that has reached its maximum age. Called on each use; the route also calls it on a timer. */
  closeOldRooms(): void {
    const before = this.now() - MAX_ROOM_AGE_MS;
    for (const [code, room] of [...this.rooms]) {
      if (room.createdAt <= before) this.closeRoom(code, room);
    }
  }

  private closeRoom(code: string, room: Room): void {
    this.rooms.delete(code);
    for (const client of room.clients.values()) {
      try {
        client.onEvicted?.();
      } catch {
        /* a closed stream */
      }
    }
  }

  clientCount(code: string): number {
    return this.rooms.get(code)?.clients.size ?? 0;
  }

  private takeToken(client: Client): boolean {
    const now = this.now();
    client.tokens = Math.min(MESSAGE_BURST, client.tokens + ((now - client.refilledAt) / 1000) * MESSAGES_PER_SECOND);
    client.refilledAt = now;
    if (client.tokens < 1) return false;
    client.tokens -= 1;
    return true;
  }

  private evictLonelyRoom(): boolean {
    const before = this.now() - LONELY_ROOM_MS;
    for (const [code, room] of this.rooms) {
      if (room.clients.size > 1 || room.changedAt > before) continue;
      this.closeRoom(code, room);
      return true;
    }
    return false;
  }

  private announcePeople(room: Room): void {
    room.changedAt = this.now();
    const people = room.clients.size;
    for (const client of [...room.clients.values()]) {
      try {
        client.onPeople?.(people);
      } catch {
        /* a closed stream: its own cleanup removes it */
      }
    }
  }

  private deliver(room: Room, fromClientId: string, message: CallMessage): number {
    let delivered = 0;
    for (const [id, client] of [...room.clients]) {
      if (id === fromClientId) continue;
      try {
        client.send(message);
        delivered += 1;
      } catch {
        /* a closed stream: its own cleanup removes it */
      }
    }
    return delivered;
  }
}

const GLOBAL_KEY = "__rtslrCallRelayHub";

/**
 * One hub per server process. In development it is kept across hot reloads,
 * except when this file itself was reloaded: a hub made by the older code
 * would lack what the newer code calls, so it is replaced and its rooms end.
 */
export function getRelayHub(): RelayHub {
  const store = globalThis as typeof globalThis & { [GLOBAL_KEY]?: unknown };
  if (!(store[GLOBAL_KEY] instanceof RelayHub)) store[GLOBAL_KEY] = new RelayHub();
  return store[GLOBAL_KEY] as RelayHub;
}
