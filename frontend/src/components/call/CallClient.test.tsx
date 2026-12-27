import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CallMessage, CallTransport, TransportStatus } from "@/features/call";
import { UNIFIED_STABILIZER, WORD_DELAY_RANGE, WORD_SCORE_RANGE, unifiedLive } from "@/features/recognition";
import { I18nProvider } from "@/i18n";
import { WORD_DELAY_KEY, WORD_SCORE_KEY } from "@/lib/storageKeys";
import type { CommitEvent } from "@/types/recognition";

// The camera and the recogniser are replaced: these tests are about what the call screen does with a recognised
// sign, a message or a connection problem, not about recognising signs.
let commit: ((event: CommitEvent) => void) | undefined;
const tracking = vi.hoisted(() => ({ updateSettings: vi.fn() }));
vi.mock("@/features/tracking", () => ({
  useHandTracking: () => ({
    state: { status: "running", source: "camera", error: null, fps: 30, handCount: 1 },
    videoRef: { current: null },
    canvasRef: { current: null },
    onFrame: () => () => {},
    updateSettings: tracking.updateSettings,
    startCamera: vi.fn(),
    stop: vi.fn(),
    resume: vi.fn(),
  }),
}));
const recogniser = vi.hoisted(() => ({
  modelStatus: "ready",
  minScore: Number.NaN,
  reload: vi.fn(),
  setWordDelay: vi.fn(),
  setWordScore: vi.fn(),
}));
vi.mock("@/features/recognition", async (original) => ({
  ...(await original<typeof import("@/features/recognition")>()),
  setUnifiedWordDelay: recogniser.setWordDelay,
  setUnifiedWordScore: recogniser.setWordScore,
  useRecognition: (options: { modelId: string; settings: { minScore: number }; onCommit?: (event: CommitEvent) => void }) => {
    commit = options.onCommit;
    recogniser.minScore = options.settings.minScore;
    return {
      state: { phase: "idle", classId: null, label: null, holdProgress: 0, latest: null },
      modelStatus: recogniser.modelStatus, modelMessage: null, modelInfo: null, reset: () => {}, reload: recogniser.reload,
    };
  },
}));
const speech = vi.hoisted(() => ({ accepted: false, spoken: [] as string[] }));
vi.mock("@/features/language", async (original) => ({
  ...(await original<typeof import("@/features/language")>()),
  useSpeech: () => ({
    speak: (text: string) => {
      if (!speech.accepted) return { ok: false, reason: "network_consent_required" };
      speech.spoken.push(text);
      return { ok: true };
    },
    acceptNetworkVoice: () => {
      speech.accepted = true;
    },
  }),
}));

import { CallClient } from "./CallClient";

/** A connection the test drives by hand. */
function fakeRoom() {
  const rooms: string[] = [];
  const sent: CallMessage[] = [];
  let status: TransportStatus = "connected";
  let onStatus: (s: TransportStatus) => void = () => {};
  let onPeople: (n: number) => void = () => {};
  let onFailed: (m: CallMessage) => void = () => {};
  let onMessage: (m: CallMessage) => void = () => {};
  const createTransport = (room: string): CallTransport => {
    rooms.push(room);
    status = "connected";
    return {
      get status() {
        return status;
      },
      send: (m) => void sent.push(m),
      onMessage: (cb) => ((onMessage = cb), () => {}),
      onStatus: (cb) => ((onStatus = cb), () => {}),
      onPeople: (cb) => ((onPeople = cb), () => {}),
      onSendFailed: (cb) => ((onFailed = cb), () => {}),
      close: () => {},
    } as CallTransport;
  };
  return {
    createTransport, rooms, sent,
    become: (next: TransportStatus) => act(() => { status = next; onStatus(next); }),
    people: (n: number) => act(() => onPeople(n)),
    receive: (m: CallMessage) => act(() => onMessage(m)),
    loseLast: () => act(() => onFailed(sent.at(-1)!)),
  };
}

const open = (room: ReturnType<typeof fakeRoom>) =>
  render(<I18nProvider><CallClient createTransport={room.createTransport} /></I18nProvider>);
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const signed = (label: string, classId: string, timestamp = 0): CommitEvent =>
  ({ classId, label, modelId: "m", signLanguage: "ISL", timestamp });

beforeEach(() => {
  recogniser.modelStatus = "ready";
  recogniser.reload.mockClear();
  recogniser.setWordDelay.mockClear();
  recogniser.setWordScore.mockClear();
  window.localStorage.clear();
  speech.accepted = false;
  speech.spoken.length = 0;
  window.history.replaceState(null, "", "/call");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  unifiedLive.current = null;
});

