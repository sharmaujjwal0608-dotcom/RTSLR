import { act, cleanup, render, renderHook } from "@testing-library/react";
import { Activity, StrictMode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createRelayTransport,
  useCallSession,
  type CallMessage,
  type CallTransport,
  type TransportStatus,
  type UseCallSessionResult,
} from "@/features/call";
import { RelayHub } from "@/features/call/relayHub";
import { SEND_PACE_MS, SEND_RETRY_MS } from "@/features/call/transport";
import type { CommitEvent } from "@/types/recognition";
import { useCallSigning } from "./useCallSigning";

/**
 * The findings of the independent review of Call, each as a test: a real
 * session and a real relay transport on both sides, joined by a real hub. Only
 * the network between them is stood in for (`world`).
 */

const CODE = "abcd-efgh2-jkmn3";

type Source = {
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onerror: (() => void) | null;
  readyState: number;
  addEventListener: (type: string, listener: (event: { data: string }) => void) => void;
  close: () => void;
  client: string;
  /** The stream opens. */
  open: () => void;
  /** The connection drops and the browser will try again. */
  drop: () => void;
  /** The browser gives up. */
  die: () => void;
};

function world() {
  const clock = { now: 0, step: 1000 };
  const hub = new RelayHub(() => (clock.now += clock.step));
  const sources: Source[] = [];
  const posted: CallMessage[] = [];
  const net = { down: false };
  const createTransport = (room: string, options: { clientId?: string }): CallTransport =>
    createRelayTransport(room, {
      clientId: options.clientId,
      createEventSource: (url) => {
        const client = new URL(url, "http://x").searchParams.get("client")!;
        const events: Record<string, (event: { data: string }) => void> = {};
        let leave: (() => void) | null = null;
        const source: Source = {
          onopen: null, onmessage: null, onerror: null, readyState: 0, client,
          addEventListener: (type, listener) => void (events[type] = listener),
          close: () => {
            source.readyState = 2;
            leave?.();
          },
          open: () => {
            leave = hub.subscribe(room, client, (m) => source.onmessage?.({ data: JSON.stringify(m) }), {
              onPeople: (people) => events.people?.({ data: String(people) }),
            });
            source.readyState = 1;
            source.onopen?.();
          },
          drop: () => {
            leave?.();
            source.readyState = 0;
            source.onerror?.();
          },
          die: () => {
            leave?.();
            source.readyState = 2;
            source.onerror?.();
          },
        };
        sources.push(source);
        return source;
      },
      fetchImpl: (async (_url: string, init: RequestInit) => {
        if (net.down) throw new Error("network");
        const body = JSON.parse(init.body as string) as { client: string; message: CallMessage };
        posted.push(body.message);
        const answer = hub.send(room, body.client, body.message);
        const status = answer.result === "sent" ? 204 : answer.result === "too_fast" ? 429 : 403;
        return new Response(null, { status, headers: { "X-Delivered": String(answer.delivered) } });
      }) as unknown as typeof fetch,
    });
  return { clock, hub, sources, posted, net, createTransport };
}
type World = ReturnType<typeof world>;

/** Lets posts, their answers and the pause between them run. */
const settle = (ms = 30) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))));
const texts = (call: UseCallSessionResult) => call.captions.map((caption) => caption.text);
const sign = (label: string) => ({ classId: `fs-${label}`, label, timestamp: 1, modelId: "m" }) as unknown as CommitEvent;

