import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import type { CommitEvent } from "@/types/recognition";

// The camera and the recogniser are replaced: this test is about what the call
// screen does with a recognised sign, not about recognising one.
let commit: ((event: CommitEvent) => void) | undefined;

vi.mock("@/features/tracking", () => ({
  useHandTracking: () => ({
    state: { status: "running", source: "camera", error: null, fps: 30, handCount: 1 },
    videoRef: { current: null },
    canvasRef: { current: null },
    onFrame: () => () => {},
    startCamera: vi.fn(),
    startSimulator: vi.fn(),
    stop: vi.fn(),
    resume: vi.fn(),
  }),
}));

vi.mock("@/features/recognition", () => ({
  resolveDefaultModel: () => new Promise(() => {}),
  useRecognition: (options: { onCommit?: (event: CommitEvent) => void }) => {
    commit = options.onCommit;
    return {
      state: { phase: "idle", classId: null, label: null, holdProgress: 0, latest: null },
      modelStatus: "ready",
      modelMessage: null,
      modelInfo: { name: "ASL prototype", signLanguage: "ASL", validated: false },
      reset: () => {},
    };
  },
}));

import { CallClient } from "./CallClient";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const sign = (label: string): CommitEvent => ({
  classId: label,
  label,
  modelId: "rtslr-legacy-asl",
  signLanguage: "ASL",
  timestamp: 0,
});

it("puts each recognised letter straight into the conversation as one growing signed message", () => {
  vi.useFakeTimers({ now: 1_000_000 });
  render(<I18nProvider><CallClient /></I18nProvider>);
  const log = screen.getByRole("log");
  expect(screen.queryByText("Your signed message")).toBeNull();

  act(() => commit?.(sign("H")));
  expect(within(log).getByText("H")).toBeTruthy();

  vi.advanceTimersByTime(2500);
  act(() => commit?.(sign("I")));
  expect(within(log).getByText("HI")).toBeTruthy();
  expect(within(log).getAllByRole("listitem")).toHaveLength(1);
  expect(within(log).getByText("signed")).toBeTruthy();

  // A long pause starts a new message.
  vi.advanceTimersByTime(20_000);
  act(() => commit?.(sign("A")));
  expect(within(log).getAllByRole("listitem")).toHaveLength(2);
});
