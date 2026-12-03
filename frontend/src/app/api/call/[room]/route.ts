/**
 * Call relay endpoint (skeleton). See src/features/call/relayHub.ts.
 *
 *   GET  /api/call/{room}?client={id}   server-sent events: messages from the others in the room
 *   POST /api/call/{room}               { client, message }: forward one message to the others
 *
 * Text only. Nothing is stored or logged.
 */

import type { NextRequest } from "next/server";
import { normalizeRoom } from "@/features/call/captions";
import { MAX_MESSAGE_BYTES, getRelayHub, isValidClientId } from "@/features/call/relayHub";

const HEARTBEAT_MS = 20_000;

function text(status: number, body: string): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/** The room segment must already be in normalised form. */
function roomOf(value: string): string | null {
  const room = normalizeRoom(value);
  return room && room === value ? room : null;
}

/** Browsers send Origin on POST. Refuse pages from other sites. */
function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/call/[room]">) {
  const room = roomOf((await ctx.params).room);
  const clientId = request.nextUrl.searchParams.get("client");
  if (!room || !isValidClientId(clientId)) return text(400, "Bad room or client id");

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (chunk: string) => controller.enqueue(encoder.encode(chunk));

      const unsubscribe = getRelayHub().subscribe(room, clientId, (message) => {
        write(`data: ${JSON.stringify(message)}\n\n`);
      });
      if (!unsubscribe) {
        write("event: full\ndata: {}\n\n");
        controller.close();
        return;
      }

      write("retry: 2000\n\n");
      const heartbeat = setInterval(() => {
        try {
          write(": ping\n\n");
        } catch {
          cleanup();
        }
      }, HEARTBEAT_MS);

      let done = false;
      cleanup = () => {
        if (done) return;
        done = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      request.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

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
  const room = roomOf((await ctx.params).room);
  if (!room) return text(400, "Bad room");

  const raw = await request.text();
  if (raw.length > MAX_MESSAGE_BYTES) return text(413, "Message too large");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return text(400, "Bad JSON");
  }
  if (typeof body !== "object" || body === null) return text(400, "Bad body");
  const { client, message } = body as { client?: unknown; message?: unknown };
  if (!isValidClientId(client)) return text(400, "Bad client id");

  return getRelayHub().publish(room, client, message) ? new Response(null, { status: 204 }) : text(400, "Bad message");
}
