import { expect, it } from "vitest";
import WORDS from "@/features/recognition/models/unified/words_trial.json";
import { selectDefaultModelId, wordCount } from "@/features/recognition";
import { WORD_TOPICS } from "./words";

it("lists every word of the model once, and nothing else", () => {
  const listed = Object.values(WORD_TOPICS).flat();
  expect([...listed].sort()).toEqual(Object.keys(WORDS).sort());
  expect(new Set(listed).size).toBe(wordCount(selectDefaultModelId(false)));
});
