/**
 * Unified ISL model, Stage A (RTSLR-V2 training/unified): ONE network for 26 fingerspelled letters, 52 INCLUDE word
 * signs and "no sign". It is read two ways from the same camera stream:
 *   - short view: the last ~0.45 s, with the signing-space and motion features cleared, for held letters;
 *   - long view: one whole sign, from when a wrist is raised (or a hand appears) until the hands rest again, for words.
 * Trained only on commercially usable data (RealSign CC0, Hannure Apache-2.0, NITJ CC BY 4.0, INCLUDE CC BY 4.0, ISLAN CC BY 4.0 in Stage A).
 * Needs `TrackingSettings.withPose` so camera frames carry `frame.raw`.
 */
import type { FrameFeatures, ModelInfo, RecognitionResult, SignModel } from "../../../../types/recognition";
import { assignHands, windowInput, type FsFrame, type FsHand, type Points } from "../fingerspelling/features";
import { Student, type StudentMeta } from "../fingerspelling/student";
import WORDS from "./words.json";

export const UNIFIED_MODEL_ID = "rtslr-isl-unified-stage-a";
export const UNIFIED_ASSETS = "/models/unified/";
/**
 * Commit settings for the Studio's stabiliser: a letter or word must be the model's answer for half a second.
 * minScore is the word floor: the model itself only reports letters scoring at least LETTER_COMMIT.
 */
export const UNIFIED_STABILIZER = { minScore: 0.15, holdSeconds: 0.5 } as const;

const WINDOW_MS = 450;
const KEEP_MS = 6000;
const MIN_FRAMES = 3;
const SCORE_EVERY_MS = 100;
const HAND_HOLD_MS = 150;
/** Wrist height on the shoulder (0) to hip (1) scale below which a hand counts as raised (training: 0.80). */
const RAISED_BELOW = 0.8;
/** A sign ends when no hand has been raised for this long (longer when the word delay is set above its default). */
const END_GAP_MS = 300;
const WORD_HOLD_MS = 500;
/** About how long the stabiliser's four votes take. */
const VOTE_MS = 100;
/** Seconds from lowering the hands to the word being written (the slider in the Studio's live readout). */
export const WORD_DELAY_RANGE = { min: 0.5, max: 2, step: 0.1, default: 0.9 } as const;
/**
 * Below the default only the hold gets shorter: the word is already decided, so nothing is lost. Above it the pause that
 * ends a sign gets longer, so a slow sign with a dip in the middle stays one sign.
 */
export function wordTiming(seconds: number): { gapMs: number; holdMs: number } {
  const ms = Math.round(Math.min(WORD_DELAY_RANGE.max, Math.max(WORD_DELAY_RANGE.min, seconds)) * 1000);
  const gapMs = Math.max(END_GAP_MS, ms - VOTE_MS - WORD_HOLD_MS);
  return { gapMs, holdMs: ms - VOTE_MS - gapMs };
}
let wordTimes = wordTiming(WORD_DELAY_RANGE.default);
/** Letters are not affected. */
export function setUnifiedWordDelay(seconds: number): void {
  wordTimes = wordTiming(seconds);
}
/**
 * Shorter or longer segments are not read as words. INCLUDE signs last about 0.5-3 s, but at twice that speed 30% of
 * them fell under the old 400 ms limit. Stage A VALIDATION (193 clips, sitting view, live logic), 400 ms and floor 0.2
 * -> 240 ms and floor 0.15, right / clips with a wrong word: normal speed 145/10 -> 159/12, 1.5x 135/7 -> 155/14,
 * 2x 104/6 -> 144/17; signs stopped halfway give a wrong word in 32 clips (was 13).
 */
const WORD_MIN_MS = 240;
const WORD_MAX_MS = 4000;
/** A word is reported for this long after its sign ends, so the stabiliser can commit it once. */
const WORD_SHOW_MS = 900;
/**
 * A word's score is spread over 79 classes (label smoothing), so a right word often scores 0.15-0.4. Chosen together
 * with WORD_MIN_MS (figures there).
 */
