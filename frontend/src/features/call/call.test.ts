import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MODEL_IDS } from "../recognition";
import {
  CALL_PIPELINE,
  CALL_SIGN_MODEL_ID,
  MAX_CAPTIONS,
  MAX_CAPTION_LENGTH,
  appendCaption,
  appendSign,
  cleanCaptionText,
  createCaption,
  createLoopbackTransport,
  createWebRtcTransport,
  normalizeRoom,
  parseCallMessage,
  stagesFor,
  useCallSession,
  type CallMessage,
  type ChannelLike,
} from "./index";

/** In-memory stand-in for BroadcastChannel: a message reaches every other channel of the same name. */
function createHub() {
  const channels = new Map<string, Set<ChannelLike>>();
  return (name: string): ChannelLike => {
    const peers = channels.get(name) ?? new Set<ChannelLike>();
    channels.set(name, peers);
    const channel: ChannelLike = {
      onmessage: null,
      postMessage(data) {
        const copy = JSON.parse(JSON.stringify(data)) as unknown;
        for (const peer of peers) if (peer !== channel) peer.onmessage?.({ data: copy });
      },
      close() {
        peers.delete(channel);
      },
    };
    peers.add(channel);
    return channel;
  };
}

describe("captions", () => {
  it("cleans text and refuses empty captions", () => {
    expect(cleanCaptionText("  hello \n  there ")).toBe("hello there");
    expect(cleanCaptionText("x".repeat(MAX_CAPTION_LENGTH + 50))).toHaveLength(MAX_CAPTION_LENGTH);
    expect(createCaption("signer", "typed", "   ")).toBeNull();
    expect(createCaption("signer", "typed", " hi ", 1000)).toMatchObject({ from: "signer", source: "typed", text: "hi", sentAt: 1000 });
  });

  it("normalises room codes", () => {
    expect(normalizeRoom(" Family 1! ")).toBe("family1");
    expect(normalizeRoom("room-42")).toBe("room-42");
    expect(normalizeRoom("***")).toBe("");
  });

  it("appends without duplicates and keeps only the newest captions", () => {
    const first = createCaption("signer", "typed", "one")!;
    expect(appendCaption(appendCaption([], first), first)).toHaveLength(1);

    let log = [] as ReturnType<typeof appendCaption>;
    for (let i = 0; i < MAX_CAPTIONS + 5; i += 1) log = appendCaption(log, createCaption("speaker", "typed", `m${i}`)!);
    expect(log).toHaveLength(MAX_CAPTIONS);
    expect(log[log.length - 1].text).toBe(`m${MAX_CAPTIONS + 4}`);
  });

  it("drops messages that do not match the contract", () => {
    const caption = createCaption("speaker", "typed", "ok")!;
    expect(parseCallMessage({ type: "caption", caption })).toEqual({ type: "caption", caption });
    expect(parseCallMessage({ type: "hello", role: "signer" })).toEqual({ type: "hello", role: "signer" });
    for (const bad of [
      null,
      "caption",
      [],
      { type: "caption" },
      { type: "caption", caption: { ...caption, from: "admin" } },
      { type: "caption", caption: { ...caption, source: "video" } },
      { type: "caption", caption: { ...caption, text: "   " } },
      { type: "caption", caption: { ...caption, sentAt: "now" } },
      { type: "hello", role: "nobody" },
      { type: "offer", sdp: "x" },
    ]) {
      expect(parseCallMessage(bad)).toBeNull();
    }
  });
});

describe("loopback transport", () => {
  it("delivers messages to the other side of the same room only", () => {
    const createChannel = createHub();
    const a = createLoopbackTransport("room-1", { createChannel });
    const b = createLoopbackTransport("room-1", { createChannel });
    const other = createLoopbackTransport("room-2", { createChannel });
    const atB: CallMessage[] = [];
    const atOther: CallMessage[] = [];
    b.onMessage((m) => atB.push(m));
    other.onMessage((m) => atOther.push(m));

    a.send({ type: "hello", role: "signer" });
    expect(atB).toEqual([{ type: "hello", role: "signer" }]);
    expect(atOther).toEqual([]);
  });

  it("stops after close and reports unsupported without a channel or a room", () => {
    const createChannel = createHub();
    const a = createLoopbackTransport("room-1", { createChannel });
    const b = createLoopbackTransport("room-1", { createChannel });
    const atB: CallMessage[] = [];
    b.onMessage((m) => atB.push(m));
    a.close();
    a.send({ type: "hello", role: "signer" });
    expect(a.status).toBe("closed");
    expect(atB).toEqual([]);
    expect(createLoopbackTransport("", { createChannel }).status).toBe("unsupported");
  });
});

