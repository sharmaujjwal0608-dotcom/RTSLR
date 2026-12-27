import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  appendCaption,
  cleanCaptionText,
  createCaption,
  createRelayTransport,
  parseCallMessage,
  useCallSession,
  type CallMessage,
  type CallTransport,
  type Caption,
  type TransportStatus,
} from "./index";
import { MAX_ROOM_AGE_MS, RelayHub } from "./relayHub";

/**
 * One test or more for each finding of the security review of Call (F1 to F10).
 * The parts about the HTTP route are in src/app/api/call/[room]/security.test.ts.
 */

const A = "client-aaaa";
const B = "client-bbbb";
const C = "client-cccc";
const typed = (text: string, id?: string, seq?: number) => createCaption("signer", "typed", text, 1, id, seq)!;
const captionsAt = (log: CallMessage[]) => log.flatMap((m) => (m.type === "caption" ? [m.caption] : []));

describe("F2: a message with no receiver", () => {
  it("is counted by the hub: zero others when alone, then one", () => {
    const hub = new RelayHub();
    hub.subscribe("room1", A, () => {});
    expect(hub.send("room1", A, { type: "caption", caption: typed("anyone?") })).toEqual({ result: "sent", delivered: 0 });
    hub.subscribe("room1", B, () => {});
    expect(hub.send("room1", A, { type: "caption", caption: typed("hello") })).toEqual({ result: "sent", delivered: 1 });
    expect(hub.send("room1", C, { type: "caption", caption: typed("x") })).toEqual({ result: "not_in_room", delivered: 0 });
  });

  it("is reported by the transport from the server's answer", async () => {
    const answers = ["0", "2"];
    const fetchImpl = vi.fn(() => Promise.resolve(new Response(null, { status: 204, headers: { "X-Delivered": answers.shift()! } })));
    const source = { onopen: null as (() => void) | null, onmessage: null, close: vi.fn() };
    const transport = createRelayTransport("room1", { clientId: A, fetchImpl: fetchImpl as unknown as typeof fetch, createEventSource: () => source });
    const seen: number[] = [];
    transport.onDelivered!(({ delivered }) => seen.push(delivered));
    source.onopen!();
    transport.send({ type: "caption", caption: typed("one") });
    transport.send({ type: "caption", caption: typed("two") });
    await vi.waitFor(() => expect(seen).toEqual([0, 2]));
  });
});

describe("F3: who a caption is from", () => {
  it("is stamped by the hub with a tag that is not the client id, the same again after a reconnect", () => {
    const hub = new RelayHub();
    const atB: CallMessage[] = [];
    const leaveA = hub.subscribe("room1", A, () => {})!;
    hub.subscribe("room1", B, (m) => atB.push(m));
    hub.subscribe("room1", C, () => {});
    hub.publish("room1", A, { type: "caption", caption: { ...typed("one"), sender: "claimedtag" } });
    leaveA();
    hub.subscribe("room1", A, () => {});
    hub.publish("room1", A, { type: "caption", caption: typed("two") });
    hub.publish("room1", C, { type: "caption", caption: typed("three") });

    const [one, two, three] = captionsAt(atB);
    expect(one.sender).toMatch(/^[a-z0-9]{6,32}$/);
    expect(one.sender).not.toBe("claimedtag");
    expect(JSON.stringify(atB)).not.toContain(A);
    expect(two.sender).toBe(one.sender);
    expect(three.sender).not.toBe(one.sender);
    // Another room, and another server process, give the same client another tag.
    const elsewhere: CallMessage[] = [];
    hub.subscribe("room2", A, () => {});
    hub.subscribe("room2", B, (m) => elsewhere.push(m));
    hub.publish("room2", A, { type: "caption", caption: typed("four") });
    expect(captionsAt(elsewhere)[0].sender).not.toBe(one.sender);
  });

  it("lets only the same sender replace a caption, also when the other has the same role", () => {
    const mine: Caption = { ...typed("HEL", "m1", 0), sender: "aaaaaaaa" };
    const grown: Caption = { ...typed("HELLO", "m1", 1), sender: "aaaaaaaa" };
    const forged: Caption = { ...typed("hacked", "m1", 9), sender: "cccccccc" };
    let log = appendCaption([], mine);
    log = appendCaption(log, forged);
    expect(log.map((c) => c.text)).toEqual(["HEL"]);
    log = appendCaption(log, grown);
    expect(log.map((c) => c.text)).toEqual(["HELLO"]);
    // Our own caption has no sender: nothing that arrives can replace it.
    const own = typed("my words", "m2");
    expect(appendCaption([own], { ...typed("not mine", "m2", 5), sender: "cccccccc" })[0].text).toBe("my words");
  });

  it("keeps the sender through parsing and drops one that is not a tag", () => {
    const parsed = parseCallMessage({ type: "caption", caption: { ...typed("x"), sender: "abc123def456", seq: 3 } });
    expect(parsed).toMatchObject({ caption: { sender: "abc123def456", seq: 3 } });
    const bad = parseCallMessage({ type: "caption", caption: { ...typed("x"), sender: "<b>me</b>", seq: -1 } });
    expect(bad).toMatchObject({ type: "caption" });
    expect(bad && bad.type === "caption" && "sender" in bad.caption).toBe(false);
    expect(bad && bad.type === "caption" && "seq" in bad.caption).toBe(false);
  });
});