const WORD_FLOOR = 0.15;
/** If letters were held during a segment (fingerspelling), its end is not read as a word. */
const LETTER_RUN_SCORE = 0.5;
const LETTER_RUN_FRAMES = 3;
/** Letters are only reported as recognised from this score (the old stabiliser threshold for letters). */
const LETTER_COMMIT = 0.5;
/**
 * Range of the Studio's word score slider; the default is the model's own floor. Stage A VALIDATION, normal speed,
 * right / clips with a wrong word of 193: 0.05 -> 164/19, 0.15 -> 159/12, 0.25 -> 135/10, 0.5 -> 91/8.
 */
export const WORD_SCORE_RANGE = { min: 0.05, max: 0.5, step: 0.05, default: WORD_FLOOR } as const;
let wordScore: number | null = null;
/** Lowest score a word needs; null = the model's own floor. Letters are not affected. */
export function setUnifiedWordScore(score: number | null): void {
  wordScore = score === null ? null : Math.min(WORD_SCORE_RANGE.max, Math.max(WORD_SCORE_RANGE.min, score));
}
/** Three or more separate held letters in one raised-hands segment = fingerspelling: its end is not read as a word. */
const FINGERSPELL_RUNS = 3;
/** After one or two stray letters, a word needs this score to win (and those letters are taken back). */
const WORD_OVER_LETTERS = 0.3;
/**
 * Letters are held still; word signs move. Wrist speed (shoulder widths per second over the last 0.2 s) above this
 * hides letters. INCLUDE word signs: median 1.2, 75th percentile 2.4; a held hand stays well under 0.5.
 */
const LETTER_MAX_SPEED = 0.8;
const SPEED_SPAN_MS = 200;
/**
 * Sitting: hips out of view. Shoulder-to-hip drop measured on 400 INCLUDE clips = 1.51 shoulder widths
 * (5th-95th percentile 1.39-1.61), used to place the hip line when the hips are not seen.
 */
const TORSO_PER_SHOULDER_WIDTH = 1.51;
const VIS_MIN = 0.5;

const L_SHOULDER = 11, R_SHOULDER = 12, L_WRIST = 15, R_WRIST = 16, L_HIP = 23, R_HIP = 24;
const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

/**
 * English label and an (unreviewed) Hindi gloss for each word class, keyed by the model's class name.
 * Copied from RTSLR-V2 training/unified/word_vocab.json; the Hindi glosses are machine-written, not reviewed.
 */
export const UNIFIED_WORDS: Readonly<Record<string, { en: string; hi: string }>> = WORDS;

/** Class id the transcript sees: letters share the fingerspelling ids, words get their own (so the word "I" is not the letter I). */
export const unifiedClassId = (name: string): string => (LETTERS.includes(name) ? `fs-${name}` : `uw-${name.replace(/[^a-z]/g, "")}`);

const unifiedClasses = (words: Readonly<Record<string, { en: string; hi: string }>>) => [
  ...LETTERS.map((L) => ({ classId: `fs-${L}`, label: L, hands: "either" as const, motion: "static" as const })),
  ...Object.entries(words).map(([k, w]) => ({ classId: unifiedClassId(k), label: w.en, hands: "either" as const, motion: "dynamic" as const })),
];

export const UNIFIED_INFO: ModelInfo = {
  id: UNIFIED_MODEL_ID,
  version: "0.1.0",
  name: "ISL letters + words (unified, Stage A)",
  kind: "experimental_isl_bundled",
  signLanguage: "ISL",
  input: "sequence",
  scoreType: "classifier_score",
  validated: false,
  classes: unifiedClasses(UNIFIED_WORDS),
  description:
    `One model that reads fingerspelled letters (hold each about half a second) and ${Object.keys(WORDS).length} ISL word signs (sign the word, then lower your hands). Trained only on data that allows commercial use.`,
  limitations: [
    "Stage A, not validated. Letters were learned from photos only, so the movement of J is not learned yet. On two people it never saw, 32 of 50 letter photos were right.",
    "Vowels are weak when signed by touching the fingers of an open palm (4 of 10 right on those two people); it learned that form from only four people.",
    `Words: ${Object.keys(WORDS).length} signs from the INCLUDE dataset. Tested on recording sessions it never saw, but INCLUDE does not say who signed each video, so unseen-signer accuracy is not known. Some words have only a few training videos.`,
    "Lower your hands (out of view or to your lap) after each word: that is how the model knows the word has ended.",
    "Keep your head, shoulders and both hands in view.",
  ],
};


