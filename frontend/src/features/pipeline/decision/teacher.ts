/**
 * Asynchronous teacher verification (pipeline stage 8, Agent 4).
 *
 * The student model answers every frame; a teacher (slower, more accurate) may
 * re-check a window of evidence OFF the hot path. Its verdict arrives on a later
 * frame and only ever tightens or speeds up a decision for that segment:
 *   - confident disagreement → the decision engine withholds the commit (veto),
 *   - agreement              → the hold is shortened.
 *
 * No compatible teacher ships today. `NullTeacher` is the default: it is never
 * available and never produces a verdict. `HttpTeacherVerifier` is a stub for a
 * future LOCAL endpoint and stays disabled unless a localhost URL is configured.
 */

import type { EvidenceWindow, TeacherVerdict, TeacherVerifier } from "../contracts";

/* ------------------------------------------------------------------ */
/* NullTeacher                                                         */
/* ------------------------------------------------------------------ */

/** Placeholder teacher: unavailable, never fabricates a verdict. */
export class NullTeacher implements TeacherVerifier {
  readonly id = "null-teacher";
  readonly available = false;
  verify(): Promise<TeacherVerdict | null> {
    return Promise.resolve(null);
  }
  dispose(): void {}
}

/* ------------------------------------------------------------------ */
/* AsyncTeacherCoordinator                                             */
/* ------------------------------------------------------------------ */

export type TeacherCoordinatorOptions = {
  /** Verdicts slower than this are dropped and the request aborted. Default 400 ms. */
  timeoutMs?: number;
  /** Clock for latency measurement. Default performance.now / Date.now. */
  now?: () => number;
};

/** A verdict tied to the segment and the student label it was asked about. */
export type SegmentVerdict = {
  segmentId: number;
  studentClassId: string | null;
  verdict: TeacherVerdict;
};

export type TeacherCoordinatorStats = {
  requests: number;
  verdicts: number;
  timeouts: number;
  errors: number;
  aborted: number;
};

const defaultNow = (): number =>
  typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();

type InFlight = { segmentId: number; studentClassId: string | null; controller: AbortController; token: number };

/**
 * Sends evidence windows to a TeacherVerifier without blocking the caller.
 * - At most one request in flight per segment (a new segment aborts the old one).
 * - At most one request per (segment, student label).
 * - Requests time out after `timeoutMs` (default 400 ms) and are aborted.
 * - Verdicts are stored and read by the decision engine on later frames.
 */
export class AsyncTeacherCoordinator {
  readonly timeoutMs: number;
  private readonly now: () => number;
  private inFlight: InFlight | null = null;
  private token = 0;
  private verdict: SegmentVerdict | null = null;
  private readonly asked = new Set<string>();
  private askedSegment: number | null = null;
  private readonly counters: TeacherCoordinatorStats = { requests: 0, verdicts: 0, timeouts: 0, errors: 0, aborted: 0 };

  constructor(
    private readonly teacher: TeacherVerifier,
    options: TeacherCoordinatorOptions = {},
  ) {
    this.timeoutMs = Math.max(1, options.timeoutMs ?? 400);
    this.now = options.now ?? defaultNow;
  }

  get available(): boolean {
    return this.teacher.available;
  }

  get teacherId(): string {
    return this.teacher.id;
  }

  stats(): TeacherCoordinatorStats {
    return { ...this.counters };
  }

  isPending(segmentId: number): boolean {
    return this.inFlight?.segmentId === segmentId;
  }

  /** The stored verdict for this segment, or null. */
  getVerdict(segmentId: number): SegmentVerdict | null {
    return this.verdict && this.verdict.segmentId === segmentId ? this.verdict : null;
  }

  /**
   * Starts verification of `window` unless the teacher is unavailable, a request
   * is already in flight for this segment, or this (segment, label) was already
   * asked. Returns the pending promise (resolves to the verdict or null; never
   * rejects), or null when nothing was sent. Callers must not await it on the hot path.
   */
  request(window: EvidenceWindow): Promise<TeacherVerdict | null> | null {
    if (!this.teacher.available) return null;
    const { segmentId } = window;
    const studentClassId = window.student.classId;
    if (this.askedSegment !== segmentId) {
      this.asked.clear();
      this.askedSegment = segmentId;
    }
    const key = String(studentClassId);
    if (this.asked.has(key)) return null;
    if (this.inFlight) {
      if (this.inFlight.segmentId === segmentId) return null;
      this.abortInFlight(); // stale segment: its answer can no longer matter
    }
    if (this.verdict && this.verdict.segmentId !== segmentId) this.verdict = null;
    this.asked.add(key);

    const controller = new AbortController();
    const token = ++this.token;
    this.inFlight = { segmentId, studentClassId, controller, token };
    this.counters.requests += 1;
    const startedAt = this.now();

    let timer: ReturnType<typeof setTimeout> | null = null;
    const timeout = new Promise<"timeout">((resolve) => {
      timer = setTimeout(() => resolve("timeout"), this.timeoutMs);
    });
    const call = Promise.resolve()
      .then(() => this.teacher.verify(window, controller.signal))
      .then(
        (verdict) => ({ ok: true as const, verdict }),
        (error: unknown) => ({ ok: false as const, error }),
      );

    return Promise.race([call, timeout]).then((outcome) => {
      if (timer !== null) clearTimeout(timer);
      const current = this.inFlight?.token === token;
      if (current) this.inFlight = null;
      if (outcome === "timeout") {
        if (current) {
          this.counters.timeouts += 1;
          controller.abort();
        }
        return null;
      }
      if (!current || controller.signal.aborted) return null; // reset or superseded meanwhile
      if (!outcome.ok) {
        this.counters.errors += 1;
        return null;
      }
      const verdict = sanitizeVerdict(outcome.verdict, this.now() - startedAt);
      if (!verdict) return null;
      this.counters.verdicts += 1;
      this.verdict = { segmentId, studentClassId, verdict };
      return verdict;
    });
  }

