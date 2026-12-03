/**
 * In-memory relay for call messages. Runs on the server (the route handler in
 * src/app/api/call/[room]/route.ts) and passes text between the people in a room.
 *
 * SKELETON. It lives in the memory of one server process: it works with
 * `next dev` and a single `next start`, and stores nothing. It does not work
 * on serverless or multi-instance hosting, has no accounts and no encryption
 * beyond the page's own HTTPS. Anyone who knows a room code can join the room.
 * The real design is a WebRTC data channel with a signalling server.
 */

import { parseCallMessage } from "./captions";
import type { CallMessage, CallRole } from "./types";

export const MAX_ROOMS = 200;
export const MAX_CLIENTS_PER_ROOM = 6;
export const MAX_MESSAGE_BYTES = 4096;

const CLIENT_ID = /^[a-z0-9-]{8,40}$/;

export function isValidClientId(value: unknown): value is string {
  return typeof value === "string" && CLIENT_ID.test(value);
}

type Client = {
  send: (message: CallMessage) => void;
  /** Learnt from the client's own hello, so a dropped connection can be announced. */
  role: CallRole | null;
};

export class RelayHub {
  private rooms = new Map<string, Map<string, Client>>();

  /** Returns an unsubscribe function, or null when the room or the hub is full. */
  subscribe(room: string, clientId: string, send: (message: CallMessage) => void): (() => void) | null {
    let clients = this.rooms.get(room);
    if (!clients) {
      if (this.rooms.size >= MAX_ROOMS) return null;
      clients = new Map();
      this.rooms.set(room, clients);
    }
    if (!clients.has(clientId) && clients.size >= MAX_CLIENTS_PER_ROOM) return null;

    const client: Client = { send, role: clients.get(clientId)?.role ?? null };
    clients.set(clientId, client);

    return () => {
      const current = this.rooms.get(room);
      // A reconnect may have replaced this entry already: leave the new one alone.
      if (!current || current.get(clientId) !== client) return;
      current.delete(clientId);
      if (current.size === 0) this.rooms.delete(room);
      else if (client.role) this.deliver(room, clientId, { type: "bye", role: client.role });
    };
  }

  /** Validates and forwards to everyone else in the room. False when rejected. */
  publish(room: string, fromClientId: string, raw: unknown): boolean {
    const message = parseCallMessage(raw);
    if (!message) return false;
    const sender = this.rooms.get(room)?.get(fromClientId);
    if (sender && message.type === "hello") sender.role = message.role;
    this.deliver(room, fromClientId, message);
    return true;
  }

  clientCount(room: string): number {
    return this.rooms.get(room)?.size ?? 0;
  }

  private deliver(room: string, fromClientId: string, message: CallMessage): void {
    const clients = this.rooms.get(room);
    if (!clients) return;
    for (const [id, client] of clients) {
      if (id === fromClientId) continue;
      try {
        client.send(message);
      } catch {
        /* a closed stream: its own cleanup removes it */
      }
    }
  }
}

const GLOBAL_KEY = "__rtslrCallRelayHub";

/** One hub per server process, kept across dev hot reloads. */
export function getRelayHub(): RelayHub {
  const store = globalThis as typeof globalThis & { [GLOBAL_KEY]?: RelayHub };
  store[GLOBAL_KEY] ??= new RelayHub();
  return store[GLOBAL_KEY];
}