const toPoints = (lm: { x: number; y: number; z: number }[]): Points => lm.map((p) => [p.x, p.y, p.z]);

type Probs = { probs: number[]; hands: boolean };
type UnifiedMeta = StudentMeta & { classes?: string[]; short_view_clear?: number[] };

/**
 * Higher wrist on the shoulder (0) to hip (1) scale; NaN without usable shoulders. RTSLR-V2 word_windows.wrist_height.
 * When the hips are not seen (sitting at a desk), the hip line is placed 1.51 shoulder widths below the shoulders.
 * `aspect` = image width / height (landmarks are normalised per axis).
 */
export function wristHeightInfo(pose: FsFrame["pose"], aspect = 16 / 9): { height: number; hipsEstimated: boolean } {
  const none = { height: NaN, hipsEstimated: false };
  if (!pose) return none;
  const pt = (i: number) => pose.image[i];
  const vis = (i: number) => (pose.vis ? pose.vis[i] ?? 0 : 1);
  const ls = pt(L_SHOULDER), rs = pt(R_SHOULDER);
  if (!ls || !rs || vis(L_SHOULDER) < VIS_MIN || vis(R_SHOULDER) < VIS_MIN) return none;
  const sy = (ls[1] + rs[1]) / 2;
  const wy = [L_WRIST, R_WRIST].map((i) => pt(i)?.[1] ?? NaN).filter(Number.isFinite);
  if (!wy.length) return none;
  const lh = pt(L_HIP), rh = pt(R_HIP);
  let hy = NaN, hipsEstimated = false;
  if (lh && rh && vis(L_HIP) >= VIS_MIN && vis(R_HIP) >= VIS_MIN && Math.max(lh[1], rh[1]) <= 1.02) hy = (lh[1] + rh[1]) / 2;
  if (!Number.isFinite(hy) || hy - sy <= 1e-3) {
    const width = Math.abs(ls[0] - rs[0]) * aspect; // shoulder width in image-height units
    if (width <= 1e-3) return none;
    hy = sy + TORSO_PER_SHOULDER_WIDTH * width;
    hipsEstimated = true;
  }
  return { height: (Math.min(...wy) - sy) / (hy - sy), hipsEstimated };
}

/** Higher wrist on the shoulder (0) to hip (1) scale; NaN without usable shoulders. */
export function wristHeight(pose: FsFrame["pose"], aspect = 16 / 9): number {
  return wristHeightInfo(pose, aspect).height;
}

/** What the unified model is doing right now, for the Studio's live panel. Updated on every camera frame. */
export type UnifiedLive = {
  t: number;
  hands: number;
  body: "full" | "sitting" | "none";
  handHeight: number | null;
  raised: boolean;
  moving: boolean;
  speed: number | null;
  segment: { ms: number; letterRuns: number } | null;
  letters: { name: string; score: number }[];
  lastCheck: {
    t: number;
    outcome: "word" | "fingerspelling" | "too_short" | "too_long" | "no_word" | "no_hands";
    ms: number;
    words: { name: string; label: string; score: number }[];
    /** Score of "no sign" and of the best letter for the same sign. */
    none: number;
    letter: number;
    /** Score the best word needed (higher after stray letters). */
    needed: number;
  } | null;
  /** Start of the sign whose word is being shown: letters committed after it are stray and are taken back. */
  wordSegmentStart: number | null;
};

export const unifiedLive: { current: UnifiedLive | null } = { current: null };

