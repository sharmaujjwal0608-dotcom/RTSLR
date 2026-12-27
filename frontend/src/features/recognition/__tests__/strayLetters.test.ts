import { expect, it } from "vitest";
import type { CommitEvent } from "@/types/recognition";
import { StrayLetters } from "../strayLetters";

const commit = (classId: string, timestamp: number): CommitEvent => ({ classId, label: classId.slice(3), modelId: "m", signLanguage: "ISL", timestamp });

it("takes back only the letters written since the word began", () => {
  const stray = new StrayLetters();
  expect(stray.before(commit("fs-H", 1000), null)).toBe(0);
  expect(stray.before(commit("fs-N", 5200), null)).toBe(0);
  expect(stray.before(commit("fs-O", 5600), null)).toBe(0);
  expect(stray.before(commit("uw-hello", 6500), 5000)).toBe(2);
  // They are gone now: the next word does not remove them again.
  expect(stray.before(commit("uw-hello", 9000), 5000)).toBe(0);
});

it("removes nothing when the start of the word is not known, or for other models", () => {
  const stray = new StrayLetters();
  stray.before(commit("fs-A", 100), null);
  expect(stray.before(commit("uw-bank", 300), null)).toBe(0);
  expect(stray.before(commit("custom", 400), 0)).toBe(0);
});
