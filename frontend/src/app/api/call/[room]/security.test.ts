// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCaption } from "@/features/call/captions";
import { FIRST_READ_MS, MAX_CONNECTION_MS, MAX_ROOM_AGE_MS, STALLED_MS, getRelayHub } from "@/features/call/relayHub";
import { createRoomCode } from "@/features/call/roomCode";
import * as route from "./route";

/** The parts of the security review of Call (F1, F2, F5, F7, F8) that are about the HTTP route. */

const HOST = "rtslr.test";
const ctx = (room: string) => ({ params: Promise.resolve({ room }) }) as RouteContext<"/api/call/[room]">;
const A = "client-aaaa";
const B = "client-bbbb";

async function listen(room: string, client: string, headers: Record<string, string> = {}) {
  const abort = new AbortController();
  const request = new NextRequest(`https://${HOST}/api/call/${room}?client=${client}`, { headers: { host: HOST, ...headers }, signal: abort.signal });
  const response = await route.GET(request, ctx(room));
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let seen = "";
  let ended = false;
  const until = async (needle: string) => {
    while (!seen.includes(needle)) {
      const { done, value } = await reader.read();
      if (done) throw new Error(`stream ended without ${needle}: ${seen}`);
      seen += decoder.decode(value);
    }
    return seen;
  };
  /** Reads to the end of the stream and returns everything that came. */
  const toEnd = async () => {
    while (!ended) {
      const { done, value } = await reader.read();
      if (done) ended = true;
      else seen += decoder.decode(value);
    }
    return seen;
  };
  return { response, until, toEnd, leave: () => abort.abort() };
}

const post = (room: string, client: string, text: string, headers: Record<string, string> = {}) =>
  route.POST(
    new NextRequest(`https://${HOST}/api/call/${room}`, {
      method: "POST",
      body: JSON.stringify({ client, message: { type: "caption", caption: createCaption("signer", "typed", text)! } }),
      headers: { host: HOST, ...headers },
    }),
    ctx(room),
  );

const fakeClock = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });

afterEach(() => vi.useRealTimers());

describe("F1: a connection that is never read", () => {
  it("answers HEAD with 405 and joins nothing", async () => {
    expect(typeof (route as Record<string, unknown>).HEAD).toBe("function");
    const head = (route as unknown as { HEAD: () => Response }).HEAD();
    expect(head.status).toBe(405);
    expect(head.headers.get("allow")).toBe("GET, POST");
    expect(head.body).toBeNull();
  });

  it("leaves the room by itself when nobody starts reading", async () => {
    fakeClock();
    const room = createRoomCode();
    await listen(room, A); // the answer is never read
    expect(getRelayHub().clientCount(room)).toBe(1);
    await vi.advanceTimersByTimeAsync(FIRST_READ_MS + 1);
    expect(getRelayHub().clientCount(room)).toBe(0);
    expect((await post(room, A, "x")).status).toBe(403);
  });

  it("stays when it is being read", async () => {
    fakeClock();
    const room = createRoomCode();
    const a = await listen(room, A);
    await a.until("event: people\ndata: 1");
    void a.until("never sent").catch(() => {}); // keeps reading
    await vi.advanceTimersByTimeAsync(FIRST_READ_MS + STALLED_MS + 1);
    expect(getRelayHub().clientCount(room)).toBe(1);
    a.leave();
    expect(getRelayHub().clientCount(room)).toBe(0);
  });

  it("drops a reader that stopped taking what waits for it", async () => {
    fakeClock();
    const room = createRoomCode();
    const a = await listen(room, A);
    await a.until("event: people\ndata: 1"); // read once, then never again
    const b = await listen(room, B);
    void b.until("never sent").catch(() => {});
    await post(room, B, "is anyone reading?");
    await vi.advanceTimersByTimeAsync(STALLED_MS + 20_000 + 1);
    expect(getRelayHub().clientCount(room)).toBe(1);
    expect((await post(room, A, "x")).status).toBe(403);
    b.leave();
  });

  it("ends a connection at its maximum age, so the page connects again", async () => {
    fakeClock();
    const room = createRoomCode();
    const a = await listen(room, A);
    const whole = a.toEnd();
    await vi.advanceTimersByTimeAsync(MAX_CONNECTION_MS - 60_000);
    expect(getRelayHub().clientCount(room)).toBe(1);
    await vi.advanceTimersByTimeAsync(60_000 + 20_000);
    const text = await whole;
    expect(getRelayHub().clientCount(room)).toBe(0);
    // Ended plainly: no "full" and no "closed", so the browser tries again after `retry`.
    expect(text).toContain("retry: 2000");
    expect(text).not.toContain("event: full");
    expect(text).not.toContain("event: closed");
  });
});