export class UnifiedModel implements SignModel {
  readonly info: ModelInfo;
  private readonly assets: string;
  private student: Student | null = null;
  private classes: string[] = [];
  private clear: ReadonlySet<number> = new Set();
  private buffer: FsFrame[] = [];
  private last: { t: number; out: Probs | null } | null = null;
  private seen: { left: { hand: FsHand; t: number } | null; right: { hand: FsHand; t: number } | null } = { left: null, right: null };
  private segment: { start: number; lastActive: number; letterRun: number; letterRuns: number } | null = null;
  private word: { name: string; score: number; until: number; start: number; candidates: { name: string; score: number }[] } | null = null;
  private lastCheck: UnifiedLive["lastCheck"] = null;

  constructor(
    assets: string | null = null,
    private readonly fetcher: typeof fetch = (...a) => fetch(...a),
  ) {
    this.info = UNIFIED_INFO;
    this.assets = assets ?? UNIFIED_ASSETS;
  }

  async load(): Promise<void> {
    if (this.student) return;
    const [metaRes, binRes] = await Promise.all([
      this.fetcher(this.assets + "student.json"),
      this.fetcher(this.assets + "student.bin"),
    ]);
    if (!metaRes.ok || !binRes.ok) throw new Error("The unified model files could not be loaded.");
    const meta = (await metaRes.json()) as UnifiedMeta;
    this.student = new Student(meta, await binRes.arrayBuffer());
    this.classes = meta.classes ?? meta.letters;
    this.clear = new Set(meta.short_view_clear ?? []);
  }

  reset(): void {
    this.buffer = [];
    this.last = null;
    this.seen = { left: null, right: null };
    this.segment = null;
    this.word = null;
    this.lastCheck = null;
    unifiedLive.current = null;
  }

  dispose(): void {
    this.reset();
    this.student = null;
  }

  /** Short (letter) view over a ready-made window. For tests and offline use. */
  classifyShort(frames: FsFrame[]): Probs | null {
    if (!this.student || frames.length < MIN_FRAMES) return null;
    const { x, hands } = windowInput(frames, this.student.mean, this.student.std, this.clear);
    return { probs: hands ? this.student.predict(x) : [], hands };
  }

  /** Long (word) view over the frames of one whole sign. For tests and offline use. */
  classifyLong(frames: FsFrame[]): Probs | null {
    if (!this.student || frames.length < MIN_FRAMES) return null;
    const { x, hands } = windowInput(frames, this.student.mean, this.student.std);
    return { probs: hands ? this.student.predict(x) : [], hands };
  }

  get classNames(): readonly string[] {
    return this.classes;
  }

  private top(probs: number[], n = 3): { name: string; score: number }[] {
    return probs.map((score, i) => ({ name: this.classes[i], score })).sort((a, b) => b.score - a.score).slice(0, n);
  }

  private label(name: string): string {
    return UNIFIED_WORDS[name]?.en ?? name;
  }

  /**
   * Close the current sign and read it as a word, unless it was fingerspelling (3+ held letters) or the wrong length.
   * After one or two stray letters the word needs a higher score; the Studio then takes those letters back.
   */
  private endSegment(t: number): void {
    const seg = this.segment;
    this.segment = null;
    if (!seg) return;
    const dur = seg.lastActive - seg.start;
    const needed = this.WORD_FLOOR(seg.letterRuns > 0);
    const check = (outcome: NonNullable<UnifiedLive["lastCheck"]>["outcome"], words: { name: string; score: number }[] = [], none = 0, letter = 0) => {
      this.lastCheck = { t, outcome, ms: Math.round(dur), words: words.map((w) => ({ ...w, label: this.label(w.name) })), none, letter, needed };
    };
    if (seg.letterRuns >= FINGERSPELL_RUNS) return check("fingerspelling");
    if (dur < WORD_MIN_MS) return check("too_short");
    if (dur > WORD_MAX_MS) return check("too_long");
    const frames = this.buffer.filter((f) => f.t >= seg.start - 40 && f.t <= seg.lastActive + 40);
    const out = this.classifyLong(frames);
    if (!out || !out.hands) return check("no_hands");
    const all = this.top(out.probs, out.probs.length);
    const words = all.filter((c) => c.name !== "__none__" && !LETTERS.includes(c.name)).slice(0, 3);
    const best = all[0];
    const none = all.find((c) => c.name === "__none__")?.score ?? 0;
    const letter = all.find((c) => LETTERS.includes(c.name))?.score ?? 0;
    if (best.name === "__none__" || LETTERS.includes(best.name) || best.score < needed) return check("no_word", words, none, letter);
    check("word", words, none, letter);
    this.word = { name: best.name, score: best.score, until: t + WORD_SHOW_MS, start: seg.start, candidates: all.slice(0, 3) };
  }

