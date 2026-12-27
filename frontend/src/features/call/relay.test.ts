import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_SIGNING,
  SIGN_MESSAGE_GAP_MS,
  SIGN_WORD_GAP_MS,
  appendCaption,
  createCaption,
  createRelayTransport,
  nextSigning,
  type CallMessage,
  type EventSourceLike,
} from "./index";
import {
  LONELY_ROOM_MS,
  MAX_CLIENTS_PER_ROOM,
  MAX_ROOMS,
  MESSAGE_BURST,
  MESSAGES_PER_SECOND,
  RelayHub,
  isValidClientId,
} from "./relayHub";

const A = "client-aaaa";
const B = "client-bbbb";

describe("RelayHub", () => {
  it("forwards a message to the others in the room, not to the sender or other rooms", () => {
    const hub = new RelayHub();
    const atA: CallMessage[] = [];
    const atB: CallMessage[] = [];
    const elsewhere: CallMessage[] = [];
    hub.subscribe("room1", A, (m) => atA.push(m));
    hub.subscribe("room1", B, (m) => atB.push(m));
    hub.subscribe("room2", "client-cccc", (m) => elsewhere.push(m));

    expect(hub.publish("room1", A, { type: "hello", role: "signer" })).toBe("sent");
    expect(atB).toEqual([{ type: "hello", role: "signer" }]);
    expect(atA).toEqual([]);
    expect(elsewhere).toEqual([]);
  });

  it("rejects anything that is not a call message", () => {
    const hub = new RelayHub();
    const atB: CallMessage[] = [];
    hub.subscribe("room1", A, () => {});
    hub.subscribe("room1", B, (m) => atB.push(m));
    expect(hub.publish("room1", A, { type: "offer", sdp: "x" })).toBe("bad_message");
    expect(hub.publish("room1", A, "hello")).toBe("bad_message");
    expect(atB).toEqual([]);
  });

  it("says goodbye for a client whose connection drops", () => {
    const hub = new RelayHub();
    const atB: CallMessage[] = [];
    const leaveA = hub.subscribe("room1", A, () => {})!;
    hub.subscribe("room1", B, (m) => atB.push(m));
    hub.publish("room1", A, { type: "hello", role: "signer" });
    leaveA();
    expect(atB[atB.length - 1]).toEqual({ type: "bye", role: "signer" });
    expect(hub.clientCount("room1")).toBe(1);
  });

  it("limits the people in a room and checks client ids", () => {
    const hub = new RelayHub();
    for (let i = 0; i < MAX_CLIENTS_PER_ROOM; i += 1) expect(hub.subscribe("room1", `client-000${i}`, () => {})).not.toBeNull();
    expect(hub.subscribe("room1", "client-extra", () => {})).toBeNull();
    expect(isValidClientId(A)).toBe(true);
    expect(isValidClientId("short")).toBe(false);
    expect(isValidClientId("../../etc/passwd")).toBe(false);
  });

  it("takes messages only from people whose connection is open in that room", () => {
    const hub = new RelayHub();
    const atB: CallMessage[] = [];
    hub.subscribe("room1", B, (m) => atB.push(m));
    hub.subscribe("room2", A, () => {});
    const caption = createCaption("signer", "typed", "forged")!;
    expect(hub.publish("room1", A, { type: "caption", caption })).toBe("not_in_room");
    expect(hub.publish("nowhere", A, { type: "caption", caption })).toBe("not_in_room");
    expect(atB).toEqual([]);
  });

  it("keeps the role a person first announced, whatever later messages claim", () => {
    const hub = new RelayHub();
    const atB: CallMessage[] = [];
    hub.subscribe("room1", A, () => {});
    hub.subscribe("room1", B, (m) => atB.push(m));
    hub.publish("room1", A, { type: "hello", role: "signer" });
    hub.publish("room1", A, { type: "caption", caption: createCaption("speaker", "typed", "hi")! });
    expect(atB[1]).toMatchObject({ type: "caption", caption: { from: "signer", text: "hi" } });
  });

  it("counts everyone who is connected, also a listener that says nothing", () => {
    const hub = new RelayHub();
    const seen: number[] = [];
    hub.subscribe("room1", A, () => {}, { onPeople: (n) => seen.push(n) });
    const leave = hub.subscribe("room1", B, () => {})!;
    leave();
    expect(seen).toEqual([1, 2, 1]);
  });

  it("stops a flood from one person and lets them go on after a moment", () => {
    let now = 0;
    const hub = new RelayHub(() => now);
    hub.subscribe("room1", A, () => {});
    const hello = { type: "hello", role: "signer" };
    for (let i = 0; i < MESSAGE_BURST; i += 1) expect(hub.publish("room1", A, hello)).toBe("sent");
    expect(hub.publish("room1", A, hello)).toBe("too_fast");
    now += 1000;
    for (let i = 0; i < MESSAGES_PER_SECOND; i += 1) expect(hub.publish("room1", A, hello)).toBe("sent");
    expect(hub.publish("room1", A, hello)).toBe("too_fast");
  });

  it("makes place for new rooms by closing one where somebody waited alone for long", () => {
    let now = 0;
    const hub = new RelayHub(() => now);
    const evicted = vi.fn();
    hub.subscribe("pair", "client-pair-1", () => {});
    hub.subscribe("pair", "client-pair-2", () => {});
    hub.subscribe("alone", A, () => {}, { onEvicted: evicted });
    for (let i = 0; i < MAX_ROOMS - 2; i += 1) hub.subscribe(`room-${i}`, `client-${1000 + i}`, () => {});
    expect(hub.subscribe("new-room", B, () => {})).toBeNull();
    now = LONELY_ROOM_MS + 1;
    expect(hub.subscribe("new-room", B, () => {})).not.toBeNull();
    expect(evicted).toHaveBeenCalledTimes(1);
    expect(hub.clientCount("pair")).toBe(2);
    expect(hub.clientCount("alone")).toBe(0);
  });
});

