import { describe, expect, it } from "vitest";
import { ISL_LETTER_POSES } from "@/content/demo/islLetterPoses";
import { DEMO_LETTERS, handPaths, handsOf, leavesSomethingOut, mixHands, toDemoLetters } from "./handShape";

describe("the measured letter shapes", () => {
  it("has all 26 letters, each with 21 points per hand inside the square and a named source", () => {
    expect(DEMO_LETTERS.join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    for (const letter of DEMO_LETTERS) {
      const pose = ISL_LETTER_POSES[letter];
      expect(pose.source).toMatch(/^(ISLAN|RealSign)\/.+\.jpg$/);
      for (const hand of pose.hands) {
        expect(hand).toHaveLength(21);
        for (const [x, y] of hand) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1000);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(1000);
        }
      }
    }
  });
});

describe("drawing hands", () => {
  it("draws two hands for a two-handed letter and one for a one-handed letter", () => {
    expect(handsOf("H").map((h) => h.shown)).toEqual([1, 1]);
    expect(handsOf("C").map((h) => h.shown).sort()).toEqual([0, 1]);
  });

  it("goes from one letter to the next through shapes in between", () => {
    const from = handsOf("H");
    const to = handsOf("I");
    expect(mixHands(from, to, 0)).toEqual(from);
    expect(mixHands(from, to, 1)[0].points[8][0]).toBeCloseTo(to[0].points[8][0]);
    const half = mixHands(from, to, 0.5)[1].points[8];
    expect(half[0]).toBeCloseTo((from[1].points[8][0] + to[1].points[8][0]) / 2);
  });

  it("fades a hand in where it belongs instead of flying it across", () => {
    const one = handsOf("C");
    const two = handsOf("H");
    const side = one[0].shown === 0 ? 0 : 1;
    const early = mixHands(one, two, 0.1)[side];
    expect(early.shown).toBeCloseTo(0.1);
    expect(early.points).toEqual(two[side].points);
  });

  it("gives a palm, five fingers with their edges, and positive widths", () => {
    const { palm, fingers, creases, widths, thickness } = handPaths(handsOf("B")[0].points);
    expect(palm).toMatch(/^M.*Z$/);
    expect(fingers).toHaveLength(5);
    expect(creases).toHaveLength(5);
    expect(Math.min(...widths, thickness)).toBeGreaterThan(5);
  });

  it("rounds the fingers but leaves every fingertip exactly where it was measured", () => {
    for (const letter of DEMO_LETTERS) {
      for (const { points } of handsOf(letter)) {
        const { fingers } = handPaths(points);
        [4, 8, 12, 16, 20].forEach((tip, i) => {
          expect(fingers[i].endsWith(`${points[tip][0].toFixed(1)} ${points[tip][1].toFixed(1)}`)).toBe(true);
        });
      }
    }
  });
});

it("keeps only A to Z of what is typed, in capitals and up to the limit", () => {
  expect(toDemoLetters("Ma dh-av 7 क", 12).join("")).toBe("MADHAV");
  expect(toDemoLetters("abcdefghijklmnop", 12)).toHaveLength(12);
});

it("reads a letter with a mark as the plain letter, and says when something is left out", () => {
  expect(toDemoLetters("Zoé 12!", 12).join("")).toBe("ZOE");
  expect(toDemoLetters("Señor Müller", 12).join("")).toBe("SENORMULLER");
  expect(leavesSomethingOut("Zoé")).toBe(false);
  expect(leavesSomethingOut("Mary Ann")).toBe(false);
  expect(leavesSomethingOut("Zoé 12!")).toBe(true);
  expect(leavesSomethingOut("क")).toBe(true);
});
