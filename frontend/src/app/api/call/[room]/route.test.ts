// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { createRoomCode } from "@/features/call/roomCode";
import { createCaption } from "@/features/call/captions";
import { MAX_MESSAGE_BYTES, MESSAGE_BURST } from "@/features/call/relayHub";
import { GET, POST } from "./route";

const HOST = "rtslr.test";
const ctx = (room: string) => ({ params: Promise.resolve({ room }) }) as RouteContext<"/api/call/[room]">;

function listen(room: string, client: string, headers: Record<string, string> = {}) {
  const abort = new AbortController();
  const request = new NextRequest(`https://${HOST}/api/call/${room}?client=${client}`, {
    headers: { host: HOST, ...headers },
    signal: abort.signal,
  });
  return GET(request, ctx(room)).then((response) => {
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let seen = "";
    /** Reads until the text has arrived. */
    const until = async (needle: string) => {
      while (!seen.includes(needle)) {
        const { done, value } = await reader.read();
        if (done) throw new Error(`stream ended without ${needle}: ${seen}`);
        seen += decoder.decode(value);
      }
      return seen;
    };
    return { response, until, leave: () => abort.abort() };
  });
}

const post = (room: string, body: string, headers: Record<string, string> = {}) =>
  POST(new NextRequest(`https://${HOST}/api/call/${room}`, { method: "POST", body, headers: { host: HOST, ...headers } }), ctx(room));

const caption = (client: string, text: string) =>
  JSON.stringify({ client, message: { type: "caption", caption: createCaption("signer", "typed", text)! } });

const A = "client-aaaa";
const B = "client-bbbb";

describe("/api/call/[room]", () => {
  it("passes a message between two people and tells both how many are connected", async () => {
    const room = createRoomCode();
    const a = await listen(room, A);
    await a.until("event: people\ndata: 1");
    const b = await listen(room, B);
    await a.until("event: people\ndata: 2");
    expect((await post(room, caption(A, "hello there"))).status).toBe(204);
    await b.until("hello there");
    b.leave();
    await a.until("event: people\ndata: 1\n\n");
    a.leave();
  });

  it("refuses made-up room codes for listening and for sending", async () => {
    for (const room of ["a", "family-1", "aaaa-aaaaa-aaaa"]) {
      expect((await listen(room, A)).response.status).toBe(400);
      expect((await post(room, caption(A, "x"))).status).toBe(400);
    }
  });

  it("refuses a sender who is not connected to the room", async () => {
    const room = createRoomCode();
    const a = await listen(room, A);
    expect((await post(room, caption(B, "forged"))).status).toBe(403);
    a.leave();
    expect((await post(room, caption(A, "after leaving"))).status).toBe(403);
  });

  it("refuses other sites, large bodies and floods", async () => {
    const room = createRoomCode();
    const a = await listen(room, A);
    expect((await listen(room, B, { origin: "https://evil.test" })).response.status).toBe(403);
    expect((await listen(room, B, { "sec-fetch-site": "cross-site" })).response.status).toBe(403);
    expect((await post(room, caption(A, "x"), { origin: "https://evil.test" })).status).toBe(403);
    expect((await post(room, caption(A, "x"), { origin: `https://${HOST}` })).status).toBe(204);
    // Two bytes per letter: the limit counts bytes, not letters.
    expect((await post(room, "é".repeat(MAX_MESSAGE_BYTES / 2 + 1))).status).toBe(413);
    const codes: number[] = [];
    for (let i = 0; i < MESSAGE_BURST + 5; i += 1) codes.push((await post(room, caption(A, `m${i}`))).status);
    expect(codes).toContain(429);
    a.leave();
  });

  it("drops a listener that stops reading instead of storing text for it without end", async () => {
    const room = createRoomCode();
    await listen(room, B); // never read again
    const senders = ["client-1111", "client-2222", "client-3333", "client-4444"];
    const open = await Promise.all(senders.map((id) => listen(room, id)));
    for (const { until } of open) void until("never sent").catch(() => {}); // these keep reading
    // Four people within their burst: about 100 KB, more than may wait for one reader.
    for (let i = 0; i < MESSAGE_BURST; i += 1) await Promise.all(senders.map((id) => post(room, caption(id, "é".repeat(280)))));
    const hello = (id: string) => post(room, JSON.stringify({ client: id, message: { type: "hello", role: "speaker" } }));
    expect((await hello(B)).status).toBe(403);
    expect((await hello(senders[0])).status).not.toBe(403);
    for (const { leave } of open) leave();
  });
});
