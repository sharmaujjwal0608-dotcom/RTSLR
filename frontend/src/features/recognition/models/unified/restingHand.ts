/**
 * Letter view: leaves out a hand that is only resting (a fist on the stomach, a hand in the lap) while the other hand
 * makes a one-handed letter. With that hand in the picture the network reads such letters wrongly.
 *
 * A hand counts as resting only when ALL of this holds in EVERY frame of the window that shows both hands:
 *   - apart: the closest points of the two hands are at least MIN_GAP palms from each other;
 *   - lower: its middle is at least MIN_DROP palms below the middle of the other hand;
 *   - low on the body (when the shoulders are seen): its wrist is at least MIN_BELOW shoulder widths under them;
 * and over the window as a whole:
 *   - still: the middle of EACH hand stays within MAX_DRIFT palms. The signing hand too: a letter is held, and in a
 *     one-handed word sign this keeps the letter view as it was, so words do not pick up stray letters;
 *   - the other hand is seen in the newest frame, and both hands in at least MIN_BOTH frames.
 * Otherwise the window is returned as it is. Only for letters: the word view always gets both hands.
 */
import type { FsFrame, Points } from "../fingerspelling/features";

/**
 * Measured on two-handed letters in photos (103 ISLAN, 11,000 RealSign, 400 NITJ): hands that belong together are up to
 * 0.94 palms apart with a large drop (U), and at 1.0 or more the drop stays under 1.8, except in 2 of 131 photos of T.
 * One-handed letters over a fist on the stomach, in one signer's video: 1.04 or more apart, drop 2.04 or more.
 */
export const MIN_GAP = 1.0;
export const MIN_DROP = 1.8;
/** In that video the lower wrist of T is at most 0.67 shoulder widths under the shoulders, the resting one at least 0.84. */
export const MIN_BELOW = 0.75;
/** Per window, the hand of a held letter drifts about 0.05 palms (median, same video), in INCLUDE word signs 0.93. */
export const MAX_DRIFT = 0.35;
export const MIN_BOTH = 3;
/** A palm is never taken as smaller than this many shoulder widths (a fist seen from the front looks short). */
const PALM_PER_SHOULDER_WIDTH = 0.2;
const VIS_MIN = 0.5;
const WRIST = 0, INDEX_MCP = 5, MIDDLE_MCP = 9, PINKY_MCP = 17, L_SHOULDER = 11, R_SHOULDER = 12;

export type Side = "left" | "right";

/** The resting hand of a letter window, or null when there is none or it is not clear. `aspect` = image width / height. */
export function restingHand(frames: FsFrame[], aspect = 16 / 9): Side | null {
  const newest = frames[frames.length - 1];
  if (!newest) return null;
  let resting: Side | null = null, both = 0, palmMax = 0;
  const range = { left: [Infinity, -Infinity, Infinity, -Infinity], right: [Infinity, -Infinity, Infinity, -Infinity] };
  const dist = (a: Points[number], b: Points[number]) => Math.hypot((a[0] - b[0]) * aspect, a[1] - b[1]); // image heights
  const palm = (h: Points) => Math.max(dist(h[WRIST], h[MIDDLE_MCP]), dist(h[INDEX_MCP], h[PINKY_MCP]));
  const middle = (h: Points, axis: 0 | 1) => h.reduce((sum, p) => sum + p[axis], 0) / h.length;

  for (const f of frames) {
    if (!f.left || !f.right) continue;
    both++;
    const yl = middle(f.left.image, 1), yr = middle(f.right.image, 1);
    const side: Side = yl > yr ? "left" : "right";
    if (resting && side !== resting) return null;
    resting = side;
    const low = f[side]!.image, high = f[side === "left" ? "right" : "left"]!.image;

    let size = Math.max(palm(low), palm(high));
    const ls = f.pose?.image[L_SHOULDER], rs = f.pose?.image[R_SHOULDER];
    if (ls && rs && f.pose!.vis[L_SHOULDER] >= VIS_MIN && f.pose!.vis[R_SHOULDER] >= VIS_MIN) {
      const width = Math.abs(ls[0] - rs[0]) * aspect;
      if (!(low[WRIST][1] - (ls[1] + rs[1]) / 2 >= MIN_BELOW * width)) return null;
      size = Math.max(size, PALM_PER_SHOULDER_WIDTH * width);
    }
    if (!(Math.abs(yl - yr) >= MIN_DROP * size)) return null; // also when a point is missing (NaN)
    for (const a of low) for (const b of high) if (!(dist(a, b) >= MIN_GAP * size)) return null;

    for (const [s, y] of [["left", yl], ["right", yr]] as const) {
      const x = middle(f[s]!.image, 0) * aspect, r = range[s];
      r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); r[2] = Math.min(r[2], y); r[3] = Math.max(r[3], y);
    }
    palmMax = Math.max(palmMax, size);
  }
  if (!resting || both < MIN_BOTH || !newest[resting === "left" ? "right" : "left"]) return null;
  const still = ([x0, x1, y0, y1]: number[]) => Math.hypot(x1 - x0, y1 - y0) <= MAX_DRIFT * palmMax;
  return still(range.left) && still(range.right) ? resting : null;
}

/** The same window without a hand that is clearly resting; the frames themselves are not changed. */
export function withoutRestingHand(frames: FsFrame[], aspect = 16 / 9): FsFrame[] {
  const side = restingHand(frames, aspect);
  return side ? frames.map((f) => (f[side] ? { ...f, [side]: null } : f)) : frames;
}

/** How long, and within how many shoulder widths, a hand must stay in place to count as parked. */
export const PARKED_MS = 900;
export const PARKED_DRIFT = 0.12;

/**
 * Word view: whether this hand has not moved for PARKED_MS. On its own that is also true of a held letter; the caller
 * decides whether the other hand did the signing.
 */
export function isParked(frames: FsFrame[], side: Side, aspect = 16 / 9): boolean {
  const newest = frames[frames.length - 1];
  if (!newest?.[side]) return false;
  let from = newest.t, n = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const widths: number[] = [];
  for (let i = frames.length - 1; i >= 0 && newest.t - from < PARKED_MS; i--) {
    const f = frames[i], hand = f[side];
    if (!hand || !f.pose) continue;
    const [x, y] = hand.image[WRIST], ls = f.pose.image[L_SHOULDER], rs = f.pose.image[R_SHOULDER];
    x0 = Math.min(x0, x * aspect); x1 = Math.max(x1, x * aspect); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    widths.push(Math.abs(ls[0] - rs[0]) * aspect);
    from = f.t;
    n++;
  }
  if (n < 5 || newest.t - from < PARKED_MS) return false;
  return Math.hypot(x1 - x0, y1 - y0) <= PARKED_DRIFT * widths.sort((a, b) => a - b)[n >> 1];
}
