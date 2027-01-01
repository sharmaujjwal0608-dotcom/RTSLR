/**
 * Input features for the ISL fingerspelling sequence model (RTSLR-V2 exp-0011).
 *
 * A line-by-line port of RTSLR-V2 feature_engineering/{geometry,hand,body,motion,features}.py for the six
 * streams the model uses: right_hand, left_hand, two_hand, hand_contacts, fingertips_space, motion, plus six
 * presence flags (509 values per frame). NaN means "missing", exactly as in numpy. Checked against the
 * Python implementation in fingerspelling.test.ts.
 */

export type Vec3 = [number, number, number];
export type Points = Vec3[];

/** One hand in the signer's left or right slot. World points are metric, hand-centred (may be null). */
export type FsHand = { image: Points; world: Points | null };
/** One camera frame of raw (unsmoothed) landmarks, assigned to the SIGNER's hands. */
export type FsFrame = { t: number; left: FsHand | null; right: FsHand | null; pose: { image: Points; vis: number[] } | null };

const EPS = 1e-8;
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const TIPS = [4, 8, 12, 16, 20];
const WRIST = 0, INDEX_MCP = 5, MIDDLE_MCP = 9, PINKY_MCP = 17, THUMB_TIP = 4;
const L_SHOULDER = 11, R_SHOULDER = 12, L_WRIST = 15, R_WRIST = 16;
export const SEQ_FRAMES = 16;
export const FEATURE_DIM = 509;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const nrm = (v: Vec3) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
const nrm2 = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dist = (a: Vec3, b: Vec3) => nrm(sub(a, b));
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const fin = (x: number) => Number.isFinite(x);
const nan3 = (): Vec3 => [NaN, NaN, NaN];
const nanPoints = (n: number): Points => Array.from({ length: n }, nan3);

function unit(v: Vec3): Vec3 {
  const n = nrm(v);
  if (!(n >= EPS)) return nan3();
  return [v[0] / n, v[1] / n, v[2] / n];
}
function nanDiv(a: number, b: number): number {
  if (Math.abs(b) < EPS) return NaN;
  return a / b;
}
const clip = (x: number, lo: number, hi: number) => (Number.isNaN(x) ? NaN : Math.min(hi, Math.max(lo, x)));
const angleBetween = (a: Vec3, b: Vec3) => (Math.acos(clip(dot(unit(a), unit(b)), -1, 1)) * 180) / Math.PI;
const jointAngle = (p: Vec3, j: Vec3, n: Vec3) => angleBetween(sub(p, j), sub(n, j));
const palmSize = (h: Points) => dist(h[WRIST], h[MIDDLE_MCP]);
const allFinite = (h: Points | null): h is Points => !!h && h.every((p) => p.every(fin));

function palmFrame(h: Points, side: "left" | "right") {
  let normal = unit(cross(sub(h[INDEX_MCP], h[WRIST]), sub(h[PINKY_MCP], h[WRIST])));
  if (side === "left") normal = [-normal[0], -normal[1], -normal[2]];
  return { normal, forward: unit(sub(h[MIDDLE_MCP], h[WRIST])), across: unit(sub(h[PINKY_MCP], h[INDEX_MCP])) };
}

function jointAngles(h: Points): number[] {
  const out: number[] = [];
  for (const f of FINGERS) {
    const c = [WRIST, ...f];
    for (let k = 1; k < 4; k++) out.push(jointAngle(h[c[k - 1]], h[c[k]], h[c[k + 1]]));
  }
  return out;
}

