import { ISL_LETTER_POSES, type DemoLetter, type HandPoints } from "@/content/demo/islLetterPoses";

/** One hand as it is drawn. `shown` runs from 0 to 1 so a hand can fade in and out between letters. */
export interface DrawnHand {
  points: HandPoints;
  shown: number;
}
/** Always two entries, so moving from a one-handed to a two-handed letter never changes the element count. */
export type DrawnHands = readonly [DrawnHand, DrawnHand];

export const DEMO_LETTERS = Object.keys(ISL_LETTER_POSES) as DemoLetter[];

const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
const PALM = [0, 1, 5, 9, 13, 17] as const;

export function isDemoLetter(value: string): value is DemoLetter {
  return Object.hasOwn(ISL_LETTER_POSES, value);
}

/** A letter with a mark on it becomes the plain letter: é is E, ñ is N. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{Mn}/gu, "").toUpperCase();

/** Keeps only the letters A to Z, in capitals. */
export function toDemoLetters(text: string, max: number): DemoLetter[] {
  return Array.from(plain(text)).filter(isDemoLetter).slice(0, max);
}

/** True when something typed has no drawing and is left out: a digit, a sign, a letter of another script. Spaces do not count. */
export function leavesSomethingOut(text: string): boolean {
  return Array.from(plain(text)).some((character) => !isDemoLetter(character) && !/\s/.test(character));
}

/** The hands of a letter. A one-handed letter keeps its hand on the side where it was photographed. */
export function handsOf(letter: DemoLetter): DrawnHands {
  const [first, second] = ISL_LETTER_POSES[letter].hands as readonly [HandPoints, HandPoints?];
  if (second) return [{ points: first, shown: 1 }, { points: second, shown: 1 }];
  const single: DrawnHand = { points: shrink(first), shown: 1 };
  const absent: DrawnHand = { points: single.points, shown: 0 };
  return first[0][0] < 500 ? [single, absent] : [absent, single];
}

/** A single hand fills the square on its own and would look twice as large as a pair. */
function shrink(points: HandPoints): HandPoints {
  return points.map(([x, y]) => [500 + (x - 500) * 0.72, 500 + (y - 500) * 0.72] as const);
}

export function mixHands(from: DrawnHands, to: DrawnHands, amount: number): DrawnHands {
  const mix = (a: DrawnHand, b: DrawnHand): DrawnHand => {
    const shown = a.shown + (b.shown - a.shown) * amount;
    // A hand that was not there appears where it belongs; one that leaves stays put while it fades.
    if (a.shown === 0) return { points: b.points, shown };
    if (b.shown === 0) return { points: a.points, shown };
    return {
      points: a.points.map(([x, y], i) => [x + (b.points[i][0] - x) * amount, y + (b.points[i][1] - y) * amount] as const),
      shown,
    };
  };
  return [mix(from[0], to[0]), mix(from[1], to[1])];
}

type Point = readonly [number, number];
const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const between = (a: Point, b: Point, amount: number): Point => [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount];

/** A line through the points with its corners rounded off. It starts and ends exactly on the first and last point. */
function softLine(points: readonly Point[]): string {
  const last = points.length - 1;
  let d = `M${at(points[0])}`;
  for (let i = 1; i < last; i++) d += `Q${at(points[i])} ${at(i === last - 1 ? points[last] : between(points[i], points[i + 1], 0.5))}`;
  return d;
}

/** The same for a closed shape. `round` is how much of each side the corner takes, up to 0.5. */
function softShape(points: readonly Point[], round: number): string {
  const corners = points.map((point, i) => {
    const before = points[(i + points.length - 1) % points.length];
    const after = points[(i + 1) % points.length];
    return `${at(between(point, before, round))}Q${at(point)} ${at(between(point, after, round))}`;
  });
  return `M${corners.join("L")}Z`;
}

/** How thick each finger is, thumb to little finger, against the middle one. */
const FINGER_WIDTH = [1.08, 1, 1.02, 0.97, 0.86] as const;

export interface HandPaths {
  palm: string;
  /** One line per finger, from the knuckle to the tip. */
  fingers: string[];
  /** Where a finger stands free of the palm: the part that gets an edge. */
  creases: string[];
  /** Thickness of each finger at this hand's size. */
  widths: number[];
  /** Thickness of the palm's rounded border. */
  thickness: number;
}

/** The drawn hand: a rounded palm and soft fingers, all worked out from the 21 measured points. */
export function handPaths(points: HandPoints): HandPaths {
  const palmLength = Math.hypot(points[9][0] - points[0][0], points[9][1] - points[0][1]);
  const palmWidth = Math.hypot(points[17][0] - points[5][0], points[17][1] - points[5][1]);
  const size = Math.max(palmLength, palmWidth);
  const thickness = size * 0.27;
  return {
    palm: softShape(PALM.map((i) => points[i]), 0.3),
    fingers: FINGERS.map((finger) => softLine(finger.map((i) => points[i]))),
    creases: FINGERS.map(([base, ...rest], i) => softLine([between(points[base], points[rest[0]], i === 0 ? 0.6 : 0.45), ...rest.map((j) => points[j])])),
    widths: FINGER_WIDTH.map((width) => width * thickness),
    thickness,
  };
}

/** The measured points joined by straight lines, as RTSLR sees a hand. */
export function pointLines(points: HandPoints): string {
  return [`M${PALM.map((i) => at(points[i])).join("L")}Z`, ...FINGERS.map((finger) => `M${finger.map((i) => at(points[i])).join("L")}`)].join("");
}