describe("placeholders say what they are", () => {
  it("has no WebRTC transport yet", () => {
    expect(createWebRtcTransport().status).toBe("unsupported");
  });

  it("runs on the experimental letters-and-words model and marks it as a stand-in", () => {
    expect(CALL_SIGN_MODEL_ID).toBe(MODEL_IDS.unified);
    expect(CALL_PIPELINE.find((s) => s.id === "sign_model")?.status).toBe("skeleton");
  });

  it("joins fingerspelled letters into words and sets word signs apart", () => {
    expect(["H", "I"].reduce(appendSign, "")).toBe("HI");
    expect(appendSign("HI ", "A")).toBe("HI A");
    expect(appendSign("HI", "THANK YOU")).toBe("HI THANK YOU ");
    expect(appendSign("", "HELLO")).toBe("HELLO ");
    expect(appendSign("HI", "  ")).toBe("HI");
    expect(appendSign("x".repeat(MAX_CAPTION_LENGTH), "A")).toHaveLength(MAX_CAPTION_LENGTH);
  });

  it("lists every stage once, in two directions", () => {
    const ids = CALL_PIPELINE.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(stagesFor("sign_to_speech").length + stagesFor("speech_to_text").length).toBe(CALL_PIPELINE.length);
  });
});

describe("useCallSession", () => {
  it("exchanges captions between a signer and a speaker", () => {
    const createChannel = createHub();
    const createTransport = (room: string) => createLoopbackTransport(room, { createChannel });
    const signer = renderHook(() => useCallSession({ role: "signer", createTransport }));
    const speaker = renderHook(() => useCallSession({ role: "speaker", createTransport }));

    expect(signer.result.current.send("too early", "typed")).toBeNull();
    act(() => {
      expect(signer.result.current.join("")).toBe(false);
      expect(signer.result.current.join("Room 1")).toBe(true);
    });
    expect(signer.result.current.room).toBe("room1");
    expect(signer.result.current.peerPresent).toBe(false);

    act(() => {
      speaker.result.current.join("room1");
    });
    expect(signer.result.current.peerPresent).toBe(true);
    expect(speaker.result.current.peerPresent).toBe(true);

    act(() => {
      signer.result.current.send("Hello", "typed");
    });
    act(() => {
      speaker.result.current.send("Hi there", "typed");
    });
    for (const side of [signer, speaker]) {
      expect(side.result.current.captions.map((c) => [c.from, c.source, c.text])).toEqual([
        ["signer", "typed", "Hello"],
        ["speaker", "typed", "Hi there"],
      ]);
    }

    act(() => {
      speaker.result.current.leave();
    });
    expect(speaker.result.current.room).toBeNull();
    expect(signer.result.current.peerPresent).toBe(false);
  });

  it("finds the other person again after a tab reloads without saying goodbye", () => {
    const createChannel = createHub();
    const createTransport = (room: string) => createLoopbackTransport(room, { createChannel });
    const stayed = renderHook(() => useCallSession({ role: "signer", createTransport }));
    act(() => {
      stayed.result.current.join("room1");
    });

    // A tab that joined and then vanished (reload, crash): it never sent "bye".
    const ghost = createTransport("room1");
    act(() => {
      ghost.send({ type: "hello", role: "speaker" });
      ghost.close();
    });
    expect(stayed.result.current.peerPresent).toBe(true);

    const reloaded = renderHook(() => useCallSession({ role: "speaker", createTransport }));
    act(() => {
      reloaded.result.current.join("room1");
    });
    expect(reloaded.result.current.peerPresent).toBe(true);
    expect(stayed.result.current.peerPresent).toBe(true);
  });
});