describe("before the call", () => {
  it("creates a room with an unguessable code and offers the link to send", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    const code = room.rooms[0];
    expect(code).toMatch(/^[a-z2-9]{4}-[a-z2-9]{5}-[a-z2-9]{5}$/);
    expect(screen.getByText(`http://localhost:3000/call#room=${code}`)).toBeTruthy();
    expect(screen.getByText("Waiting for the other person")).toBeTruthy();
    expect(window.location.hash).toBe(`#room=${code}`);
  });

  it("opens an invite link with one press, and lets the person choose another room", () => {
    window.history.replaceState(null, "", "/call#room=abcd-efgh2-jkmn3");
    const room = fakeRoom();
    open(room);
    expect(screen.queryByRole("button", { name: "Create a room" })).toBeNull();
    press("Use a different room");
    expect(screen.getByRole("button", { name: "Create a room" })).toBeTruthy();
    expect(window.location.hash).toBe("");
  });

  it("offers a second invite link after the first one was turned down", () => {
    window.history.replaceState(null, "", "/call#room=abcd-efgh2-jkmn3");
    const room = fakeRoom();
    open(room);
    press("Use a different room");
    expect(screen.queryByRole("button", { name: "Join the room" })).toBeNull();

    // The same link again stays turned down; a link to another room is a new invitation.
    act(() => {
      window.history.replaceState(null, "", "/call#room=abcd-efgh2-jkmn3");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(screen.queryByRole("button", { name: "Join the room" })).toBeNull();
    act(() => {
      window.history.replaceState(null, "", "/call#room=wxyz-abcd2-efgh3");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    press("Join the room");
    expect(room.rooms).toEqual(["wxyz-abcd2-efgh3"]);
  });

  it("joins from an invite in the chosen role", () => {
    window.history.replaceState(null, "", "/call#room=abcd-efgh2-jkmn3");
    const room = fakeRoom();
    open(room);
    fireEvent.click(screen.getByRole("radio", { name: /I speak/ }));
    press("Join the room");
    expect(room.rooms).toEqual(["abcd-efgh2-jkmn3"]);
    expect(room.sent[0]).toMatchObject({ type: "hello", role: "speaker" });
    expect(screen.getByRole("button", { name: "Start microphone" })).toBeTruthy();
  });

  it("explains a code that is not one, and accepts a pasted link", () => {
    const room = fakeRoom();
    open(room);
    const field = screen.getByLabelText("Link or room code");
    fireEvent.change(field, { target: { value: "family-1" } });
    press("Join");
    expect(screen.getByText(/That is not a room code/)).toBeTruthy();
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(room.rooms).toEqual([]);
    fireEvent.change(field, { target: { value: "https://example.org/call#room=ABCD-EFGH2-JKMN3" } });
    press("Join");
    expect(room.rooms).toEqual(["abcd-efgh2-jkmn3"]);
  });
});

describe("in the room", () => {
  it("writes signs as one growing message, takes back stray letters and starts again after a long pause", () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const room = fakeRoom();
    open(room);
    press("Create a room");
    expect(tracking.updateSettings).toHaveBeenCalledWith({ withPose: true });
    const log = screen.getByRole("log");

    act(() => commit?.(signed("H", "fs-H", 100)));
    vi.advanceTimersByTime(2500);
    act(() => commit?.(signed("I", "fs-I", 2600)));
    expect(within(log).getByText("HI")).toBeTruthy();
    expect(within(log).getAllByRole("listitem")).toHaveLength(1);
    expect(within(log).getByText("You, signed")).toBeTruthy();

    // The hands pass through an N on the way through "Hello".
    act(() => commit?.(signed("N", "fs-N", 4000)));
    unifiedLive.current = { wordSegmentStart: 3500 } as typeof unifiedLive.current;
    act(() => commit?.(signed("Hello", "uw-hello", 5200)));
    expect(within(log).getByText("HI Hello")).toBeTruthy();
    expect(room.sent.at(-1)).toMatchObject({ type: "caption", caption: { text: "HI Hello", source: "sign" } });

    vi.advanceTimersByTime(20_000);
    act(() => commit?.(signed("A", "fs-A", 30_000)));
    expect(within(log).getAllByRole("listitem")).toHaveLength(2);
  });

  it("hides the invite once the other person is there and warns when a third one is", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    room.people(2);
    room.receive({ type: "hello", role: "speaker" });
    expect(screen.getByText("The other person is here")).toBeTruthy();
    expect(screen.getByText("2 connected")).toBeTruthy();
    expect(screen.queryByText("Send this link to the other person")).toBeNull();
    press("Invite");
    expect(screen.getByText("Send this link to the other person")).toBeTruthy();
    room.people(3);
    expect(screen.getByText("More than two people are in this room")).toBeTruthy();
  });

  it("marks a message that was not sent and sends it again", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    press("Thank you");
    room.loseLast();
    expect(screen.getByText("Not sent")).toBeTruthy();
    const before = room.sent.length;
    press("Send again");
    expect(room.sent).toHaveLength(before + 1);
    expect(room.sent.at(-1)).toMatchObject({ type: "caption", caption: { text: "Thank you" } });
    expect(screen.queryByText("Not sent")).toBeNull();
  });

  it("copies the link, and says so when it cannot", async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
    vi.stubGlobal("navigator", Object.assign(Object.create(window.navigator), { clipboard: { writeText } }));
    const room = fakeRoom();
    open(room);
    press("Create a room");
    press("Copy link");
    await waitFor(() => expect(screen.getByText("Link copied")).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(`http://localhost:3000/call#room=${room.rooms[0]}`);
    press("Copy link");
    await waitFor(() => expect(screen.getByText(/Could not copy/)).toBeTruthy());
    vi.unstubAllGlobals();
  });
});

