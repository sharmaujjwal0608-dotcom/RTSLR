/**
 * Thin client for the Vosk recognition worker (public/stt/vosk-worker.js).
 *
 * The worker is the one shipped inside the `vosk-browser` package, copied out
 * by scripts/copy-vosk-worker.mjs. This file speaks its message protocol
 * directly instead of importing the package, for two reasons: the package
 * would add about 6 MB to the page bundle, and it starts the worker from a
 * blob: URL, which the page's Content-Security-Policy would stop (see the
 * script for the full story).
 *
 * Everything runs on the device. The worker downloads the model file from this
 * site once, keeps a copy in the browser's IndexedDB (database "/vosk"), and
 * from then on needs no network.
 */

export const VOSK_WORKER_URL = "/stt/vosk-worker.js";
/** IndexedDB database the worker caches models in. Not personal data. */
export const VOSK_INDEXED_DB_NAME = "/vosk";

/** Minimal shape of a Worker, so tests can pass a fake. */
export type WorkerLike = {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
};

export type VoskDeps = {
  createWorker?: () => WorkerLike;
};

export type RecognizerHandlers = {
  /** Words so far in the sentence being spoken. Replaces the previous partial. */
  onPartial: (text: string) => void;
  /** A finished sentence. */
  onFinal: (text: string) => void;
};

export type VoskRecognizer = {
  /** Mono samples in the range -1..1 at the recogniser's sample rate. The buffer is consumed. */
  acceptAudio(samples: Float32Array): void;
  /** Ask for whatever is left as a final result, then remove the recogniser. */
  finish(): void;
};

export type VoskSession = {
  createRecognizer(sampleRate: number, handlers: RecognizerHandlers): VoskRecognizer;
  /** Stops the worker and frees the model. */
  terminate(): void;
};

export class VoskLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VoskLoadError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

let recognizerCounter = 0;

/**
 * Starts the worker and loads the model at `modelUrl` (a same-origin path).
 * Rejects with VoskLoadError when the worker or the model cannot be loaded.
 */
export function loadVoskModel(modelUrl: string, deps: VoskDeps = {}): Promise<VoskSession> {
  return new Promise((resolve, reject) => {
    let worker: WorkerLike;
    try {
      worker = deps.createWorker ? deps.createWorker() : (new Worker(VOSK_WORKER_URL) as unknown as WorkerLike);
    } catch (error) {
      reject(new VoskLoadError(`The speech worker could not start: ${(error as Error).message}`));
      return;
    }

    const recognizers = new Map<string, RecognizerHandlers>();
    let loaded = false;
    let dead = false;

    const fail = (message: string) => {
      if (loaded || dead) return;
      dead = true;
      worker.terminate();
      reject(new VoskLoadError(message));
    };

    const session: VoskSession = {
      createRecognizer(sampleRate, handlers) {
        recognizerCounter += 1;
        const recognizerId = `rtslr-${Date.now().toString(36)}-${recognizerCounter}`;
        recognizers.set(recognizerId, handlers);
        worker.postMessage({ action: "create", recognizerId, sampleRate });
        let finished = false;
        return {
          acceptAudio(samples) {
            if (finished || dead) return;
            // The worker expects 16-bit sample values held in floats.
            for (let i = 0; i < samples.length; i += 1) samples[i] *= 0x8000;
            worker.postMessage({ action: "audioChunk", recognizerId, data: samples, sampleRate }, [samples.buffer]);
          },
          finish() {
            if (finished || dead) return;
            finished = true;
            // The worker answers with one last "result" and deletes the recogniser.
            worker.postMessage({ action: "remove", recognizerId });
          },
        };
      },
      terminate() {
        if (dead) return;
        dead = true;
        recognizers.clear();
        // The worker's own "terminate" frees the model first; terminate() on
        // our side makes sure it is gone even if that message is never handled.
        try {
          worker.postMessage({ action: "terminate" });
        } catch {
          /* already gone */
        }
        setTimeout(() => worker.terminate(), 500);
      },
    };

    worker.onerror = () => fail("The speech worker failed to load or crashed.");

    worker.onmessage = (event) => {
      const message = event.data;
      if (!isRecord(message)) return;

      if (message.event === "load") {
        if (message.result === true) {
          loaded = true;
          resolve(session);
        } else {
          fail("The speech model could not be loaded.");
        }
        return;
      }

      if (message.event === "error") {
        fail(typeof message.error === "string" ? message.error : "The speech engine reported an error.");
        return;
      }

      const handlers = typeof message.recognizerId === "string" ? recognizers.get(message.recognizerId) : undefined;
      if (!handlers || !isRecord(message.result)) return;
      if (message.event === "partialresult") {
        if (typeof message.result.partial === "string") handlers.onPartial(message.result.partial);
      } else if (message.event === "result") {
        if (typeof message.result.text === "string") handlers.onFinal(message.result.text);
      }
    };

    worker.postMessage({ action: "set", key: "logLevel", value: -1 });
    worker.postMessage({ action: "load", modelUrl });
  });
}
