/**
 * The 0.6M-parameter 1D-CNN student from RTSLR-V2 exp-0011, in plain TypeScript.
 * BatchNorm is folded into the convolutions. Weights: /models/fingerspelling/student.{json,bin}.
 */

export type StudentMeta = {
  floats: number;
  tensors: Record<string, { offset: number; shape: number[] }>;
  letters: string[];
  frames: number;
  features: number;
};

function erf(x: number): number {
  const s = Math.sign(x), a = Math.abs(x);
  if (a < 2.5) {
    let sum = a, term = a, n = 0;
    const a2 = a * a;
    while (Math.abs(term) > 1e-17 * Math.abs(sum) && n < 200) {
      n++;
      term *= -a2 / n;
      sum += term / (2 * n + 1);
    }
    return (s * 2 * sum) / Math.sqrt(Math.PI);
  }
  let f = 0;
  for (let k = 60; k >= 1; k--) f = k / 2 / (a + f);
  return s * (1 - Math.exp(-a * a) / Math.sqrt(Math.PI) / (a + f));
}
const gelu = (z: number) => 0.5 * z * (1 + erf(z / Math.SQRT2));

type Tensor = { data: Float32Array; shape: number[] };

/** Conv weights (O x C x 3) re-laid out as (O x 3 x C) so the inner loop reads memory in order. */
function okc(w: Tensor): Tensor {
  const [O, C, K] = w.shape, out = new Float32Array(O * K * C);
  for (let o = 0; o < O; o++) for (let c = 0; c < C; c++) for (let k = 0; k < K; k++) out[(o * K + k) * C + c] = w.data[(o * C + c) * K + k];
  return { data: out, shape: w.shape };
}

export class Student {
  readonly letters: string[];
  readonly frames: number;
  readonly mean: Float32Array;
  readonly std: Float32Array;
  private readonly w1: Tensor; private readonly b1: Float32Array;
  private readonly w2: Tensor; private readonly b2: Float32Array;
  private readonly wh: Tensor; private readonly bh: Float32Array;

  constructor(meta: StudentMeta, buffer: ArrayBuffer) {
    const f = new Float32Array(buffer);
    if (f.length !== meta.floats) throw new Error(`student.bin has ${f.length} values, expected ${meta.floats}`);
    const t = (k: string): Tensor => {
      const m = meta.tensors[k];
      if (!m) throw new Error(`student.json is missing tensor ${k}`);
      const n = m.shape.reduce((a, b) => a * b, 1);
      return { data: f.subarray(m.offset, m.offset + n), shape: m.shape };
    };
    this.letters = meta.letters;
    this.frames = meta.frames;
    this.mean = t("mean").data; this.std = t("std").data;
    this.w1 = okc(t("w1")); this.b1 = t("b1").data; this.w2 = okc(t("w2")); this.b2 = t("b2").data;
    this.wh = t("wh"); this.bh = t("bh").data;
  }

  /** x: (T x C) row-major -> (O x T): conv1d(k=3, padding 1) + bias + GELU. */
  private conv(x: ArrayLike<number>, C: number, w: Tensor, b: Float32Array): Float64Array {
    const T = this.frames, O = w.shape[0], W = w.data, out = new Float64Array(O * T);
    for (let o = 0; o < O; o++) {
      for (let tt = 0; tt < T; tt++) {
        let s = b[o];
        for (let k = 0; k < 3; k++) {
          const ti = tt + k - 1;
          if (ti < 0 || ti >= T) continue;
          const base = (o * 3 + k) * C, xo = ti * C;
          for (let c = 0; c < C; c++) s += W[base + c] * x[xo + c];
        }
        out[o * T + tt] = gelu(s);
      }
    }
    return out;
  }

  /** x: 16 x 509 normalised input. Returns probabilities over `letters`. */
  predict(x: Float32Array): number[] {
    const T = this.frames, C = this.mean.length, H = this.w1.shape[0];
    const z1 = this.conv(x, C, this.w1, this.b1);
    const z1t = new Float64Array(T * H);
    for (let h = 0; h < H; h++) for (let tt = 0; tt < T; tt++) z1t[tt * H + h] = z1[h * T + tt];
    const z2 = this.conv(z1t, H, this.w2, this.b2);
    const pooled = new Float64Array(2 * H);
    for (let h = 0; h < H; h++) {
      let s = 0, m = -Infinity;
      for (let tt = 0; tt < T; tt++) {
        const v = z2[h * T + tt];
        s += v;
        if (v > m) m = v;
      }
      pooled[h] = s / T;
      pooled[H + h] = m;
    }
    const K = this.wh.shape[0], logits: number[] = [];
    for (let k = 0; k < K; k++) {
      let s = this.bh[k];
      for (let j = 0; j < 2 * H; j++) s += this.wh.data[k * 2 * H + j] * pooled[j];
      logits.push(s);
    }
    const mx = Math.max(...logits);
    const e = logits.map((v) => Math.exp(v - mx));
    const sum = e.reduce((a, b) => a + b, 0);
    return e.map((v) => v / sum);
  }
}