describe("for a keyboard and a screen reader", () => {
  const heading = () => screen.getByRole("heading", { level: 1 });

  it("moves focus to the heading of the new screen after creating, leaving and joining a room", () => {
    const room = fakeRoom();
    open(room);
    expect(document.activeElement).toBe(document.body); // nothing is taken on arrival
    press("Create a room");
    expect(document.activeElement).toBe(heading());
    press("Leave");
    expect(screen.getByRole("button", { name: "Create a room" })).toBeTruthy();
    expect(document.activeElement).toBe(heading());

    fireEvent.change(screen.getByLabelText("Link or room code"), { target: { value: "abcd-efgh2-jkmn3" } });
    press("Join");
    expect(room.rooms.at(-1)).toBe("abcd-efgh2-jkmn3");
    expect(document.activeElement).toBe(heading());
  });

  it("moves focus to the heading when Try again takes the notice and its button away", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    (document.activeElement as HTMLElement).blur();
    room.become("failed");
    press("Try again");
    expect(document.activeElement).toBe(heading());
  });

  it("keeps the conversation a list inside the live region", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    room.receive({ type: "caption", caption: { id: "x1", from: "speaker", source: "typed", text: "Hello", sentAt: 1, sender: "abcdef12" } });
    room.receive({ type: "caption", caption: { id: "x2", from: "speaker", source: "typed", text: "There", sentAt: 2, sender: "abcdef12" } });
    const log = screen.getByRole("log");
    expect(log.tagName).toBe("DIV");
    const list = within(log).getByRole("list");
    expect(list.getAttribute("role")).toBeNull(); // a plain <ol>: the browser gives it the list meaning
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("puts Clear beside the conversation heading, before the messages", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    room.receive({ type: "caption", caption: { id: "x1", from: "speaker", source: "typed", text: "Hello", sentAt: 1, sender: "abcdef12" } });
    const clear = screen.getByRole("button", { name: "Clear" });
    const title = screen.getByRole("heading", { name: "Conversation" });
    expect(title.parentElement!.contains(clear)).toBe(true);
    expect(clear.compareDocumentPosition(screen.getByRole("log")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("colours a message by whose it is, not by the role", () => {
    const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "call.css"), "utf8");
    expect(css).not.toMatch(/\.call-message\[data-from/);
    expect(css).toMatch(/\.call-message\[data-mine\]\s*\{[^}]*background/);
    // Mine and theirs are told apart in the markup the colours hang on, and the name stays in words.
    const room = fakeRoom();
    open(room);
    press("Create a room");
    fireEvent.change(screen.getByLabelText("Type a message"), { target: { value: "From me" } });
    press("Send");
    room.receive({ type: "caption", caption: { id: "x1", from: "signer", source: "typed", text: "Same role", sentAt: 1, sender: "abcdef12" } });
    const [mine, theirs] = within(screen.getByRole("log")).getAllByRole("listitem");
    expect(mine.hasAttribute("data-mine")).toBe(true);
    expect(theirs.hasAttribute("data-mine")).toBe(false);
    expect(mine.textContent).toContain("You");
    expect(theirs.textContent).toContain("Signer");
  });

  it("says that a message written while reconnecting is not sent yet, until the connection is back", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    room.become("reconnecting");
    fireEvent.change(screen.getByLabelText("Type a message"), { target: { value: "Are you there" } });
    press("Send");
    const line = within(screen.getByRole("log")).getByRole("listitem");
    expect(line.textContent).toContain("Not sent yet. It goes out when the connection is back.");
    expect(line.hasAttribute("data-held")).toBe(true);
    room.become("connected");
    expect(line.textContent).not.toContain("Not sent yet");
  });
});

describe("the signer's own settings", () => {
  const enter = () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    return room;
  };

  it("uses the saved word delay and word score without the Studio having been opened", () => {
    window.localStorage.setItem(WORD_DELAY_KEY, "1.6");
    window.localStorage.setItem(WORD_SCORE_KEY, "0.05");
    enter();
    expect(recogniser.setWordDelay).toHaveBeenLastCalledWith(1.6);
    expect(recogniser.setWordScore).toHaveBeenLastCalledWith(0.05);
    // The stabiliser must not hold back a word the model lets through: same rule as in the Studio.
    expect(recogniser.minScore).toBe(Math.min(UNIFIED_STABILIZER.minScore, 0.05));
  });

  it("falls back to the Studio's defaults when nothing is saved or the value is out of range", () => {
    window.localStorage.setItem(WORD_DELAY_KEY, String(WORD_DELAY_RANGE.max + 5));
    enter();
    expect(recogniser.setWordDelay).toHaveBeenLastCalledWith(WORD_DELAY_RANGE.default);
    expect(recogniser.setWordScore).toHaveBeenLastCalledWith(WORD_SCORE_RANGE.default);
    expect(recogniser.minScore).toBe(Math.min(UNIFIED_STABILIZER.minScore, WORD_SCORE_RANGE.default));
  });

  it("offers to load the sign model again when it could not be loaded", () => {
    recogniser.modelStatus = "error";
    enter();
    expect(screen.getByText("The sign model could not be loaded. You can still type.")).toBeTruthy();
    press("Try loading again");
    expect(recogniser.reload).toHaveBeenCalledTimes(1);
  });
});

