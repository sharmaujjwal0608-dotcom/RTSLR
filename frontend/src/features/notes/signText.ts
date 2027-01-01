/** How recognised signs become the text of a note. */

/** A pause this long between two letters starts a new word. */
export const SPELL_GAP_MS = 5000;

export type WrittenSign = {
  label: string;
  /** A whole-word sign, not one letter of a word being spelled. The word "I" is one letter long, so its length does not tell. */
  isWord: boolean;
  /** Time since the last sign; Infinity for the first. */
  gapMs: number;
  /** Letters at the end of the text that were part of this sign and must go (see StrayLetters). */
  strayLetters?: number;
};

export function addSign(text: string, { label, isWord, gapMs, strayLetters = 0 }: WrittenSign): string {
  const sign = label.trim();
  if (!sign) return text;
  let before = text;
  for (let i = 0; i < strayLetters; i++) before = before.replace(/ +$/, "").slice(0, -1);
  const open = before !== "" && !/\s$/.test(before); // the text ends inside a word
  if (isWord) return `${before}${open ? " " : ""}${sign} `;
  return `${before}${open && gapMs > SPELL_GAP_MS ? " " : ""}${sign}`;
}
