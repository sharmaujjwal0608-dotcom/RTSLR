import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UseTranscriptResult } from "@/features/language";
import type { UseRecognitionResult } from "@/features/recognition";

const h = vi.hoisted(() => ({ store: null as unknown }));

vi.mock("@/features/recognition", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/recognition")>();
  return { ...actual, getSampleStore: () => h.store };
});

import { INITIAL_RECOGNITION_SNAPSHOT, MemorySampleBackend, MODEL_IDS, SampleStore } from "@/features/recognition";
import { HistoryPanel } from "./HistoryPanel";
import { TrainPanel } from "./TrainPanel";

afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("History", () => {
  const session = (id: string, text: string) => ({
    id, startedAt: 0, endedAt: Date.UTC(2026, 0, 5, 10, 0), outputLanguage: "en", text: { en: text, hi: text }, tokens: [{}, {}], signLanguages: [], modelIds: [],
  });
  function show(history: ReturnType<typeof session>[]) {
    const transcript = {
      isEmpty: true, finishSession: vi.fn(), keepHistory: false, setKeepHistory: vi.fn(), historyStorageError: null,
      history, deleteSession: vi.fn(), deleteAllSessions: vi.fn(),
    };
    render(<HistoryPanel transcript={transcript as unknown as UseTranscriptResult} />);
    return transcript;
  }

  it("says so when there is no finished session and offers nothing to delete", () => {
    show([]);
    expect(screen.getByText("No finished sessions yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
  });

  it("asks before one session is deleted, and Keep leaves it", () => {
    const transcript = show([session("a", "HELLO"), session("b", "SCHOOL")]);
    expect(screen.getByText("Finished sessions: 2")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /^Delete session/ })[0]);
    expect(screen.getByText("Delete this session?")).toBeTruthy();
    expect(transcript.deleteSession).not.toHaveBeenCalled();
    fireEvent.click(button("Keep"));
    expect(transcript.deleteSession).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: /^Delete session/ })[0]);
    fireEvent.click(button("Delete session"));
    expect(transcript.deleteSession).toHaveBeenCalledWith("a");
  });

  it("asks before all history is deleted and says how many sessions go", () => {
    const transcript = show([session("a", "HELLO"), session("b", "SCHOOL")]);
    fireEvent.click(button("Delete all history"));
    expect(screen.getByText(/Every finished session will be deleted \(2 in all\)/)).toBeTruthy();
    expect(transcript.deleteAllSessions).not.toHaveBeenCalled();
    fireEvent.click(button("Delete all history"));
    expect(transcript.deleteAllSessions).toHaveBeenCalledTimes(1);
  });

  it("counts what a session holds in plain words, one or many", () => {
    show([{ ...session("a", "HELLO"), tokens: [{}] }, session("b", "SCHOOL")]);
    expect(screen.getByText("1 sign or typed piece")).toBeTruthy();
    expect(screen.getByText("2 signs and typed pieces")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/token/i);
  });

  it("moves focus to the list of sessions after Finish session", () => {
    const transcript = { isEmpty: false, finishSession: vi.fn(), keepHistory: false, setKeepHistory: vi.fn(), historyStorageError: null, history: [], deleteSession: vi.fn(), deleteAllSessions: vi.fn() };
    render(<HistoryPanel transcript={transcript as unknown as UseTranscriptResult} />);
    const finish = button("Finish session");
    finish.focus();
    fireEvent.click(finish);
    expect(transcript.finishSession).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.textContent).toBe("Session history");
  });

  it("keeps a very long session to a few lines without cutting the page", () => {
    show([session("a", "WORD ".repeat(400))]);
    expect(screen.getByText(/^WORD WORD/).className).toContain("line-clamp-3");
  });
});

describe("Train", () => {
  let store: SampleStore;
  const recognition = {
    ...INITIAL_RECOGNITION_SNAPSHOT, startRecording: vi.fn(), cancelRecording: vi.fn(), clearRecordingStatus: vi.fn(), reset: vi.fn(), reload: vi.fn(),
  } as unknown as UseRecognitionResult;
  const show = (hasSource = true) =>
    render(<TrainPanel recognition={recognition} hasSource={hasSource} modelId={MODEL_IDS.unified} onUseUserModel={() => {}} />);
  beforeEach(() => {
    store = new SampleStore(new MemorySampleBackend());
    h.store = store;
  });

  it("says that nothing is recorded yet, never names ASL, and asks for a camera first", () => {
    show(false);
    expect(screen.getByText("No signs recorded yet")).toBeTruthy();
    expect(screen.getByText("Start the camera or the simulator first.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/ASL/);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Record samples" }).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Delete all samples" })).toBeNull();
  });

  it("K-06: has no hands choice, says how the number of hands is decided, and records with name and count only", () => {
    show();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText(/saved with the number of hands the camera sees/)).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Name of the sign" }), { target: { value: "my sign" } });
    fireEvent.click(screen.getByRole("button", { name: "Record samples" }));
    expect(recognition.startRecording).toHaveBeenCalledWith("MY_SIGN", "my sign", 15);
  });

  it("leaves the number of samples as typed and limits it only when the field is left or recording starts", () => {
    show();
    const count = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Samples to record" });
    fireEvent.change(count, { target: { value: "2" } });
    expect(count.value).toBe("2");
    fireEvent.change(count, { target: { value: "20" } });
    expect(count.value).toBe("20");
    fireEvent.blur(count);
    expect(count.value).toBe("20");
    for (const [typed, limited] of [["2", "5"], ["200", "60"], ["", "15"], ["7.6", "8"]]) {
      fireEvent.change(count, { target: { value: typed } });
      fireEvent.blur(count);
      expect(count.value).toBe(limited);
    }
    fireEvent.change(count, { target: { value: "999" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Name of the sign" }), { target: { value: "wave" } });
    fireEvent.click(screen.getByRole("button", { name: "Record samples" }));
    expect(recognition.startRecording).toHaveBeenLastCalledWith("WAVE", "wave", 60);
    expect(count.value).toBe("60");
  });

  it("says in words when a file cannot be imported", async () => {
    show();
    const input = document.querySelector<HTMLInputElement>("input[type=file]");
    expect(input?.hidden).toBe(true);
    const file = new File(["not json"], "x.json", { type: "application/json" });
    await act(async () => {
      fireEvent.change(input as HTMLInputElement, { target: { files: [file] } });
    });
    await waitFor(() => expect(screen.getByText(/The file could not be imported/)).toBeTruthy());
  });
});