describe("when the person goes to another page and comes back", () => {
  it("puts the room back in the address", async () => {
    const room = fakeRoom();
    const page = (mode: "visible" | "hidden") => (
      <I18nProvider><Activity mode={mode}><CallClient createTransport={room.createTransport} /></Activity></I18nProvider>
    );
    const view = render(page("visible"));
    press("Create a room");
    const code = room.rooms[0];
    view.rerender(page("hidden"));
    window.history.replaceState(null, "", "/learn");
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 5))));
    expect(window.location.pathname).toBe("/learn"); // nothing is written to another page's address
    expect(window.location.hash).toBe("");

    window.history.replaceState(null, "", "/call");
    view.rerender(page("visible"));
    await waitFor(() => expect(window.location.hash).toBe(`#room=${code}`));
    expect(room.rooms).toEqual([code, code]);
  });
});

describe("when the connection has a problem", () => {
  it("keeps going while it reconnects", () => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    room.become("reconnecting");
    expect(screen.getByText("Connection lost. Trying again…")).toBeTruthy();
    expect((screen.getByLabelText("Type a message") as HTMLInputElement).disabled).toBe(false);
  });

  it.each([
    ["full", "This room is full", "Create a new room"],
    ["failed", "Could not connect to the room", "Try again"],
    ["closed", "The room was closed", "Create a new room"],
  ] as const)("says what to do when it is %s", (status, title, button) => {
    const room = fakeRoom();
    open(room);
    press("Create a room");
    press("Hello");
    room.become(status);
    expect(screen.getByRole("alert").textContent).toContain(title);
    // What was said stays readable, but nothing more can be sent.
    expect(within(screen.getByRole("log")).getByText("Hello")).toBeTruthy();
    expect((screen.getByLabelText("Type a message") as HTMLInputElement).disabled).toBe(true);
    press(button);
    expect(room.rooms).toHaveLength(2);
    expect(room.rooms[1] === room.rooms[0]).toBe(status === "failed");
    expect(within(screen.getByRole("log")).getByText("Hello")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

it("asks before a message is sent to a voice that is not on the device", () => {
  window.history.replaceState(null, "", "/call#room=abcd-efgh2-jkmn3");
  const room = fakeRoom();
  open(room);
  fireEvent.click(screen.getByRole("radio", { name: /I speak/ }));
  press("Join the room");
  room.receive({ type: "caption", caption: { id: "x1", from: "signer", source: "sign", text: "WATER", sentAt: 1 } });
  press("Read aloud");
  expect(screen.getByText("This voice is not on your device")).toBeTruthy();
  expect(speech.spoken).toEqual([]);
  press("Allow and read");
  expect(speech.spoken).toEqual(["WATER"]);
  expect(screen.queryByText("This voice is not on your device")).toBeNull();
});
