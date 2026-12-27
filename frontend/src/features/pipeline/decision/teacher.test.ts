import { afterEach, describe, expect, it, vi } from "vitest";
import type { EvidenceWindow, TeacherVerdict, TeacherVerifier } from "../contracts";
import { AsyncTeacherCoordinator, HttpTeacherVerifier, NullTeacher, isLocalTeacherUrl, toTeacherRequest } from "./teacher";
import { pframe, result } from "./testHelpers";

function evidence(segmentId: number, classId = "a"): EvidenceWindow {
  return { modelId: "fake-model", segmentId, frames: [pframe(0).features], student: result(0, [[classId, 0.9]]) };
}

/** A teacher whose answers the test releases by hand; records abort signals. */
function manualTeacher() {
  const pending: { resolve: (v: TeacherVerdict | null) => void; signal: AbortSignal }[] = [];
  const teacher: TeacherVerifier = {
    id: "manual",
    available: true,
    verify: (_w, signal) => new Promise((resolve) => pending.push({ resolve, signal })),
    dispose: vi.fn(),
  };
  return { teacher, pending };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("NullTeacher", () => {
  it("is unavailable and never produces a verdict", async () => {
    const teacher = new NullTeacher();
    expect(teacher.available).toBe(false);
    await expect(teacher.verify()).resolves.toBeNull();
    const coordinator = new AsyncTeacherCoordinator(teacher);
    expect(coordinator.request(evidence(1))).toBeNull();
    expect(coordinator.getVerdict(1)).toBeNull();
    expect(coordinator.stats().requests).toBe(0);
  });
});

describe("AsyncTeacherCoordinator", () => {
  it("stores a verdict for the segment it was asked about", async () => {
    const { teacher, pending } = manualTeacher();
    const coordinator = new AsyncTeacherCoordinator(teacher);
    const p = coordinator.request(evidence(3));
    expect(p).not.toBeNull();
    expect(coordinator.isPending(3)).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    pending[0].resolve({ classId: "a", score: 0.8, latencyMs: 12 });
    await expect(p).resolves.toEqual({ classId: "a", score: 0.8, latencyMs: 12 });
    expect(coordinator.getVerdict(3)).toMatchObject({ segmentId: 3, studentClassId: "a", verdict: { classId: "a" } });
    expect(coordinator.getVerdict(4)).toBeNull();
  });

  it("keeps one request in flight per segment and asks once per label", () => {
    const { teacher, pending } = manualTeacher();
    const coordinator = new AsyncTeacherCoordinator(teacher);
    expect(coordinator.request(evidence(1, "a"))).not.toBeNull();
    expect(coordinator.request(evidence(1, "a"))).toBeNull();
    expect(coordinator.request(evidence(1, "b"))).toBeNull(); // still in flight
    expect(coordinator.stats().requests).toBe(1);
    void pending;
  });

  it("times out after 400 ms by default and aborts the request", async () => {
    vi.useFakeTimers();
    const { teacher, pending } = manualTeacher();
    const coordinator = new AsyncTeacherCoordinator(teacher);
    expect(coordinator.timeoutMs).toBe(400);
    const p = coordinator.request(evidence(1))!;
    await vi.advanceTimersByTimeAsync(399);
    expect(coordinator.isPending(1)).toBe(true);
    await vi.advanceTimersByTimeAsync(2);
    await expect(p).resolves.toBeNull();
    expect(pending[0].signal.aborted).toBe(true);
    expect(coordinator.stats().timeouts).toBe(1);
    expect(coordinator.isPending(1)).toBe(false);
    // A late answer is ignored.
    pending[0].resolve({ classId: "a", score: 1, latencyMs: 500 });
    await vi.advanceTimersByTimeAsync(1);
    expect(coordinator.getVerdict(1)).toBeNull();
  });

  it("aborts in-flight work on reset and drops its answer", async () => {
    const { teacher, pending } = manualTeacher();
    const coordinator = new AsyncTeacherCoordinator(teacher, { timeoutMs: 10_000 });
    const p = coordinator.request(evidence(1))!;
    await Promise.resolve();
    await Promise.resolve();
    coordinator.reset();
    expect(pending[0].signal.aborted).toBe(true);
    pending[0].resolve({ classId: "a", score: 0.9, latencyMs: 1 });
    await expect(p).resolves.toBeNull();
    expect(coordinator.getVerdict(1)).toBeNull();
    expect(coordinator.stats().aborted).toBe(1);
  });

  it("a new segment aborts the previous segment's request", async () => {
    const { teacher, pending } = manualTeacher();
    const coordinator = new AsyncTeacherCoordinator(teacher, { timeoutMs: 10_000 });
    coordinator.request(evidence(1));
    await Promise.resolve();
    await Promise.resolve();
    expect(coordinator.request(evidence(2))).not.toBeNull();
    expect(pending[0].signal.aborted).toBe(true);
  });

  it("treats a rejecting or malformed teacher as no verdict", async () => {
    const failing: TeacherVerifier = { id: "f", available: true, verify: () => Promise.reject(new Error("boom")), dispose: () => undefined };
    const c1 = new AsyncTeacherCoordinator(failing);
    await expect(c1.request(evidence(1))).resolves.toBeNull();
    expect(c1.stats().errors).toBe(1);

    const bad: TeacherVerifier = {
      id: "b",
      available: true,
      verify: () => Promise.resolve({ classId: 5, score: "x" } as unknown as TeacherVerdict),
      dispose: () => undefined,
    };
    const c2 = new AsyncTeacherCoordinator(bad);
    await expect(c2.request(evidence(1))).resolves.toBeNull();
    expect(c2.getVerdict(1)).toBeNull();
  });
});

describe("HttpTeacherVerifier", () => {
  it("is disabled without a URL or with a non-local URL", () => {
    expect(new HttpTeacherVerifier().available).toBe(false);
    expect(new HttpTeacherVerifier({ url: "https://example.com/verify", fetchImpl: vi.fn() }).available).toBe(false);
    expect(isLocalTeacherUrl("http://localhost:8765/verify")).toBe(true);
    expect(isLocalTeacherUrl("http://127.0.0.1:1/verify")).toBe(true);
    expect(isLocalTeacherUrl("not a url")).toBe(false);
  });

  it("posts the documented JSON to a local endpoint and parses the verdict", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ classId: "a", score: 0.7 }), { status: 200 }));
    const verifier = new HttpTeacherVerifier({ url: "http://localhost:8765/verify", fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(verifier.available).toBe(true);
    const verdict = await verifier.verify(evidence(9), new AbortController().signal);
    expect(verdict).toMatchObject({ classId: "a", score: 0.7 });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body).toEqual(toTeacherRequest(evidence(9)));
    expect(body.schema).toBe("rtslr-teacher-1");
    expect(body.frames[0].perHand[0].vector).toHaveLength(63);
  });

  it("returns null on HTTP errors and bad bodies", async () => {
    const make = (response: Response) =>
      new HttpTeacherVerifier({ url: "http://localhost:1/verify", fetchImpl: (async () => response) as unknown as typeof fetch });
    await expect(make(new Response("", { status: 500 })).verify(evidence(1), new AbortController().signal)).resolves.toBeNull();
    await expect(make(new Response("{\"classId\":1}", { status: 200 })).verify(evidence(1), new AbortController().signal)).resolves.toBeNull();
  });
});
