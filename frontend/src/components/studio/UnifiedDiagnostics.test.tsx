import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { unifiedLive, type UnifiedLive } from "@/features/recognition";
import { UnifiedDiagnostics } from "./UnifiedDiagnostics";

const live = (patch: Partial<UnifiedLive> = {}): UnifiedLive => ({
  t: 5000,
  hands: 2,
  body: "sitting",
  handHeight: 0.42,
  raised: true,
  moving: false,
  speed: null,
  segment: { ms: 1200, letterRuns: 2 } as UnifiedLive["segment"],
  letters: [{ name: "A", score: 0.81 }, { name: "S", score: 0.1 }] as UnifiedLive["letters"],
  lastCheck: null,
  wordSegmentStart: null,
  ...patch,
});

beforeEach(() => {
  vi.useFakeTimers();
  unifiedLive.current = live();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  unifiedLive.current = null;
});

it("shows what the model sees now: hands, body, the sign in progress and the letter guesses", () => {
  render(<UnifiedDiagnostics running />);
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.getByText("sitting: hips worked out from the shoulders")).toBeTruthy();
  expect(screen.getByText("0.42 (raised)")).toBeTruthy();
  expect(screen.getByText("Sign in progress: 1.2 s, 2 held letters")).toBeTruthy();
  expect(screen.getByText(/1\. A/).textContent).toContain("0.81");
  expect(screen.getByText(/Last word check: none yet/)).toBeTruthy();
});

it("shows the last word check with its words and the score that was needed", () => {
  unifiedLive.current = live({
    lastCheck: { t: 4000, ms: 1500, outcome: "no_word", needed: 0.15, words: [{ name: "hello", label: "hello", score: 0.09 }] } as UnifiedLive["lastCheck"],
  });
  render(<UnifiedDiagnostics running />);
  act(() => { vi.advanceTimersByTime(200); });
  expect(screen.getByText(/1\.0 s ago, sign of 1\.5 s\): no word scored high enough \(needs 0\.15\)/)).toBeTruthy();
  expect(screen.getByText(/1\. hello/).textContent).toContain("0.09");
});

it("asks for the camera while there is no live picture", () => {
  render(<UnifiedDiagnostics running={false} />);
  act(() => { vi.advanceTimersByTime(400); });
  expect(screen.getByText("Start the camera to see live values.")).toBeTruthy();
});

it("reads and redraws nothing while it is closed", () => {
  const spy = vi.spyOn(window, "setInterval");
  render(<UnifiedDiagnostics running active={false} />);
  expect(spy).not.toHaveBeenCalled();
});

it("announces nothing by itself: the stage has the one status line", () => {
  const { container } = render(<UnifiedDiagnostics running />);
  act(() => { vi.advanceTimersByTime(200); });
  expect(container.querySelector("[aria-live], [role=status], [role=alert]")).toBeNull();
  expect(screen.queryByRole("slider")).toBeNull();
});