  /** Lowest score a word needs now. A chosen score below the model's own floor lowers the after-letters one with it. */
  private WORD_FLOOR(afterLetters: boolean): number {
    const floor = wordScore ?? WORD_FLOOR;
    return afterLetters ? Math.max(floor, WORD_OVER_LETTERS * Math.min(1, floor / WORD_FLOOR)) : floor;
  }

  /** Fastest wrist over the last 0.2 s, in shoulder widths per second; null without a usable body. */
  private wristSpeed(t: number, aspect: number): number | null {
    const now = this.buffer[this.buffer.length - 1]?.pose;
    const old = this.buffer.find((f) => t - f.t <= SPEED_SPAN_MS && f.pose);
    if (!now || !old?.pose || old.t >= t) return null;
    const ls = now.image[L_SHOULDER], rs = now.image[R_SHOULDER];
    if (!ls || !rs) return null;
    const sw = Math.abs(ls[0] - rs[0]) * aspect;
    if (sw <= 1e-3) return null;
    let d = 0;
    for (const i of [L_WRIST, R_WRIST]) {
      const a = old.pose.image[i], b = now.image[i];
      if (a && b) d = Math.max(d, Math.hypot((b[0] - a[0]) * aspect, b[1] - a[1]));
    }
    return d / sw / ((t - old.t) / 1000);
  }