describe("relay transport", () => {
  it("holds messages until its stream is open, then posts them, and parses what arrives", () => {
    let source: EventSourceLike | null = null;
    const fetchImpl = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    const transport = createRelayTransport("room1", {
      clientId: A,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      createEventSource: () => {
        source = { onopen: null, onmessage: null, close: vi.fn() };
        return source;
      },
    });
    const received: CallMessage[] = [];
    transport.onMessage((m) => received.push(m));

    transport.send({ type: "hello", role: "speaker" });
    expect(fetchImpl).not.toHaveBeenCalled();
    source!.onopen?.();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/call/room1");
    expect(JSON.parse(init.body as string)).toEqual({ client: A, message: { type: "hello", role: "speaker" } });

    source!.onmessage?.({ data: JSON.stringify({ type: "hello", role: "signer", ack: true }) });
    source!.onmessage?.({ data: "not json" });
    source!.onmessage?.({ data: JSON.stringify({ type: "nonsense" }) });
    expect(received).toEqual([{ type: "hello", role: "signer", ack: true }]);

    transport.close();
    expect(transport.status).toBe("closed");
  });
});

describe("relay transport when the connection has problems", () => {
  function setup(respond: () => Promise<Response> = () => Promise.resolve(new Response(null, { status: 204 }))) {
    const events = new Map<string, (event: { data: string }) => void>();
    const source = {
      onopen: null as (() => void) | null,
      onmessage: null,
      onerror: null as (() => void) | null,
      readyState: 0,
      addEventListener: (type: string, listener: (event: { data: string }) => void) => void events.set(type, listener),
      close: vi.fn(),
    };
    const fetchImpl = vi.fn(respond);
    const transport = createRelayTransport("room1", {
      clientId: A,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      createEventSource: () => source,
    });
    const statuses: string[] = [];
    const failed: CallMessage[] = [];
    const people: number[] = [];
    transport.onStatus!((s) => statuses.push(s));
    transport.onSendFailed!((m) => failed.push(m));
    transport.onPeople!((n) => people.push(n));
    return { transport, source, fetchImpl, statuses, failed, people, fire: (type: string, data: string) => events.get(type)?.({ data }) };
  }
  const hello: CallMessage = { type: "hello", role: "speaker" };

  it("reports a dropped connection, keeps messages and sends them when it is back", () => {
    const { transport, source, fetchImpl, statuses } = setup();
    expect(transport.status).toBe("connecting");
    source.onopen!();
    source.onerror!();
    transport.send(hello);
    expect(fetchImpl).not.toHaveBeenCalled();
    source.onopen!();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(statuses).toEqual(["connected", "reconnecting", "connected"]);
  });

  it("says when the room is full and when the server refuses, and reports what was not sent", () => {
    const full = setup();
    full.transport.send(hello);
    full.fire("full", "{}");
    expect(full.transport.status).toBe("full");
    expect(full.failed).toEqual([hello]);
    expect(full.source.close).toHaveBeenCalled();

    const refused = setup();
    refused.source.readyState = 2;
    refused.source.onerror!();
    expect(refused.transport.status).toBe("failed");
  });

  it("reports a message the server did not take, and how many people are connected", async () => {
    const { transport, source, failed, people, fire } = setup(() => Promise.resolve(new Response("no", { status: 400 })));
    source.onopen!();
    transport.send(hello);
    await vi.waitFor(() => expect(failed).toEqual([hello]));
    fire("people", "2");
    fire("people", "many");
    expect(people).toEqual([2]);
  });

  it("keeps a message when the server no longer knows us, and says that the connection is lost", async () => {
    const answers = [403, 204];
    const { transport, source, failed } = setup(() => Promise.resolve(new Response(null, { status: answers.shift() ?? 204 })));
    const held: CallMessage[] = [];
    transport.onHeld!((message) => held.push(message));
    source.readyState = 1;
    source.onopen!();
    transport.send(hello);
    await vi.waitFor(() => expect(held).toEqual([hello]));
    expect(transport.status).toBe("reconnecting");
    await vi.waitFor(() => expect(transport.status).toBe("connected"), 3000);
    expect(answers).toEqual([]);
    expect(failed).toEqual([]);
  });
});

