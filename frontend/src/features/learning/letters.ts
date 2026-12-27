/**
 * The drawn letters: which signs have a drawing, and where each drawing comes from.
 *
 * The drawings are the measured hand points in `content/demo/islLetterPoses.ts`. That file names one photo per letter
 * and, in its header, the licence of each dataset. Both are repeated next to every drawing.
 */

import { ISL_LETTER_POSES, type DemoLetter } from "@/content/demo/islLetterPoses";
import type { SignItem } from "./content";

export type LetterDataset = "ISLAN" | "RealSign";

/** Name and licence as they are written on the page. From the header of islLetterPoses.ts. */
export const LETTER_DATASETS: Readonly<Record<LetterDataset, { name: string; licence: string }>> = {
  ISLAN: { name: "ISLAN", licence: "CC BY 4.0" },
  RealSign: { name: "RealSign", licence: "CC0" },
};

/** The letter a sign is drawn as, or null when there is no drawing for it (every word and number). */
export function drawnLetter(sign: Pick<SignItem, "en" | "kind">): DemoLetter | null {
  return sign.kind === "letter" && Object.hasOwn(ISL_LETTER_POSES, sign.en) ? (sign.en as DemoLetter) : null;
}

/** The dataset whose photo a letter was measured from. The photo path starts with the dataset's name. */
export function letterSource(letter: DemoLetter): { dataset: LetterDataset; name: string; licence: string } {
  const dataset = ISL_LETTER_POSES[letter].source.split("/")[0];
  if (dataset !== "ISLAN" && dataset !== "RealSign") throw new Error(`Unknown source of letter ${letter}: ${dataset}`);
  return { dataset, ...LETTER_DATASETS[dataset] };
}