/** The 39 hand-shape values (angles, extension, fingertip distances, spread, thumb contacts, openness). */
export function handShape(s: Points): number[] {
  const out = jointAngles(s);
  const ext = FINGERS.map((c) => nanDiv(dist(s[c[0]], s[c[3]]), dist(s[c[0]], s[c[1]]) + dist(s[c[1]], s[c[2]]) + dist(s[c[2]], s[c[3]])));
  out.push(...ext);
  const size = palmSize(s);
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) out.push(nanDiv(dist(s[TIPS[i]], s[TIPS[j]]), size));
  const dirs = FINGERS.map((c) => sub(s[c[3]], s[c[0]]));
  for (let k = 0; k < 4; k++) out.push(angleBetween(dirs[k], dirs[k + 1]));
  for (let k = 1; k < 5; k++) out.push(clip(1 - nanDiv(dist(s[THUMB_TIP], s[TIPS[k]]), size) / 0.35, 0, 1));
  const finite = ext.filter(fin);
  out.push(finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : NaN);
  return out;
}

function handFeatures(image: Points, world: Points, side: "left" | "right"): number[] {
  const out = handShape(allFinite(world) ? world : image);
  const fr = palmFrame(image, side);
  out.push(...fr.normal, ...fr.forward, ...fr.across);
  out.push((Math.atan2(fr.across[1], fr.across[0]) * 180) / Math.PI);
  const ps = palmSize(image);
  for (let i = 0; i < 21; i++) for (let a = 0; a < 3; a++) out.push(nanDiv(image[i][a] - image[0][a], ps));
  return out; // 112
}

const nmin = (a: number, b: number) => (Number.isNaN(a) || Number.isNaN(b) ? NaN : Math.min(a, b));
const nmax = (a: number, b: number) => (Number.isNaN(a) || Number.isNaN(b) ? NaN : Math.max(a, b));
const listExtreme = (arr: number[], f: (...v: number[]) => number) => (arr.some(Number.isNaN) ? NaN : f(...arr));

function twoHand(L: Points, R: Points, scale: number): number[] {
  const wrist = nanDiv(dist(L[WRIST], R[WRIST]), scale);
  let mn = Infinity;
  outer: for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) {
    const d = nrm2(L[i], R[j]);
    if (Number.isNaN(d)) { mn = NaN; break outer; }
    if (d < mn) mn = d;
  }
  const bbox = (h: Points) => {
    const xs = h.map((p) => p[0]), ys = h.map((p) => p[1]);
    return [listExtreme(xs, Math.min), listExtreme(ys, Math.min), listExtreme(xs, Math.max), listExtreme(ys, Math.max)];
  };
  const bl = bbox(L), br = bbox(R);
  const iw = clip(nmin(bl[2], br[2]) - nmax(bl[0], br[0]), 0, Infinity);
  const ih = clip(nmin(bl[3], br[3]) - nmax(bl[1], br[1]), 0, Infinity);
  const inter = iw * ih, area = (b: number[]) => (b[2] - b[0]) * (b[3] - b[1]);
  return [
    wrist,
    nanDiv(mn, scale),
    nanDiv(inter, area(bl) + area(br) - inter),
    L[WRIST][2] - R[WRIST][2],
    dot(palmFrame(L, "left").normal, palmFrame(R, "right").normal),
    nanDiv(dist(L[8], R[8]), scale),
    nanDiv(R[WRIST][0] - L[WRIST][0], scale),
    nanDiv(R[WRIST][1] - L[WRIST][1], scale),
  ];
}

const nanmean2 = (a: number, b: number) => (fin(a) && fin(b) ? (a + b) / 2 : fin(a) ? a : fin(b) ? b : NaN);

function crossContacts(L: Points, R: Points): number[] {
  const size = nanmean2(palmSize(L), palmSize(R));
  const out: number[] = [];
  for (const [src, dst] of [[R, L], [L, R]] as const)
    for (const tip of TIPS) for (let j = 0; j < 21; j++) out.push(nanDiv(nrm2(src[tip], dst[j]), size));
  return out; // 210
}

function toSpace(p: Vec3, origin: Vec3, width: number): Vec3 {
  return [nanDiv(p[0] - origin[0], width), -nanDiv(p[1] - origin[1], width), nanDiv(p[2] - origin[2], width)];
}