describe("signed messages", () => {
  it("grows one message, adds a space after a pause and starts again after a long pause", () => {
    let s = nextSigning(EMPTY_SIGNING, "H", 1000);
    expect(s).toMatchObject({ id: null, text: "H" });
    s = nextSigning({ ...s, id: "m1" }, "I", 3500);
    expect(s).toMatchObject({ id: "m1", text: "HI" });
    s = nextSigning(s, "A", 3500 + SIGN_WORD_GAP_MS + 1);
    expect(s).toMatchObject({ id: "m1", text: "HI A" });
    // A word takes back the letters its own movement produced.
    const word = nextSigning({ ...s, text: "HI NO" }, "Hello", s.at + 900, 2);
    expect(word).toMatchObject({ id: "m1", text: "HI Hello " });
    s = nextSigning(s, "B", s.at + SIGN_MESSAGE_GAP_MS + 1);
    expect(s).toMatchObject({ id: null, text: "B" });
  });

  it("replaces a growing caption in place, but only for the same person", () => {
    const first = createCaption("signer", "sign", "H", 1, "m1")!;
    const grown = createCaption("signer", "sign", "HI", 2, "m1")!;
    const forged = createCaption("speaker", "typed", "hacked", 3, "m1")!;
    let log = appendCaption([], first);
    log = appendCaption(log, grown);
    expect(log.map((c) => c.text)).toEqual(["HI"]);
    expect(appendCaption(log, forged).map((c) => c.text)).toEqual(["HI"]);
  });
});