  /** Aborts any request in flight and forgets all verdicts (camera stop, model change). */
  reset(): void {
    this.abortInFlight();
    this.verdict = null;
    this.asked.clear();
    this.askedSegment = null;
  }

  dispose(): void {
    this.reset();
    this.teacher.dispose();
  }

  private abortInFlight(): void {
    if (!this.inFlight) return;
    this.inFlight.controller.abort();
    this.inFlight = null;
    this.counters.aborted += 1;
  }
}

function sanitizeVerdict(raw: TeacherVerdict | null | undefined, measuredMs: number): TeacherVerdict | null {
  if (!raw || typeof raw !== "object") return null;
  const classId = raw.classId === null ? null : typeof raw.classId === "string" && raw.classId.length > 0 ? raw.classId : undefined;
  if (classId === undefined) return null;
  if (typeof raw.score !== "number" || !Number.isFinite(raw.score)) return null;
  const score = Math.min(1, Math.max(0, raw.score));
  const latencyMs = typeof raw.latencyMs === "number" && Number.isFinite(raw.latencyMs) ? raw.latencyMs : measuredMs;
  return { classId, score, latencyMs };
}

/* ------------------------------------------------------------------ */
/* HttpTeacherVerifier (stub for a future LOCAL endpoint)              */
/* ------------------------------------------------------------------ */

/**
 * Request body (POST, application/json) sent to the local teacher:
 * {
 *   "schema": "rtslr-teacher-1",
 *   "modelId": string,                // student model id; the teacher answers in its classId space
 *   "segmentId": number,
 *   "student": { "classId": string|null, "score": number|null,
 *                "candidates": [{ "classId": string, "label": string, "score": number }] },
 *   "frames": [{ "timestamp": number, "handCount": 0|1|2,
 *                "perHand": [{ "slot": 0|1, "vector": number[63] }],
 *                "dual": number[156] | null }]          // oldest first
 * }
 * Response (200, application/json):
 * { "classId": string|null, "score": number }   // classId null = "not a known sign"; score 0..1
 * Anything else (non-200, bad JSON, wrong shape) is treated as "no verdict".
 *
 * No such endpoint exists today. Only localhost / 127.0.0.1 / [::1] URLs are
 * accepted so that no landmark data ever leaves the machine.
 */
export type TeacherRequestBody = {
  schema: "rtslr-teacher-1";
  modelId: string;
  segmentId: number;
  student: {
    classId: string | null;
    score: number | null;
    candidates: { classId: string; label: string; score: number }[];
  };
  frames: {
    timestamp: number;
    handCount: 0 | 1 | 2;
    perHand: { slot: 0 | 1; vector: number[] }[];
    dual: number[] | null;
  }[];
};

export type TeacherResponseBody = { classId: string | null; score: number };

export type HttpTeacherOptions = {
  /** e.g. "http://localhost:8765/verify". Unset → the verifier is unavailable. */
  url?: string | null;
  fetchImpl?: typeof fetch;
  now?: () => number;
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function isLocalTeacherUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && LOCAL_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function toTeacherRequest(window: EvidenceWindow): TeacherRequestBody {
  return {
    schema: "rtslr-teacher-1",
    modelId: window.modelId,
    segmentId: window.segmentId,
    student: {
      classId: window.student.classId,
      score: window.student.score,
      candidates: window.student.candidates.map((c) => ({ classId: c.classId, label: c.label, score: c.score })),
    },
    frames: window.frames.map((f) => ({
      timestamp: f.timestamp,
      handCount: f.handCount,
      perHand: f.perHand.map((h) => ({ slot: h.slot, vector: Array.from(h.vector) })),
      dual: f.dual ? Array.from(f.dual) : null,
    })),
  };
}

export class HttpTeacherVerifier implements TeacherVerifier {
  readonly id = "http-teacher";
  readonly available: boolean;
  private readonly url: string | null;
  private readonly fetchImpl: typeof fetch | null;
  private readonly now: () => number;

  constructor(options: HttpTeacherOptions = {}) {
    this.url = isLocalTeacherUrl(options.url) ? (options.url as string) : null;
    this.fetchImpl = options.fetchImpl ?? (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    this.now = options.now ?? defaultNow;
    this.available = this.url !== null && this.fetchImpl !== null;
  }

  async verify(window: EvidenceWindow, signal: AbortSignal): Promise<TeacherVerdict | null> {
    if (!this.available || !this.url || !this.fetchImpl) return null;
    const startedAt = this.now();
    try {
      const response = await this.fetchImpl(this.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toTeacherRequest(window)),
        signal,
      });
      if (!response.ok) return null;
      const body = (await response.json()) as Partial<TeacherResponseBody> | null;
      if (!body || typeof body !== "object") return null;
      if (!(body.classId === null || typeof body.classId === "string")) return null;
      if (typeof body.score !== "number" || !Number.isFinite(body.score)) return null;
      return { classId: body.classId, score: Math.min(1, Math.max(0, body.score)), latencyMs: this.now() - startedAt };
    } catch {
      return null;
    }
  }

  dispose(): void {}
}