/**
 * numpy.gradient(series, t, axis=0) with edge_order=1. Like numpy, evenly spaced timestamps use the plain
 * central difference (so a missing middle frame does not turn its own derivative into NaN); otherwise the
 * uneven-spacing formula.
 */
function gradient(series: number[][], t: number[]): number[][] {
  const T = series.length, D = series[0].length;
  if (T < 2) return series.map(() => new Array<number>(D).fill(NaN));
  const dt = t[1] - t[0];
  let uniform = true;
  for (let i = 2; i < T; i++) if (t[i] - t[i - 1] !== dt) { uniform = false; break; }
  if (uniform) {
    return series.map((_, i) => {
      const row = new Array<number>(D);
      if (i === 0) for (let d = 0; d < D; d++) row[d] = (series[1][d] - series[0][d]) / dt;
      else if (i === T - 1) for (let d = 0; d < D; d++) row[d] = (series[T - 1][d] - series[T - 2][d]) / dt;
      else for (let d = 0; d < D; d++) row[d] = (series[i + 1][d] - series[i - 1][d]) / (2 * dt);
      return row;
    });
  }
  return series.map((_, i) => {
    const row = new Array<number>(D);
    if (i === 0) for (let d = 0; d < D; d++) row[d] = (series[1][d] - series[0][d]) / (t[1] - t[0]);
    else if (i === T - 1) for (let d = 0; d < D; d++) row[d] = (series[T - 1][d] - series[T - 2][d]) / (t[T - 1] - t[T - 2]);
    else {
      const h1 = t[i] - t[i - 1], h2 = t[i + 1] - t[i];
      const a = -h2 / (h1 * (h1 + h2)), b = (h2 - h1) / (h1 * h2), c = h1 / (h2 * (h1 + h2));
      for (let d = 0; d < D; d++) row[d] = a * series[i - 1][d] + b * series[i][d] + c * series[i + 1][d];
    }
    return row;
  });
}

function holds(speed: number[], tms: number[], threshold = 0.25, minMs = 120): number[] {
  const still = speed.map((s) => (Number.isNaN(s) ? false : s < threshold));
  const out = new Array<number>(speed.length).fill(0);
  let i = 0;
  while (i < still.length) {
    if (still[i]) {
      let j = i;
      while (j + 1 < still.length && still[j + 1]) j++;
      if (tms[j] - tms[i] >= minMs) for (let k = i; k <= j; k++) out[k] = 1;
      i = j + 1;
    } else i++;
  }
  return out;
}

function scaled(x: number[]): number[] {
  const v = x.map((a) => (Number.isNaN(a) ? 0 : a === Infinity ? Number.MAX_VALUE : a === -Infinity ? -Number.MAX_VALUE : a));
  let top = 1.0;
  if (v.some((a) => a > 0)) {
    const s = [...v].sort((a, b) => a - b), pos = 0.95 * (s.length - 1), lo = Math.floor(pos), hi = Math.ceil(pos);
    top = s[lo] + (s[hi] - s[lo]) * (pos - lo);
  }
  if (top === 0) top = 1.0;
  return v.map((a) => clip(a / top, 0, 1));
}

const toNum = (p: Points): Points => p.map((q) => q.map((v) => (v == null ? NaN : v)) as Vec3);