describe("F4: versions of a growing caption", () => {
  it("ignores an older version that arrives after a newer one", () => {
    let log = appendCaption([], { ...typed("H", "m1", 0), sender: "aaaaaaaa" });
    log = appendCaption(log, { ...typed("HEL", "m1", 2), sender: "aaaaaaaa" });
    log = appendCaption(log, { ...typed("HE", "m1", 1), sender: "aaaaaaaa" });
    expect(log.map((c) => c.text)).toEqual(["HEL"]);
    log = appendCaption(log, { ...typed("HELL", "m1", 3), sender: "aaaaaaaa" });
    expect(log.map((c) => c.text)).toEqual(["HELL"]);
  });
});

describe("F5: a second stream with the same client id", () => {
  it("has the first one closed, and the count stays right", () => {
    const hub = new RelayHub();
    const replaced = vi.fn();
    const people: number[] = [];
    const leaveFirst = hub.subscribe("room1", A, () => {}, { onReplaced: replaced, onPeople: (n) => people.push(n) })!;
    expect(replaced).not.toHaveBeenCalled();
    const atSecond: CallMessage[] = [];
    hub.subscribe("room1", A, (m) => atSecond.push(m));
    expect(replaced).toHaveBeenCalledTimes(1);
    expect(hub.clientCount("room1")).toBe(1);
    // The first stream's own cleanup must not remove the second.
    leaveFirst();
    expect(hub.clientCount("room1")).toBe(1);
    hub.subscribe("room1", B, () => {});
    hub.publish("room1", B, { type: "hello", role: "speaker" });
    expect(atSecond).toEqual([{ type: "hello", role: "speaker" }]);
  });
});

describe("F1 and F7: the age of a room", () => {
  it("closes a room that is too old and tells the people in it", () => {
    let now = 0;
    const hub = new RelayHub(() => now);
    const closedA = vi.fn();
    const closedB = vi.fn();
    hub.subscribe("old", A, () => {}, { onEvicted: closedA });
    hub.subscribe("old", B, () => {}, { onEvicted: closedB });
    now = MAX_ROOM_AGE_MS - 1;
    hub.closeOldRooms();
    expect(closedA).not.toHaveBeenCalled();
    now = MAX_ROOM_AGE_MS;
    expect(hub.publish("old", A, { type: "hello", role: "signer" })).toBe("not_in_room");
    expect(closedA).toHaveBeenCalledTimes(1);
    expect(closedB).toHaveBeenCalledTimes(1);
    expect(hub.clientCount("old")).toBe(0);
  });

  it("is told to the page as closed, not as full", () => {
    const events = new Map<string, (event: { data: string }) => void>();
    const source = {
      onopen: null, onmessage: null, close: vi.fn(),
      addEventListener: (type: string, listener: (event: { data: string }) => void) => void events.set(type, listener),
    };
    const transport = createRelayTransport("room1", { clientId: A, fetchImpl: vi.fn() as unknown as typeof fetch, createEventSource: () => source });
    const statuses: TransportStatus[] = [];
    transport.onStatus!((s) => statuses.push(s));
    events.get("closed")!({ data: "{}" });
    expect(statuses).toEqual(["closed"]);
    expect(source.close).toHaveBeenCalled();
  });
});

describe("F10: hidden characters", () => {
  it("removes direction overrides and zero-width fillers", () => {
    expect(cleanCaptionText("pay \u202Eeno ot\u202C me")).toBe("pay eno ot me");
    expect(cleanCaptionText("\u2066yes\u2069\u200E\u200F\u061C")).toBe("yes");
    expect(cleanCaptionText("a\u200Bb\u2060c\uFEFFd")).toBe("abcd");
    expect(cleanCaptionText("\u200B\u202E")).toBe("");
    expect(createCaption("signer", "typed", "\u200B\u200D")).toBeNull();
  });

  it("keeps the joiner and non-joiner inside Devanagari words and removes them elsewhere", () => {
    const withJoiner = "क\u094D\u200Dष"; // half form asked for with a joiner
    const withNonJoiner = "श\u094D\u200Cर";
    expect(cleanCaptionText(withJoiner)).toBe(withJoiner);
    expect(cleanCaptionText(withNonJoiner)).toBe(withNonJoiner);
    expect(cleanCaptionText("pass\u200Dword ad\u200Cmin")).toBe("password admin");
    expect(cleanCaptionText("\u200Dनमस्ते\u200C")).toBe("नमस्ते");
  });

  it("cleans what arrives as well as what is sent", () => {
    const parsed = parseCallMessage({ type: "caption", caption: { ...typed("ok"), text: "o\u202Ek" } });
    expect(parsed).toMatchObject({ caption: { text: "ok" } });
  });
});

/* ------------------------------------------------------------ the session */

