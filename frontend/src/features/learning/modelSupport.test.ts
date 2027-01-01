import { describe, expect, it } from "vitest";
import WORDS from "@/features/recognition/models/unified/words_trial.json";
import { SIGNS, type SignItem } from "./content";
import { SAME_SIGN, modelSupport, wordLabel } from "./modelSupport";

const sign = (en: string): SignItem => {
  const found = SIGNS.find((entry) => entry.en === en);
  if (!found) throw new Error(`no sign "${en}"`);
  return found;
};
const reads = (en: string) => modelSupport(sign(en)).reads;

describe("modelSupport", () => {
  it("says every letter is read as a letter, and no digit is read", () => {
    for (const entry of SIGNS.filter((s) => s.kind === "letter")) expect(modelSupport(entry)).toEqual({ reads: "letter" });
    for (const entry of SIGNS.filter((s) => s.kind === "digit")) expect(modelSupport(entry)).toEqual({ reads: "nothing" });
  });

  it("finds the words of the model", () => {
    for (const en of ["Hello", "Good morning", "Thank you", "Yes", "Water", "Family"]) expect(reads(en)).toBe("word");
  });

  it("does not claim a word that only the removed 262-word model had", () => {
    for (const en of ["Monday", "Brother", "Name"]) expect(reads(en)).toBe("nothing");
  });

  it("does not match a near name", () => {
    // The model has "bye" and "how are you".
    expect(reads("Goodbye")).toBe("nothing");
    expect(reads("How")).toBe("nothing");
    expect(modelSupport({ en: "Goodnight", kind: "word" })).toEqual({ reads: "nothing" });
    expect(modelSupport({ en: "Hell", kind: "word" })).toEqual({ reads: "nothing" });
  });

  it("takes another name for the same sign only when both records give the same Hindi word", () => {
    expect(Object.keys(SAME_SIGN).sort()).toEqual(["home", "railway station", "shop"]);
    for (const [name, label] of Object.entries(SAME_SIGN)) {
      const learn = SIGNS.find((entry) => wordLabel(entry.en) === name);
      expect(learn, name).toBeTruthy();
      // The model's record and the Learn record agree on the meaning.
      expect(WORDS[label as keyof typeof WORDS].hi, name).toBe(learn!.hi);
      // The name itself is not a label, so the pair is needed and cannot hide an exact match.
      expect(Object.hasOwn(WORDS, name), name).toBe(false);
      expect(modelSupport(learn!)).toEqual({ reads: "word", listedAs: label });
    }
  });

  it("says nothing reads a word that is not in the list", () => {
    expect(reads("Money")).toBe("nothing");
    expect(reads("Village")).toBe("nothing");
  });

  it("ignores case and spare spaces only", () => {
    expect(wordLabel("  Good   Morning ")).toBe("good morning");
    expect(modelSupport({ en: " GOOD  morning", kind: "phrase" })).toEqual({ reads: "word" });
  });

  it("is not fooled by names that every object has", () => {
    expect(modelSupport({ en: "constructor", kind: "word" })).toEqual({ reads: "nothing" });
    expect(modelSupport({ en: "toString", kind: "word" })).toEqual({ reads: "nothing" });
  });

  it("matches the word list as it is today", () => {
    expect(Object.keys(WORDS)).toHaveLength(139);
    const words = SIGNS.filter((s) => s.kind === "word" || s.kind === "phrase");
    const read = words.filter((s) => modelSupport(s).reads === "word");
    expect(words).toHaveLength(68);
    expect(read.map((s) => s.en)).toEqual([
      "Hello", "Good morning", "Good night", "Welcome", "Thank you", "Please", "Sorry", "Yes", "No", "Help", "Water", "Food", "Home",
      "Work", "Friend", "Good", "Bad", "Family", "Mother", "Father", "Sister", "Husband", "Child", "What", "Where", "Why", "Which",
      "Today", "Tomorrow", "Yesterday", "Morning", "School", "Hospital", "Market", "Shop", "Office", "Bank", "Temple",
      "Railway station", "City", "India",
    ]);
    // Every label of a matched word really is that word, in the model's own English, unless it is a pair of SAME_SIGN.
    for (const entry of read) {
      if (Object.hasOwn(SAME_SIGN, wordLabel(entry.en))) continue;
      expect(WORDS[wordLabel(entry.en) as keyof typeof WORDS].en.toLowerCase()).toBe(entry.en.toLowerCase());
    }
  });
});
