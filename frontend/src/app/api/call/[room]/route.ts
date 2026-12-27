/**
 * Call relay endpoint. See src/features/call/relayHub.ts for who can read a room.
 *
 *   GET  /api/call/{room}?client={id}   server-sent events: messages from the others in the room,
 *                                       "people" (how many are connected), "full" (no place) and
 *                                       "closed" (the server closed the room)
 *   POST /api/call/{room}               { client, message }: forward one message to the others.
 *                                       Refused unless that client's GET stream is open. The answer
 *                                       says in X-Delivered how many others got it.
 *
 * Text only. This code stores and logs nothing. The address of every request holds the room code,
 * and for GET the client id: whoever runs the server can see both, and the text in passing, and
 * the host's own access log may keep the addresses. `next dev` is told not to print them
 * (logging.incomingRequests in next.config.ts).
 */

import type { NextRequest } from "next/server";
import {
  FIRST_READ_MS,
  MAX_CONNECTION_MS,
  MAX_MESSAGE_BYTES,
  STALLED_MS,
  getRelayHub,
  isValidClientId,
  type PublishResult,
} from "@/features/call/relayHub";
import { isRoomCode } from "@/features/call/roomCode";

const HEARTBEAT_MS = 20_000;
/** Text waiting for a reader that has stopped reading. Beyond this the connection is dropped. */
const MAX_WAITING_BYTES = 64 * 1024;

const PUBLISH_ERRORS: Record<Exclude<PublishResult, "sent">, [status: number, body: string]> = {
  bad_message: [400, "Bad message"],
  not_in_room: [403, "Join the room first"],
  too_fast: [429, "Too many messages"],
};

function text(status: number, body: string): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/**
 * Refuse pages from other sites. Browsers send Origin on POST and on cross-site streams, and
 * current ones also say in Sec-Fetch-Site where a request comes from: when that is present, only
 * the site itself ("same-origin") or the person ("none") is let in.
 */
function sameOrigin(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  // Behind a proxy the public name is in X-Forwarded-Host. A page cannot set either header.
  const hosts = [request.headers.get("host"), request.headers.get("x-forwarded-host")?.split(",")[0].trim()];
  try {
    return hosts.includes(new URL(origin).host);
  } catch {
    return false;
  }
}

/** The body as text, or null as soon as it is larger than `maxBytes`. */
async function readCapped(request: NextRequest, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return body + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      void reader.cancel().catch(() => {});
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

/* Without this Next answers HEAD by running GET, which would join the room and never read. */
export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET, POST", "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/call/[room]">) {
  if (!sameOrigin(request)) return text(403, "Forbidden");
  const { room } = await ctx.params;
  const clientId = request.nextUrl.searchParams.get("client");
  if (!isRoomCode(room) || !isValidClientId(clientId)) return text(400, "Bad room or client id");

  const encoder = new TextEncoder();
  const hub = getRelayHub();
  const startedAt = Date.now();

  /* The stream hands out a chunk only when the reader asks for one (highWaterMark 0), so this
     code knows whether anybody is reading. What is written in between waits here. */
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let waiting: Uint8Array[] = [];
  let waitingBytes = 0;
  let waitingSince = 0;
  let wanted = false;
  let everRead = false;
  let done = false;
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let firstRead: ReturnType<typeof setTimeout> | undefined;

  /** Leaves the room and ends the stream. `deliver`: let the reader have what is still waiting. */
  const cleanup = (deliver = true) => {
    if (done) return;
    done = true;
    clearInterval(heartbeat);
    clearTimeout(firstRead);
    request.signal.removeEventListener("abort", onAbort);
    unsubscribe?.();
    try {
      if (deliver) for (const chunk of waiting) controller.enqueue(chunk);
      controller.close();
    } catch {
      /* already closed */
    }
    waiting = [];
  };
  const onAbort = () => cleanup(false);

  const write = (chunk: string) => {
    if (done) return;
    const bytes = encoder.encode(chunk);
    if (wanted) {
      wanted = false;
      try {
        controller.enqueue(bytes);
      } catch {
        cleanup(false);
      }
      return;
    }
    if (waiting.length === 0) waitingSince = Date.now();
    waiting.push(bytes);
    waitingBytes += bytes.byteLength;
    if (waitingBytes > MAX_WAITING_BYTES) cleanup(false);
  };

  const stream = new ReadableStream<Uint8Array>(
    {
      start(streamController) {
        controller = streamController;
        write("retry: 2000\n\n");
        unsubscribe = hub.subscribe(room, clientId, (message) => write(`data: ${JSON.stringify(message)}\n\n`), {
          onPeople: (people) => write(`event: people\ndata: ${people}\n\n`),
          onEvicted: () => {
            write("event: closed\ndata: {}\n\n");
            cleanup();
          },
          // The same client connected again: this stream would get nothing more.
          onReplaced: () => cleanup(),
        });
        if (!unsubscribe) {
          write("event: full\ndata: {}\n\n");
          cleanup();
          return;
        }
        if (done) {
          unsubscribe();
          return;
        }
        heartbeat = setInterval(() => {
          const now = Date.now();
          hub.closeOldRooms();
          if (now - startedAt >= MAX_CONNECTION_MS) cleanup();
          else if (waiting.length > 0 && now - waitingSince >= STALLED_MS) cleanup(false);
          else write(": ping\n\n");
        }, HEARTBEAT_MS);
        firstRead = setTimeout(() => {
          if (!everRead) cleanup(false);
        }, FIRST_READ_MS);
        request.signal.addEventListener("abort", onAbort);
        if (request.signal.aborted) cleanup(false);
      },
      pull() {
        everRead = true;
        const next = waiting.shift();
        if (!next) {
          wanted = true;
          return;
        }
        waitingBytes -= next.byteLength;
        waitingSince = Date.now();
        controller.enqueue(next);
      },
      cancel() {
        cleanup(false);
      },
    },
    new CountQueuingStrategy({ highWaterMark: 0 }),
  );

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/call/[room]">) {
  if (!sameOrigin(request)) return text(403, "Forbidden");
  const { room } = await ctx.params;
  if (!isRoomCode(room)) return text(400, "Bad room");

  const raw = await readCapped(request, MAX_MESSAGE_BYTES);
  if (raw === null) return text(413, "Message too large");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return text(400, "Bad JSON");
  }
  if (typeof body !== "object" || body === null) return text(400, "Bad body");
  const { client, message } = body as { client?: unknown; message?: unknown };
  if (!isValidClientId(client)) return text(400, "Bad client id");

  const { result, delivered } = getRelayHub().send(room, client, message);
  if (result !== "sent") return text(...PUBLISH_ERRORS[result]);
  // With nobody else connected the message is gone: the sender is told, so its screen can say so.
  return new Response(null, { status: 204, headers: { "X-Delivered": String(delivered), "Cache-Control": "no-store" } });
}