/** A connection the test drives by hand. */
function fakeTransport() {
  const sent: CallMessage[] = [];
  const on = {
    message: (_m: CallMessage) => {},
    status: (_s: TransportStatus) => {},
    people: (_n: number) => {},
    delivered: (_d: { message: CallMessage; delivered: number }) => {},
  };
  let status: TransportStatus = "connected";
  const transport: CallTransport = {
    kind: "relay",
    get status() {
      return status;
    },
    send: (m) => void sent.push(m),
    onMessage: (cb) => ((on.message = cb), () => {}),
    onStatus: (cb) => ((on.status = cb), () => {}),
    onPeople: (cb) => ((on.people = cb), () => {}),
    onDelivered: (cb) => ((on.delivered = cb), () => {}),
    close: () => {},
  };
  return {
    transport,
    sent,
    captions: () => captionsAt(sent),
    receive: (m: CallMessage) => act(() => on.message(m)),
    people: (n: number) => act(() => on.people(n)),
    delivered: (message: CallMessage, delivered: number) => act(() => on.delivered({ message, delivered })),
    setStatus: (next: TransportStatus) => act(() => ((status = next), on.status(next))),
  };
}

function joined(role: "signer" | "speaker" = "signer") {
  const room = fakeTransport();
  const hook = renderHook(() => useCallSession({ role, createTransport: () => room.transport }));
  act(() => void hook.result.current.join("room1"));
  return { room, call: () => hook.result.current };
}

describe("F2 in the session: said before the other person came", () => {
  it("is marked as waiting, sent again when someone says hello, and no longer waiting once it arrived", () => {
    const { room, call } = joined();
    act(() => void call().send("Are you there?", "typed"));
    const first = room.captions()[0];
    room.delivered({ type: "caption", caption: first }, 0);
    expect(call().waiting.has(first.id)).toBe(true);
    expect(call().unsent.has(first.id)).toBe(false);

    const before = room.captions().length;
    room.receive({ type: "hello", role: "speaker" });
    const again = room.captions().slice(before);
    expect(again.map((c) => [c.id, c.text])).toEqual([[first.id, "Are you there?"]]);
    room.delivered({ type: "caption", caption: again[0] }, 1);
    expect(call().waiting.size).toBe(0);
    // An answer to our own hello is not a newcomer: nothing is sent again.
    const count = room.sent.length;
    room.receive({ type: "hello", role: "speaker", ack: true });
    expect(room.sent).toHaveLength(count);
  });

  it("sends the newest version of a growing caption, and nothing that was cleared", () => {
    const { room, call } = joined();
    let id = "";
    act(() => void (id = call().send("H", "sign")!));
    act(() => void call().send("HI", "sign", { id }));
    act(() => void call().send("second line", "typed"));
    const before = room.captions().length;
    room.receive({ type: "hello", role: "speaker" });
    expect(room.captions().slice(before).map((c) => c.text)).toEqual(["HI", "second line"]);

    act(() => call().clearCaptions());
    const afterClear = room.captions().length;
    room.receive({ type: "hello", role: "speaker" });
    expect(room.captions().slice(afterClear)).toEqual([]);
  });
});

describe("F3 in the session: You", () => {
  it("is decided by the sender, so another person with the same role is not You and cannot replace our caption", () => {
    const { room, call } = joined("signer");
    let id = "";
    act(() => void (id = call().send("mine", "typed")!));
    room.receive({ type: "caption", caption: { ...typed("from the other signer"), sender: "bbbbbbbb" } });
    room.receive({ type: "caption", caption: { ...typed("forged", id, 99), sender: "bbbbbbbb" } });
    room.receive({ type: "caption", caption: typed("no tag at all") }); // a transport without a relay
    expect(call().captions.map((c) => [c.text, c.sender === undefined])).toEqual([
      ["mine", true],
      ["from the other signer", false],
      ["no tag at all", false],
    ]);
  });
});

describe("F4 in the session: version numbers", () => {
  it("count up for each version of one caption", () => {
    const { room, call } = joined();
    let id = "";
    act(() => void (id = call().send("H", "sign")!));
    act(() => void call().send("HI", "sign", { id }));
    act(() => void call().send("HI A", "sign", { id }));
    act(() => void call().send("other", "typed"));
    expect(room.captions().map((c) => [c.text, c.seq])).toEqual([["H", 0], ["HI", 1], ["HI A", 2], ["other", 0]]);
  });
});

describe("F9: one person of several leaves", () => {
  it("keeps 'the other person is here' while others remain, and clears it when we are alone", () => {
    const { room, call } = joined();
    room.people(3);
    room.receive({ type: "hello", role: "speaker" });
    expect(call().peerPresent).toBe(true);
    room.receive({ type: "bye", role: "speaker" });
    expect(call().peerPresent).toBe(true);
    room.people(2);
    expect(call().peerPresent).toBe(true);
    room.receive({ type: "bye", role: "speaker" });
    expect(call().peerPresent).toBe(false);

    room.receive({ type: "hello", role: "speaker" });
    expect(call().peerPresent).toBe(true);
    // The count alone is enough: the last other connection dropped without a goodbye.
    room.people(1);
    expect(call().peerPresent).toBe(false);
  });
});
