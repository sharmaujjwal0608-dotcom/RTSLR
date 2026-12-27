import { afterEach, describe, expect, it, vi } from "vitest";
import * as tracking from "@/features/tracking/landmarker";
import { DEFAULT_HAND_MODEL_URL, getHandModelUrl } from "./handModelUrl";

afterEach(() => vi.unstubAllEnvs());

describe("the hand model address for pages without a camera", () => {
  it("is the address the tracking code loads", () => {
    expect(DEFAULT_HAND_MODEL_URL).toBe(tracking.DEFAULT_HAND_MODEL_URL);
    expect(getHandModelUrl()).toBe(tracking.getHandModelUrl());
  });

  it("follows NEXT_PUBLIC_HAND_MODEL_URL in the same way", () => {
    vi.stubEnv("NEXT_PUBLIC_HAND_MODEL_URL", "https://models.example/hand.task");
    expect(getHandModelUrl()).toBe("https://models.example/hand.task");
    expect(getHandModelUrl()).toBe(tracking.getHandModelUrl());
  });

  it("uses the site's own file when the setting is empty", () => {
    vi.stubEnv("NEXT_PUBLIC_HAND_MODEL_URL", "");
    expect(getHandModelUrl()).toBe(DEFAULT_HAND_MODEL_URL);
    expect(getHandModelUrl()).toBe(tracking.getHandModelUrl());
  });
});