/** Per-frame 509-value rows for a window of frames (oldest first). */
export function frameFeatures(frames: FsFrame[]): { rows: Float32Array[]; hands: boolean } {
  const T = frames.length;
  const tms = frames.map((f) => f.t), ts = tms.map((x) => x / 1000);
  const H = { left: frames.map((f) => (f.left ? toNum(f.left.image) : nanPoints(21))), right: frames.map((f) => (f.right ? toNum(f.right.image) : nanPoints(21))) };
  const W = { left: frames.map((f) => (f.left?.world ? toNum(f.left.world) : nanPoints(21))), right: frames.map((f) => (f.right?.world ? toNum(f.right.world) : nanPoints(21))) };
  const mL = frames.map((f) => !!f.left), mR = frames.map((f) => !!f.right), mP = frames.map((f) => !!f.pose);
  const pose = frames.map((f) => (f.pose ? toNum(f.pose.image) : nanPoints(33)));
  const origin = pose.map((p): Vec3 => [(p[L_SHOULDER][0] + p[R_SHOULDER][0]) / 2, (p[L_SHOULDER][1] + p[R_SHOULDER][1]) / 2, (p[L_SHOULDER][2] + p[R_SHOULDER][2]) / 2]);
  const width = pose.map((p) => nrm2(p[L_SHOULDER], p[R_SHOULDER]));
  const anyHand = mL.some((x, i) => x || mR[i]);
  const scale = width.map((w, i) => (fin(w) ? w : anyHand ? nanmean2(palmSize(H.left[i]), palmSize(H.right[i])) * 3 : NaN));

  const rows: number[][] = Array.from({ length: T }, () => []);
  for (const side of ["right", "left"] as const) for (let i = 0; i < T; i++) rows[i].push(...handFeatures(H[side][i], W[side][i], side));
  for (let i = 0; i < T; i++) rows[i].push(...twoHand(H.left[i], H.right[i], scale[i]));
  for (let i = 0; i < T; i++) rows[i].push(...crossContacts(H.left[i], H.right[i]));
  for (let i = 0; i < T; i++) for (const side of ["left", "right"] as const) for (const tip of TIPS) rows[i].push(...toSpace(H[side][i][tip], origin[i], width[i]));

  const mcols: number[][] = Array.from({ length: T }, () => []);
  const speeds: number[][] = [], shapeRates: number[][] = [];
  const vel: Record<"left" | "right", number[][]> = { left: [], right: [] };
  for (const side of ["left", "right"] as const) {
    const pw = side === "left" ? L_WRIST : R_WRIST;
    const pos = H[side].map((h, i) => toSpace(h[0].map((v, a) => (fin(v) ? v : pose[i][pw][a])) as Vec3, origin[i], width[i]));
    const v = gradient(pos, ts) as Vec3[], acc = gradient(v, ts) as Vec3[];
    const speed = v.map(nrm);
    vel[side] = v;
    const normal = H[side].map((h) => palmFrame(h, side).normal);
    const ang = new Array<number>(T).fill(NaN);
    if (T > 1) {
      for (let i = 1; i < T; i++) ang[i] = nanDiv(angleBetween(normal[i], normal[i - 1]), ts[i] - ts[i - 1]);
      ang[0] = ang[1];
    }
    const angles = H[side].map((h, i) => jointAngles(allFinite(W[side][i]) ? W[side][i] : h));
    const shapeRate = gradient(angles, ts).map((r) => Math.sqrt(r.reduce((a, b) => a + b * b, 0)));
    const hold = holds(speed, tms);
    speeds.push(speed); shapeRates.push(shapeRate);
    for (let i = 0; i < T; i++) {
      const curvature = nanDiv(nrm(cross(v[i], acc[i])), speed[i] ** 3);
      mcols[i].push(...v[i], ...acc[i], speed[i], ...unit(v[i]), curvature, ang[i], shapeRate[i], hold[i]);
    }
  }
  for (let i = 0; i < T; i++) {
    const vl = vel.left[i] as Vec3, vr = vel.right[i] as Vec3;
    const uL = unit(vl);
    mcols[i].push(dot(uL, unit([-vr[0], vr[1], vr[2]])), dot(uL, unit(vr)));
  }
  const sp = speeds.map(scaled), ch = shapeRates.map(scaled);
  for (let i = 0; i < T; i++) {
    const present = mL[i] || mR[i] || mP[i];
    mcols[i].push(present ? (1 - Math.max(sp[0][i], sp[1][i])) * (1 - 0.5 * Math.max(ch[0][i], ch[1][i])) : 1.0);
  }
  for (let i = 0; i < T; i++) {
    rows[i].push(...mcols[i]);
    const both = mL[i] && mR[i];
    rows[i].push(+mR[i], +mL[i], +both, +both, +(mL[i] || mR[i]), +(mL[i] || mR[i] || mP[i]));
  }
  return { rows: rows.map((r) => Float32Array.from(r)), hands: anyHand };
}