describe("F2: the answer to a sender", () => {
  it("says how many others got the message", async () => {
    const room = createRoomCode();
    const a = await listen(room, A);
    await a.until("data: 1");
    const alone = await post(room, A, "anyone?");
    expect([alone.status, alone.headers.get("x-delivered")]).toEqual([204, "0"]);
    const b = await listen(room, B);
    void b.until("never sent").catch(() => {});
    const together = await post(room, A, "hello");
    expect([together.status, together.headers.get("x-delivered")]).toEqual([204, "1"]);
    a.leave();
    b.leave();
  });
});

describe("F3: what the others receive", () => {
  it("carries a sender tag and never the client id", async () => {
    const room = createRoomCode();
    const a = await listen(room, A);
    const b = await listen(room, B);
    await b.until("data: 2");
    await post(room, A, "tagged");
    const seen = await b.until("tagged");
    expect(seen).toMatch(/"sender":"[a-z0-9]{6,32}"/);
    expect(seen).not.toContain(A);
    a.leave();
    b.leave();
  });
});

describe("F5: the same client connects twice", () => {
  it("ends the first stream and keeps the second in the room", async () => {
    const room = createRoomCode();
    const first = await listen(room, A);
    await first.until("data: 1");
    const second = await listen(room, A);
    await first.toEnd();
    expect(getRelayHub().clientCount(room)).toBe(1);
    const b = await listen(room, B);
    await post(room, B, "to the second stream");
    await second.until("to the second stream");
    second.leave();
    b.leave();
  });
});

describe("F7: a room the server closed", () => {
  it("is told as closed, and a room without place as full", async () => {
    fakeClock();
    const room = createRoomCode();
    const a = await listen(room, A);
    await a.until("data: 1");
    vi.setSystemTime(Date.now() + MAX_ROOM_AGE_MS);
    getRelayHub().closeOldRooms();
    const text = await a.toEnd();
    expect(text).toContain("event: closed");
    expect(text).not.toContain("event: full");
    vi.useRealTimers();

    const crowded = createRoomCode();
    const open = await Promise.all(Array.from({ length: 6 }, (_, i) => listen(crowded, `client-000${i}`)));
    const extra = await (await listen(crowded, "client-extra")).toEnd();
    expect(extra).toContain("event: full");
    expect(extra).not.toContain("event: closed");
    for (const one of open) one.leave();
  });
});

describe("F8: where a request comes from", () => {
  it("lets in the site itself and the person, and refuses every other Sec-Fetch-Site", async () => {
    const room = createRoomCode();
    const a = await listen(room, A, { "sec-fetch-site": "same-origin" });
    expect(a.response.status).toBe(200);
    for (const site of ["same-site", "cross-site", "anything-else"]) {
      expect((await listen(room, B, { "sec-fetch-site": site })).response.status, site).toBe(403);
      expect((await post(room, A, "x", { "sec-fetch-site": site })).status, site).toBe(403);
    }
    expect((await post(room, A, "x", { "sec-fetch-site": "same-origin", origin: `https://${HOST}` })).status).toBe(204);
    expect((await post(room, A, "x", { "sec-fetch-site": "none" })).status).toBe(204);
    expect((await post(room, A, "x")).status).toBe(204); // a browser too old to send the header
    // The header does not replace the Origin check.
    expect((await post(room, A, "x", { "sec-fetch-site": "same-origin", origin: "https://evil.test" })).status).toBe(403);
    a.leave();
  });
});
