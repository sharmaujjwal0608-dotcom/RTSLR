import { describe, expect, it, vi } from "vitest";
import { STT_MODELS, SpeechToTextController, type SttDeps } from "./speechToText";
import { MicrophoneError, type Microphone } from "./stt/microphone";
import { VoskLoadError, loadVoskModel, type WorkerLike } from "./stt/voskClient";

/** A stand-in for the Vosk worker that records what it is sent. */
function fakeWorker() {
  const sent: Record<string, unknown>[] = [];
  const worker: WorkerLike & { emit: (data: unknown) => void; terminated: boolean } = {
    onmessage: null,
    onerror: null,
    terminated: false,
    postMessage(message) {
      sent.push(message as Record<string, unknown>);
    },
    terminate() {
      worker.terminated = true;
    },
    emit(data) {
      worker.onmessage?.({ data });
    },
  };
  return { worker, sent };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Vosk client", () => {
  it("loads the model, scales audio to 16-bit values and routes results to the recogniser", async () => {
    const { worker, sent } = fakeWorker();
    const loading = loadVoskModel("/models/stt/x.tar.gz", { createWorker: () => worker });
    expect(sent.at(-1)).toEqual({ action: "load", modelUrl: "/models/stt/x.tar.gz" });
    worker.emit({ event: "load", result: true });
    const session = await loading;

    const partials: string[] = [];
    const finals: string[] = [];
    const recognizer = session.createRecognizer(16000, { onPartial: (t) => partials.push(t), onFinal: (t) => finals.push(t) });
    const created = sent.at(-1)!;
    expect(created).toMatchObject({ action: "create", sampleRate: 16000 });
    const recognizerId = created.recognizerId as string;

    recognizer.acceptAudio(new Float32Array([0.5, -1]));
    const chunk = sent.at(-1)!;
    expect(chunk).toMatchObject({ action: "audioChunk", recognizerId, sampleRate: 16000 });
    expect(Array.from(chunk.data as Float32Array)).toEqual([16384, -32768]);

    worker.emit({ event: "partialresult", recognizerId, result: { partial: "hello wor" } });
    worker.emit({ event: "result", recognizerId, result: { text: "hello world" } });
    worker.emit({ event: "result", recognizerId: "someone-else", result: { text: "ignored" } });
    worker.emit("garbage");
    expect(partials).toEqual(["hello wor"]);
    expect(finals).toEqual(["hello world"]);

    recognizer.finish();
    expect(sent.at(-1)).toEqual({ action: "remove", recognizerId });
    recognizer.acceptAudio(new Float32Array([0.1]));
    expect(sent.at(-1)).toEqual({ action: "remove", recognizerId });
  });

  it("rejects and stops the worker when the model does not load", async () => {
    const first = fakeWorker();
    const loading = loadVoskModel("/m.tar.gz", { createWorker: () => first.worker });
    first.worker.emit({ event: "error", error: "bad archive" });
    await expect(loading).rejects.toBeInstanceOf(VoskLoadError);
    expect(first.worker.terminated).toBe(true);

    const second = fakeWorker();
    const crashing = loadVoskModel("/m.tar.gz", { createWorker: () => second.worker });
    second.worker.onerror?.({});
    await expect(crashing).rejects.toBeInstanceOf(VoskLoadError);
  });
});