const roundHalfEven = (x: number) => {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
};

/** A window of frames -> normalised 16 x 509 model input (row-major). */
/**
 * `clear`: raw feature columns set to 0 before normalisation (the unified model's short, letter view clears the
 * signing-space and motion streams; RTSLR-V2 training/unified/letter_windows.short_view).
 * `mapRow`: changes one row of raw features before normalisation (the trial model's word view, unified/wordView.ts).
 */
export function windowInput(frames: FsFrame[], mean: Float32Array, std: Float32Array, clear?: ReadonlySet<number>, mapRow?: (row: Float32Array) => Float32Array): { x: Float32Array; hands: boolean } {
  const { rows, hands } = frameFeatures(frames);
  const D = mean.length, x = new Float32Array(SEQ_FRAMES * D);
  for (let k = 0; k < SEQ_FRAMES; k++) {
    const row = rows[roundHalfEven((k * (rows.length - 1)) / (SEQ_FRAMES - 1))];
    const r = mapRow ? mapRow(row) : row;
    for (let d = 0; d < D; d++) {
      let v = ((clear?.has(d) ? 0 : r[d]) - mean[d]) / std[d];
      if (!Number.isFinite(v)) v = 0;
      x[k * D + d] = Math.min(8, Math.max(-8, v));
    }
  }
  return { x, hands };
}

type Detected = { image: Points; world: Points | null; label: string };

/**
 * RTSLR-V2 landmarks/extractor.assign_hands for an unmirrored camera frame: which detection is the signer's left / right hand.
 * `labelIsSigner`: without a usable pose, take MediaPipe's handedness label as the signer's side. Measured on RealSign,
 * NITJ and INCLUDE (2026-12-11 review) this is correct for the Tasks HandLandmarker; the default (false) keeps the old
 * swap that the exp-0012 fingerspelling model was trained with.
 */
export function assignHands(hands: Detected[], pose: FsFrame["pose"], labelIsSigner = false): { left?: Detected; right?: Detected } {
  hands = hands.slice(0, 2);
  if (!hands.length) return {};
  const wr: { left?: Vec3; right?: Vec3 } = {};
  if (pose) for (const [side, idx] of [["left", L_WRIST], ["right", R_WRIST]] as const) {
    const p = pose.image[idx];
    if (fin(p[0]) && fin(p[1]) && pose.vis[idx] >= 0.5) wr[side] = p;
  }
  if (wr.left && wr.right) {
    if (hands.length === 1) {
      const p = hands[0].image[0];
      return nrm2(p, wr.left) <= nrm2(p, wr.right) ? { left: hands[0] } : { right: hands[0] };
    }
    const a = hands[0].image[0], b = hands[1].image[0];
    const straight = nrm2(a, wr.left) + nrm2(b, wr.right), crossed = nrm2(a, wr.right) + nrm2(b, wr.left);
    return straight <= crossed ? { left: hands[0], right: hands[1] } : { left: hands[1], right: hands[0] };
  }
  // MediaPipe labels assume a mirrored image; the camera frame is unmirrored, so swap.
  const sideOf = (label: string): "left" | "right" =>
    (label.toLowerCase() === "left") !== labelIsSigner ? "right" : "left";
  const sides = hands.map((h) => sideOf(h.label));
  if (hands.length === 1) return { [sides[0]]: hands[0] };
  if (sides[0] !== sides[1]) return { [sides[0]]: hands[0], [sides[1]]: hands[1] };
  const byX = [...hands].sort((p, q) => p.image[0][0] - q.image[0][0]);
  return { right: byX[0], left: byX[1] };
}