/** A signer and a speaker in one room, both connected. */
async function two(w: World) {
  const a = renderHook(() => {
    const call = useCallSession({ role: "signer", createTransport: w.createTransport });
    return { call, signed: useCallSigning(call.send, call.clears) };
  });
  const b = renderHook(() => useCallSession({ role: "speaker", createTransport: w.createTransport }));
  await act(async () => void a.result.current.call.join(CODE));
  await act(async () => w.sources[0].open());
  await act(async () => void b.result.current.join(CODE));
  await act(async () => w.sources[1].open());
  await settle(250);
  return { a: () => a.result.current.call, signed: (label: string) => act(async () => a.result.current.signed(sign(label))), b: () => b.result.current };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("1: the page is kept hidden and shown again", () => {
  async function hiddenAndShown(strict: boolean) {
    const w = world();
    let call!: UseCallSessionResult;
    function Page() {
      const [make] = useState(() => w.createTransport);
      call = useCallSession({ role: "signer", createTransport: make });
      return null;
    }
    const page = (mode: "visible" | "hidden") => {
      const tree = <Activity mode={mode}><Page /></Activity>;
      return strict ? <StrictMode>{tree}</StrictMode> : tree;
    };
    const view = render(page("visible"));
    const other = renderHook(() => useCallSession({ role: "speaker", createTransport: w.createTransport }));
    await act(async () => void call.join(CODE));
    await act(async () => w.sources.at(-1)!.open());
    await act(async () => void other.result.current.join(CODE));
    await act(async () => w.sources.at(-1)!.open());
    await settle(250);
    return { w, view, page, call: () => call, other: () => other.result.current };
  }

  it.each([["plain", false], ["in Strict Mode", true]])("joins the same room again with the same client id (%s)", async (_name, strict) => {
    const { w, view, page, call, other } = await hiddenAndShown(strict);
    const mine = w.sources.find((source) => source.readyState === 1)!.client;
    expect(other().peerPresent).toBe(true);
    expect(w.hub.clientCount(CODE)).toBe(2);

    view.rerender(page("hidden"));
    await settle();
    // While away the other person sees us gone.
    expect(w.hub.clientCount(CODE)).toBe(1);
    expect(other().peerPresent).toBe(false);

    const before = w.sources.length;
    view.rerender(page("visible"));
    await settle();
    expect(w.sources.length).toBeGreaterThan(before);
    expect(w.sources.at(-1)!.client).toBe(mine);
    await act(async () => w.sources.at(-1)!.open());
    await settle(250);
    expect(call().room).toBe(CODE);
    expect(call().status).toBe("connected");
    expect(w.hub.clientCount(CODE)).toBe(2);
    expect(other().peerPresent).toBe(true);
    expect(call().peerPresent).toBe(true);

    await act(async () => void call().send("back again", "typed"));
    await settle(250);
    expect(texts(other())).toEqual(["back again"]);
    expect(call().unsent.size).toBe(0);
  });

  it("does nothing on return when the person had left the call", async () => {
    const { w, view, page, call } = await hiddenAndShown(false);
    await act(async () => call().leave());
    const before = w.sources.length;
    view.rerender(page("hidden"));
    await settle();
    view.rerender(page("visible"));
    await settle();
    expect(w.sources).toHaveLength(before);
    expect(call().room).toBeNull();
    expect(w.hub.clientCount(CODE)).toBe(1);
  });
});

describe("2: Try again in the same room", () => {
  it("keeps the client id and the version numbers, so a growing message goes on growing for the other person", async () => {
    const w = world();
    const { a, b, signed } = await two(w);
    await signed("H");
    await signed("E");
    await signed("L");
    await settle(400);
    expect(texts(b())).toEqual(["HEL"]);

    await act(async () => w.sources[0].die());
    expect(a().status).toBe("failed");
    await act(async () => void a().join(CODE)); // what "Try again" does
    expect(w.sources.at(-1)!.client).toBe(w.sources[0].client);
    await act(async () => w.sources.at(-1)!.open());
    await settle(250);
    await signed("L");
    await signed("O");
    await settle(400);
    expect(texts(a())).toEqual(["HELLO"]);
    expect(texts(b())).toEqual(["HELLO"]);
    expect(a().unsent.size).toBe(0);
  });

  it("starts afresh in another room", async () => {
    const w = world();
    const { a } = await two(w);
    await act(async () => void a().send("for the first room", "typed"));
    await settle(250);
    await act(async () => void a().join("wxyz-abcd2-efgh3"));
    expect(w.sources.at(-1)!.client).not.toBe(w.sources[0].client);
    await act(async () => w.sources.at(-1)!.open());
    await settle(250);
    expect(w.posted.filter((m) => m.type === "caption")).toHaveLength(1);
  });
});

describe("3: after a spell without connection", () => {
  it("posts only the newest version of a growing caption", async () => {
    const w = world();
    const { a, b } = await two(w);
    await act(async () => w.sources[0].drop());
    expect(a().status).toBe("reconnecting");
    let id: string | undefined;
    await act(async () => {
      for (let i = 1; i <= 50; i += 1) id = a().send("word ".repeat(i), "speech", { id }) ?? id;
    });
    w.clock.step = 5; // the relay's clock barely moves: a burst of 50 would be refused
    const before = w.posted.length;
    await act(async () => w.sources[0].open());
    await settle(400);
    expect(w.posted.slice(before).filter((m) => m.type === "caption")).toHaveLength(1);
    expect(b().captions[0].text.split(" ")).toHaveLength(50);
    expect(a().unsent.size).toBe(0);
  });

  it("leaves a pause between posts and sends a refused message again instead of losing it", async () => {
    vi.useFakeTimers();
    const answers = [204, 429, 204, 204];
    const bodies: string[] = [];
    const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push((JSON.parse(init.body as string) as { message: { caption: { text: string } } }).message.caption.text);
      return new Response(null, { status: answers.shift() ?? 204, headers: { "X-Delivered": "1" } });
    });
    const source = { onopen: null as (() => void) | null, onmessage: null, close: vi.fn() };
    const transport = createRelayTransport("room1", { clientId: "client-aaaa", fetchImpl: fetchImpl as unknown as typeof fetch, createEventSource: () => source });
    const failed: CallMessage[] = [];
    const delivered: string[] = [];
    transport.onSendFailed!((m) => failed.push(m));
    transport.onDelivered!(({ message }) => message.type === "caption" && delivered.push(message.caption.text));
    source.onopen!();
    const caption = (text: string) => ({ type: "caption", caption: { id: text, from: "signer", source: "typed", text, sentAt: 1 } }) as CallMessage;
    for (const text of ["one", "two", "three"]) transport.send(caption(text));

    await vi.advanceTimersByTimeAsync(0);
    expect(bodies).toEqual(["one"]);
    await vi.advanceTimersByTimeAsync(SEND_PACE_MS - 1);
    expect(bodies).toEqual(["one"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(bodies).toEqual(["one", "two"]); // refused: 429
    await vi.advanceTimersByTimeAsync(SEND_RETRY_MS - 1);
    expect(bodies).toEqual(["one", "two"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(bodies).toEqual(["one", "two", "two"]);
    await vi.advanceTimersByTimeAsync(SEND_PACE_MS);
    expect(bodies).toEqual(["one", "two", "two", "three"]);
    expect(delivered).toEqual(["one", "two", "three"]);
    expect(failed).toEqual([]);
  });
});

describe("4: more lines waiting than the resend limit", () => {
  it("sends every line that reached nobody when the other person joins", async () => {
    const w = world();
    const a = renderHook(() => useCallSession({ role: "signer", createTransport: w.createTransport }));
    const b = renderHook(() => useCallSession({ role: "speaker", createTransport: w.createTransport }));
    await act(async () => void a.result.current.join(CODE));
    await act(async () => w.sources[0].open());
    for (let i = 0; i < 25; i += 1) await act(async () => void a.result.current.send(`m${i}`, "typed"));
    await settle(25 * SEND_PACE_MS + 400);
    expect(a.result.current.waiting.size).toBe(25);

    await act(async () => void b.result.current.join(CODE));
    await act(async () => w.sources[1].open());
    await settle(27 * SEND_PACE_MS + 400);
    expect(texts(b.result.current)).toEqual(Array.from({ length: 25 }, (_, i) => `m${i}`));
    expect(a.result.current.waiting.size).toBe(0);
    expect(a.result.current.unsent.size).toBe(0);
  }, 15_000);

  it("sends only the last 20 of what had already arrived to a person who joins later", async () => {
    const w = world();
    const { a } = await two(w);
    for (let i = 0; i < 23; i += 1) await act(async () => void a().send(`d${i}`, "typed"));
    await settle(23 * SEND_PACE_MS + 400);
    expect(a().waiting.size).toBe(0);
    const third = renderHook(() => useCallSession({ role: "speaker", createTransport: w.createTransport }));
    await act(async () => void third.result.current.join(CODE));
    await act(async () => w.sources.at(-1)!.open());
    await settle(22 * SEND_PACE_MS + 400);
    expect(texts(third.result.current)).toEqual(Array.from({ length: 20 }, (_, i) => `d${i + 3}`));
  }, 15_000);
});

describe("5: signing or speaking while the room cannot be reached", () => {
  it("marks the line as not sent, and sends it when the room is back", async () => {
    const w = world();
    const { a, b, signed } = await two(w);
    await act(async () => w.sources[0].die());
    expect(a().status).toBe("failed");
    await signed("A");
    expect(texts(a())).toEqual(["A"]);
    expect([...a().unsent]).toEqual([a().captions[0].id]);
    expect(a().waiting.size).toBe(0);
    expect(texts(b())).toEqual([]);

    await act(async () => void a().join(CODE));
    await act(async () => w.sources.at(-1)!.open());
    await settle(300);
    expect(texts(b())).toEqual(["A"]);
    expect(a().unsent.size).toBe(0);
  });
});

/** A connection the test drives by hand, for what cannot be timed with the real one. */
function byHand() {
  const sent: CallMessage[] = [];
  const on = { failed: (_m: CallMessage) => {}, delivered: (_d: { message: CallMessage; delivered: number }) => {} };
  const status: TransportStatus = "connected";
  const transport: CallTransport = {
    kind: "relay", status,
    send: (m) => void sent.push(m),
    onMessage: () => () => {},
    onSendFailed: (cb) => ((on.failed = cb), () => {}),
    onDelivered: (cb) => ((on.delivered = cb), () => {}),
    close: () => {},
  };
  const hook = renderHook(() => useCallSession({ role: "speaker", createTransport: () => transport }));
  act(() => void hook.result.current.join("room1"));
  const captions = () => sent.flatMap((m) => (m.type === "caption" ? [m] : []));
  return { call: () => hook.result.current, captions, fail: (m: CallMessage) => act(() => on.failed(m)), deliver: (m: CallMessage, n: number) => act(() => on.delivered({ message: m, delivered: n })) };
}

describe("7: Not sent", () => {
  it("is not said for an old version that failed after a newer one was written", () => {
    const { call, captions, fail } = byHand();
    let id = "";
    act(() => void (id = call().send("he", "speech")!));
    act(() => void call().send("hello", "speech", { id }));
    fail(captions()[0]);
    expect(call().unsent.size).toBe(0);
    fail(captions()[1]);
    expect([...call().unsent]).toEqual([id]);
  });

  it("is taken back when the server takes the line after all", () => {
    const { call, captions, fail, deliver } = byHand();
    let id = "";
    act(() => void (id = call().send("hello", "speech")!));
    fail(captions()[0]);
    expect(call().unsent.has(id)).toBe(true);
    deliver(captions()[0], 1);
    expect(call().unsent.size).toBe(0);
    expect(call().waiting.size).toBe(0);
  });
});

describe("8: after Clear", () => {
  it("keeps cleared lines away when the other side sends its recent lines again", async () => {
    const w = world();
    const { a, b } = await two(w);
    await act(async () => void a().send("secret", "typed"));
    await settle(250);
    expect(texts(b())).toEqual(["secret"]);
    await act(async () => b().clearCaptions());
    await act(async () => w.sources[1].drop());
    await act(async () => w.sources[1].open());
    await settle(400);
    expect(texts(b())).toEqual([]);
    // A new line still arrives.
    await act(async () => void a().send("after", "typed"));
    await settle(250);
    expect(texts(b())).toEqual(["after"]);
  });

  it("starts a new signed message instead of bringing the cleared one back", async () => {
    const w = world();
    const { a, signed } = await two(w);
    await signed("A");
    await signed("B");
    expect(texts(a())).toEqual(["AB"]);
    await act(async () => a().clearCaptions());
    await signed("C");
    expect(texts(a())).toEqual(["C"]);
  });
});

describe("a short loss of the network the browser has not noticed", () => {
  it("says that the connection is lost, holds what is written, then sends it by itself", async () => {
    const w = world();
    const { a, b } = await two(w);
    w.net.down = true;
    await act(async () => void a().send("one", "typed"));
    await settle();
    await act(async () => void a().send("two", "typed"));
    await settle();
    expect(a().status).toBe("reconnecting");
    expect(a().queued.size).toBe(2);
    expect(a().unsent.size).toBe(0);
    w.net.down = false;
    await settle(1800);
    expect(texts(b())).toEqual(["one", "two"]);
    expect(a().queued.size).toBe(0);
    expect(a().status).toBe("connected");
    expect(a().people).toBe(2);
    expect(a().peerPresent).toBe(true);
  });
});

describe("browser review 5: written while the connection is down", () => {
  it("is known as not sent yet, and no longer once the server has taken it", async () => {
    const w = world();
    const { a, b } = await two(w);
    await act(async () => w.sources[0].drop());
    let id = "";
    await act(async () => void (id = a().send("are you there", "typed")!));
    expect([...a().queued]).toEqual([id]);
    expect(a().unsent.size).toBe(0);
    await act(async () => w.sources[0].open());
    await settle(400);
    expect(a().queued.size).toBe(0);
    expect(texts(b())).toEqual(["are you there"]);
  });
});
