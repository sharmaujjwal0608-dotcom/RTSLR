import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STUDIO_SETTINGS, SettingsPanel, type SettingsPanelProps } from "./SettingsPanel";

afterEach(cleanup);

const MODEL = {
  stageA: "rtslr-isl-unified-stage-a",
  trial: "rtslr-isl-unified-trial-112",
  own: "rtslr-isl-user-templates",
};

function show(patch: Partial<SettingsPanelProps> = {}) {
  const props: SettingsPanelProps = {
    modelId: MODEL.stageA,
    settings: DEFAULT_STUDIO_SETTINGS,
    onChange: vi.fn(),
    wordDelay: 0.9,
    onWordDelayChange: vi.fn(),
    wordScore: 0.15,
    onWordScoreChange: vi.fn(),
    ...patch,
  };
  render(<SettingsPanel {...props} />);
  return props;
}

const slider = (name: RegExp) => screen.getByRole<HTMLInputElement>("slider", { name });
const range = (el: HTMLInputElement) => ({ min: el.min, max: el.max, step: el.step, value: el.value });

describe.each([MODEL.stageA, MODEL.trial])("word settings for %s", (modelId) => {
  it("changes the word time and the word score separately", () => {
    const p = show({ modelId });
    const time = slider(/time to write a word/i);
    const score = slider(/score a word needs/i);
    expect(range(time)).toEqual({ min: "0.5", max: "2", step: "0.1", value: "0.9" });
    expect(range(score)).toEqual({ min: "0.05", max: "0.5", step: "0.05", value: "0.15" });
    expect(time.getAttribute("aria-valuetext")).toBe("0.9 s");
    expect(score.getAttribute("aria-valuetext")).toBe("0.15");
    fireEvent.change(time, { target: { value: "0.5" } });
    expect(p.onWordDelayChange).toHaveBeenCalledWith(0.5);
    expect(p.onWordScoreChange).not.toHaveBeenCalled();
    fireEvent.change(score, { target: { value: "0.3" } });
    expect(p.onWordScoreChange).toHaveBeenCalledWith(0.3);
  });

  it("names the default of each and puts both back with the one Reset", () => {
    const p = show({ modelId, wordDelay: 1.4, wordScore: 0.3 });
    expect(screen.getByText(/Default 0\.9 s\./)).toBeTruthy();
    expect(screen.getByText(/Default 0\.15\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reset these settings" }));
    expect(p.onWordDelayChange).toHaveBeenCalledWith(0.9);
    expect(p.onWordScoreChange).toHaveBeenCalledWith(0.15);
    expect(screen.getByText("These settings are back to their defaults.").getAttribute("role")).toBe("status");
  });

  it("does not show the hold time and score that this model does not read", () => {
    show({ modelId });
    expect(screen.getAllByRole("slider")).toHaveLength(2);
    expect(screen.queryByRole("switch", { name: /while it is held/i })).toBeNull();
  });
});

describe.each([MODEL.own])("still-shape model %s", (modelId) => {
  it("has the hold time and the score, and Reset puts every default back", () => {
    const p = show({ modelId, settings: { ...DEFAULT_STUDIO_SETTINGS, holdSeconds: 2, minScore: 0.6, mirror: false } });
    expect(range(slider(/Time to hold a sign/))).toEqual({ min: "0.5", max: "2.5", step: "0.1", value: "2" });
    expect(range(slider(/Score a sign needs/))).toEqual({ min: "0.5", max: "0.95", step: "0.05", value: "0.6" });
    fireEvent.click(screen.getByRole("button", { name: "Reset these settings" }));
    expect(p.onChange).toHaveBeenLastCalledWith(DEFAULT_STUDIO_SETTINGS);
    expect(p.onWordDelayChange).not.toHaveBeenCalled();
  });
});

it("shows the five picture switches for every model", () => {
  const p = show();
  for (const name of [/Mirror the picture/, "Draw the hand points", "Draw a box around each hand", "Show the sign beside the hand", /Smooth hand points/]) {
    expect(screen.getByRole("switch", { name })).toBeTruthy();
  }
  fireEvent.click(screen.getByRole("switch", { name: "Draw a box around each hand" }));
  expect(p.onChange).toHaveBeenCalledWith({ bbox: true });
});