  predict(features: FrameFeatures): RecognitionResult {
    const { frame } = features;
    const handsUsed = features.handCount;
    const base: RecognitionResult = {
      modelId: this.info.id, modelVersion: this.info.version, signLanguage: "ISL",
      classId: null, label: null, timestamp: features.timestamp, handsUsed,
      status: handsUsed === 0 ? "no_hands" : "unsupported",
      score: null, scoreType: null, candidates: [],
    };
    if (!frame.raw) return { ...base, status: "unsupported", reason: "This model needs the live camera with body tracking." };

    const pose = frame.raw.pose ? { image: toPoints(frame.raw.pose.landmarks), vis: frame.raw.pose.visibility } : null;
    const slots = assignHands(
      frame.raw.hands.map((h) => ({ image: toPoints(h.landmarks), world: h.worldLandmarks ? toPoints(h.worldLandmarks) : null, label: h.handedness })),
      pose,
      true,
    );
    const t = features.timestamp;
    if (this.buffer.length && t <= this.buffer[this.buffer.length - 1].t) this.reset(); // clock restarted
    const hands: Record<"left" | "right", FsHand | null> = { left: slots.left ?? null, right: slots.right ?? null };
    const anySeen = !!(hands.left || hands.right);
    for (const side of ["left", "right"] as const) {
      const h = hands[side];
      if (h) this.seen[side] = { hand: h, t };
      else if (anySeen && this.seen[side] && t - this.seen[side]!.t <= HAND_HOLD_MS) hands[side] = this.seen[side]!.hand;
    }
    const fr: FsFrame = { t, left: hands.left, right: hands.right, pose };
    this.buffer.push(fr);
    while (this.buffer.length && t - this.buffer[0].t > KEEP_MS) this.buffer.shift();

    // --- word segmentation: a sign runs while a hand is visible and raised above rest
    const aspect = frame.imageWidth > 0 && frame.imageHeight > 0 ? frame.imageWidth / frame.imageHeight : 16 / 9;
    const hinfo = wristHeightInfo(pose, aspect);
    const wh = hinfo.height;
    const active = anySeen && (Number.isFinite(wh) ? wh < RAISED_BELOW : true);
    const speed = this.wristSpeed(t, aspect);
    const moving = speed !== null && speed > LETTER_MAX_SPEED;
    if (active) {
      if (!this.segment) this.segment = { start: t, lastActive: t, letterRun: 0, letterRuns: 0 };
      this.segment.lastActive = t;
    } else if (this.segment && t - this.segment.lastActive >= wordTimes.gapMs) {
      this.endSegment(t);
    }

    // --- letter view
    let recent = this.buffer.filter((f) => t - f.t <= WINDOW_MS);
    if (recent.length < MIN_FRAMES) recent = this.buffer.slice(-MIN_FRAMES);
    let out: Probs | null;
    if (this.last && t - this.last.t < SCORE_EVERY_MS && this.last.out) out = this.last.out;
    else {
      out = anySeen ? this.classifyShort(recent) : null;
      this.last = { t, out };
      const b = out?.hands ? this.top(out.probs, 1)[0] : null;
      if (this.segment) {
        const isLetter = !moving && !!b && LETTERS.includes(b.name) && b.score >= LETTER_RUN_SCORE;
        this.segment.letterRun = isLetter ? this.segment.letterRun + 1 : 0;
        if (this.segment.letterRun === LETTER_RUN_FRAMES) this.segment.letterRuns += 1;
      }
    }
    const shortTop = out?.hands ? this.top(out.probs).filter((c) => LETTERS.includes(c.name)) : [];
    unifiedLive.current = {
      t,
      hands: (hands.left ? 1 : 0) + (hands.right ? 1 : 0),
      body: !pose || !Number.isFinite(wh) ? "none" : hinfo.hipsEstimated ? "sitting" : "full",
      handHeight: Number.isFinite(wh) ? wh : null,
      raised: active,
      moving,
      speed,
      segment: this.segment ? { ms: Math.round(t - this.segment.start), letterRuns: this.segment.letterRuns } : null,
      letters: shortTop,
      lastCheck: this.lastCheck,
      wordSegmentStart: this.word && t <= this.word.until ? this.word.start : null,
    };

    // --- a word that just ended wins over letters while it is shown
    if (this.word && t <= this.word.until) {
      const w = this.word;
      return {
        ...base,
        status: "recognized",
        classId: unifiedClassId(w.name),
        label: this.label(w.name),
        commitHoldMs: wordTimes.holdMs,
        score: w.score,
        scoreType: "classifier_score",
        candidates: w.candidates.map((c) => ({ classId: unifiedClassId(c.name), label: this.label(c.name), score: c.score })),
      };
    }
    if (this.word) this.word = null;

    if (!anySeen) return { ...base, status: "no_hands" };
    if (!out) return { ...base, status: "uncertain", reason: "Collecting frames." };
    if (!out.hands) return { ...base, status: "no_hands" };
    const cands = this.top(out.probs);
    const best = cands[0];
    const candidates = cands
      .filter((c) => c.name !== "__none__")
      .map((c) => ({ classId: unifiedClassId(c.name), label: this.label(c.name), score: c.score }));
    if (moving && LETTERS.includes(best.name)) {
      return {
        ...base, candidates, score: best.score, scoreType: "classifier_score", status: "uncertain",
        reason: "Hand moving: hold a letter still, or finish the word and lower your hands.",
      };
    }
    if (!LETTERS.includes(best.name) || best.score < LETTER_COMMIT) {
      return {
        ...base, candidates, score: best.score, scoreType: "classifier_score", status: "uncertain",
        reason: best.name === "__none__"
          ? "No letter held. For a word, sign it and then lower your hands."
          : LETTERS.includes(best.name) ? `Letter not clear yet (${best.name}).` : "Finish the sign and lower your hands to read it as a word.",
      };
    }
    return {
      ...base, candidates, score: best.score, scoreType: "classifier_score", status: "recognized",
      classId: unifiedClassId(best.name), label: best.name,
    };
  }
}
