import { describe, expect, it } from "vitest";
import { ISL_LETTER_POSES, type DemoLetter } from "@/content/demo/islLetterPoses";
import { SIGNS } from "./content";
import { drawnLetter, letterSource } from "./letters";

const LETTERS = Object.keys(ISL_LETTER_POSES) as DemoLetter[];

describe("drawnLetter", () => {
  it("gives every letter of the list its drawing, and nothing else one", () => {
    const drawn = SIGNS.filter((sign) => drawnLetter(sign) !== null);
    expect(drawn.map((sign) => drawnLetter(sign)).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(drawn.every((sign) => sign.category === "alphabet")).toBe(true);
    expect(drawnLetter({ en: "I", kind: "word" })).toBeNull();
    expect(drawnLetter({ en: "5", kind: "digit" })).toBeNull();
    expect(drawnLetter({ en: "constructor", kind: "letter" })).toBeNull();
  });
});

describe("letterSource", () => {
  it("names the dataset and licence of each letter's photo", () => {
    expect(letterSource("A")).toEqual({ dataset: "ISLAN", name: "ISLAN", licence: "CC BY 4.0" });
    expect(letterSource("J")).toEqual({ dataset: "RealSign", name: "RealSign", licence: "CC0" });
  });

  it("agrees with the header of the pose file: C J L Q R S V are from RealSign, the rest from ISLAN", () => {
    const realSign = LETTERS.filter((letter) => letterSource(letter).dataset === "RealSign");
    expect(realSign.join("")).toBe("CJLQRSV");
    expect(LETTERS.filter((letter) => letterSource(letter).dataset === "ISLAN")).toHaveLength(19);
  });
});
