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
import { MAX_CLIENTS_PER_ROOM, RelayHub, isValidClientId } from "./relayHub";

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

    expect(hub.publish("room1", A, { type: "hello", role: "signer" })).toBe(true);
    expect(atB).toEqual([{ type: "hello", role: "signer" }]);
    expect(atA).toEqual([]);
    expect(elsewhere).toEqual([]);
  });

  it("rejects anything that is not a call message", () => {
    const hub = new RelayHub();
    const atB: CallMessage[] = [];
    hub.subscribe("room1", B, (m) => atB.push(m));
    expect(hub.publish("room1", A, { type: "offer", sdp: "x" })).toBe(false);
    expect(hub.publish("room1", A, "hello")).toBe(false);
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

describe("signed messages", () => {
  it("grows one message, adds a space after a pause and starts again after a long pause", () => {
    let s = nextSigning(EMPTY_SIGNING, "H", 1000);
    expect(s).toMatchObject({ id: null, text: "H" });
    s = nextSigning({ ...s, id: "m1" }, "I", 3500);
    expect(s).toMatchObject({ id: "m1", text: "HI" });
    s = nextSigning(s, "A", 3500 + SIGN_WORD_GAP_MS + 1);
    expect(s).toMatchObject({ id: "m1", text: "HI A" });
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