describe("SpeechToTextController", () => {
  function setup(overrides: Partial<SttDeps> = {}) {
    const { worker, sent } = fakeWorker();
    const microphone: Microphone & { stopped: boolean } = {
      sampleRate: 48000,
      stopped: false,
      stop() {
        microphone.stopped = true;
      },
    };
    let pushSamples: (samples: Float32Array) => void = () => {};
    let endMicrophone: () => void = () => {};
    const deps: SttDeps = {
      modelExists: async () => true,
      vosk: { createWorker: () => worker },
      openMicrophone: async (onSamples, onEnded) => {
        pushSamples = onSamples;
        endMicrophone = onEnded;
        return microphone;
      },
      ...overrides,
    };
    const controller = new SpeechToTextController(deps);
    const lastOf = (action: string) => sent.filter((m) => m.action === action).at(-1);
    return {
      controller,
      worker,
      sent,
      microphone,
      lastOf,
      pushSamples: (s: Float32Array) => pushSamples(s),
      endMicrophone: () => endMicrophone(),
    };
  }

  async function startListening(ctx: ReturnType<typeof setup>, handlers = { onPartial: vi.fn(), onFinal: vi.fn() }) {
    const starting = ctx.controller.start(handlers);
    await flush();
    ctx.worker.emit({ event: "load", result: true });
    await starting;
    return handlers;
  }

  it("goes from idle to listening and delivers partial and final text", async () => {
    const ctx = setup();
    const seen: string[] = [];
    ctx.controller.subscribe(() => seen.push(ctx.controller.getSnapshot().status));
    const handlers = await startListening(ctx);

    expect(seen).toEqual(["loading_model", "requesting_microphone", "listening"]);
    expect(ctx.lastOf("load")).toEqual({ action: "load", modelUrl: STT_MODELS.en.url });
    const recognizerId = ctx.lastOf("create")!.recognizerId as string;
    expect(ctx.lastOf("create")).toMatchObject({ sampleRate: 48000 });

    ctx.pushSamples(new Float32Array([0.25]));
    expect(ctx.lastOf("audioChunk")).toMatchObject({ recognizerId, sampleRate: 48000 });

    ctx.worker.emit({ event: "partialresult", recognizerId, result: { partial: "can you" } });
    expect(ctx.controller.getSnapshot().partial).toBe("can you");
    ctx.worker.emit({ event: "result", recognizerId, result: { text: "can you [unk] repeat  that" } });
    expect(handlers.onPartial).toHaveBeenCalledWith("can you");
    expect(handlers.onFinal).toHaveBeenCalledWith("can you repeat that");
    expect(ctx.controller.getSnapshot().partial).toBe("");

    // Silence produces an empty final result: nothing is delivered.
    ctx.worker.emit({ event: "result", recognizerId, result: { text: "" } });
    expect(handlers.onFinal).toHaveBeenCalledTimes(1);
  });

  it("releases the microphone on stop and reuses the loaded model on the next start", async () => {
    const ctx = setup();
    await startListening(ctx);
    ctx.controller.stop();
    expect(ctx.microphone.stopped).toBe(true);
    expect(ctx.controller.getSnapshot().status).toBe("idle");
    expect(ctx.lastOf("remove")).toBeTruthy();

    await ctx.controller.start({ onFinal: vi.fn() });
    expect(ctx.controller.getSnapshot().status).toBe("listening");
    expect(ctx.sent.filter((m) => m.action === "load")).toHaveLength(1);
  });

  it("reports a missing model without starting the worker or the microphone", async () => {
    const openMicrophone = vi.fn();
    const ctx = setup({ modelExists: async () => false, openMicrophone });
    await ctx.controller.start({ onFinal: vi.fn() });
    expect(ctx.controller.getSnapshot()).toMatchObject({ status: "error", error: "model_missing" });
    expect(ctx.sent).toEqual([]);
    expect(openMicrophone).not.toHaveBeenCalled();
  });

  it("reports a refused microphone and a model that fails to load", async () => {
    const refused = setup({
      openMicrophone: async () => {
        throw new MicrophoneError("microphone_denied", "no");
      },
    });
    await startListening(refused);
    expect(refused.controller.getSnapshot()).toMatchObject({ status: "error", error: "microphone_denied" });

    const broken = setup();
    const starting = broken.controller.start({ onFinal: vi.fn() });
    await flush();
    broken.worker.emit({ event: "load", result: false });
    await starting;
    expect(broken.controller.getSnapshot()).toMatchObject({ status: "error", error: "model_load_failed" });
  });

  it("does not open the microphone when stopped while the model is still loading", async () => {
    const openMicrophone = vi.fn();
    const ctx = setup({ openMicrophone });
    const starting = ctx.controller.start({ onFinal: vi.fn() });
    await flush();
    ctx.controller.stop();
    ctx.worker.emit({ event: "load", result: true });
    await starting;
    expect(openMicrophone).not.toHaveBeenCalled();
    expect(ctx.controller.getSnapshot().status).toBe("idle");
  });

  it("stops listening when the microphone goes away", async () => {
    const ctx = setup();
    await startListening(ctx);
    ctx.endMicrophone();
    expect(ctx.controller.getSnapshot()).toMatchObject({ status: "error", error: "microphone_lost" });
    expect(ctx.microphone.stopped).toBe(true);
  });
});
