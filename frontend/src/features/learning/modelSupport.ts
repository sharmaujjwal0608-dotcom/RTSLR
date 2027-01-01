/**
 * Whether the ISL model the Studio opens with has a sign in its list.
 *
 * The word list is the model's own label file. A word counts when its English name is the same as a label after
 * lower-casing and trimming. A different name counts only when it is in SAME_SIGN below. Other near names ("How" and
 * "how are you", "Work" and "job") are left out on purpose, because saying that a model reads a word it was not
 * trained on would be a false claim.
 *
 * This says what a model was trained to read. It never says that the model reads it correctly.
 */

import WORDS from "@/features/recognition/models/unified/words_trial.json";
import type { SignItem } from "./content";

export type ModelSupport =
  /** One of the 26 letters. */
  | { reads: "letter" }
  /** A word in the model's list. */
  | { reads: "word"; /** The model's own name for it, when it differs. */ listedAs?: string }
  /** The model does not have it: all digits, and every word outside its list. */
  | { reads: "nothing" };

/**
 * Words of Learn ISL that a model lists under another English name. A pair is here only when both records give the
 * same meaning: the Hindi of the Learn word and the Hindi of the model's label are the same word, which
 * modelSupport.test.ts checks. The Hindi of both still waits for a native reader, so a pair can be withdrawn.
 */
export const SAME_SIGN: Readonly<Record<string, string>> = {
  shop: "store or shop",
  "railway station": "train station",
  home: "house",
};

/** A label of the word lists is lower case with single spaces. */
export function wordLabel(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function modelSupport(sign: Pick<SignItem, "en" | "kind">): ModelSupport {
  if (sign.kind === "letter") return { reads: "letter" };
  if (sign.kind === "digit") return { reads: "nothing" };
  const name = wordLabel(sign.en);
  const listedAs = Object.hasOwn(SAME_SIGN, name) ? SAME_SIGN[name] : undefined;
  const label = listedAs ?? name;
  if (!Object.hasOwn(WORDS, label)) return { reads: "nothing" };
  return listedAs ? { reads: "word", listedAs } : { reads: "word" };
}
