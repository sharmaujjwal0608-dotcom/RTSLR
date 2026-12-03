/**
 * Speech-to-text for the hearing person: offline, on the device.
 *
 * microphone → audio worklet → Vosk worker (WebAssembly) → text
 *
 * Audio never leaves the browser. The only network request is the one-time
 * download of the model file from this site; the browser then keeps a copy.
 *
 * English only today. To add Hindi: download the Hindi Vosk model with
 * scripts/fetch_stt_model.py (add its entry there), add a "hi" entry to
 * STT_MODELS below, and offer the language in the interface. Nothing else in
 * this file is language-specific.
 *
 * The model is a small, general English model. It has not been evaluated by
 * this project: expect mistakes, especially with names, accents and noise.
 */

import { MicrophoneError, openMicrophone, type Microphone, type MicrophoneErrorCode, type OpenMicrophone } from "./stt/microphone";
import { loadVoskModel, type VoskDeps, type VoskRecognizer, type VoskSession } from "./stt/voskClient";

export type SttLanguage = "en";

export type SttModel = {
  language: SttLanguage;
  /** BCP 47 tag of what the model listens for. */
  locale: string;
  name: string;
  /** Same-origin path of the model archive. */
  url: string;
  sizeMb: number;
  licence: string;
};

export const STT_MODELS: Readonly<Record<SttLanguage, SttModel>> = {
  en: {
    language: "en",
    locale: "en-US",
    name: "vosk-model-small-en-us-0.15",
    url: "/models/stt/vosk-model-small-en-us-0.15.tar.gz",
    sizeMb: 41,
    licence: "Apache-2.0",
  },
};

export const DEFAULT_STT_LANGUAGE: SttLanguage = "en";

export type SttStatus = "idle" | "loading_model" | "requesting_microphone" | "listening" | "error";

export type SttErrorCode =
  | MicrophoneErrorCode
  /** The model file is not on the server: run `npm run stt:model`. */
  | "model_missing"
  | "model_load_failed"
  | "microphone_lost";

export type SttSnapshot = {
  status: SttStatus;
  error: SttErrorCode | null;
  /** Words heard so far in the sentence being spoken. */
  partial: string;
  language: SttLanguage;
};

export type SttHandlers = {
  /** The sentence in progress changed. Empty string when it was cleared. */
  onPartial?: (text: string) => void;
  /** A sentence was finished. Never empty. */
  onFinal: (text: string) => void;
};

export type SttDeps = {
  openMicrophone?: OpenMicrophone;
  vosk?: VoskDeps;
  /** Checks that the model file exists before the 40 MB download starts. */
  modelExists?: (url: string) => Promise<boolean>;
};

const IDLE: SttSnapshot = { status: "idle", error: null, partial: "", language: DEFAULT_STT_LANGUAGE };

async function defaultModelExists(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: "HEAD", credentials: "omit" });
    return response.ok;
  } catch {
    return false;
  }
}

/** Vosk says "[unk]" for sounds it cannot match to a word. */
function cleanTranscript(text: string): string {
  return text.replace(/\[unk\]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * One speech-to-text session at a time. Not tied to React: subscribe to
 * snapshots, call `start` from a user action and `stop` to release the
 * microphone. The loaded model is kept between sessions until `dispose`.
 */
export class SpeechToTextController {
  private snapshot: SttSnapshot = IDLE;
  private listeners = new Set<() => void>();
  private session: VoskSession | null = null;
  private sessionLanguage: SttLanguage | null = null;
  private microphone: Microphone | null = null;
  private recognizer: VoskRecognizer | null = null;
  /** Bumped by every start and stop, so a slow start that was cancelled gives up. */
  private token = 0;

  constructor(private readonly deps: SttDeps = {}) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): SttSnapshot => this.snapshot;

  private set(patch: Partial<SttSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of [...this.listeners]) listener();
  }

  /** Call from a click. Does nothing while a session is starting or running. */
  async start(handlers: SttHandlers, language: SttLanguage = DEFAULT_STT_LANGUAGE): Promise<void> {
    const { status } = this.snapshot;
    if (status === "loading_model" || status === "requesting_microphone" || status === "listening") return;

    const token = ++this.token;
    const cancelled = () => token !== this.token;
    const model = STT_MODELS[language];
    this.set({ status: "loading_model", error: null, partial: "", language });

    try {
      if (!this.session || this.sessionLanguage !== language) {
        this.session?.terminate();
        this.session = null;
        const exists = await (this.deps.modelExists ?? defaultModelExists)(model.url);
        if (cancelled()) return;
        if (!exists) {
          this.set({ status: "error", error: "model_missing" });
          return;
        }
        const session = await loadVoskModel(model.url, this.deps.vosk);
        if (cancelled()) {
          session.terminate();
          return;
        }
        this.session = session;
        this.sessionLanguage = language;
      }
    } catch {
      if (!cancelled()) this.set({ status: "error", error: "model_load_failed" });
      return;
    }

    this.set({ status: "requesting_microphone" });
    let microphone: Microphone;
    try {
      microphone = await (this.deps.openMicrophone ?? openMicrophone)(
        (samples) => this.recognizer?.acceptAudio(samples),
        () => {
          if (cancelled()) return;
          this.release();
          this.set({ status: "error", error: "microphone_lost", partial: "" });
        },
      );
    } catch (error) {
      if (!cancelled()) {
        this.set({ status: "error", error: error instanceof MicrophoneError ? error.code : "microphone_failed" });
      }
      return;
    }
    if (cancelled()) {
      microphone.stop();
      return;
    }

    this.microphone = microphone;
    this.recognizer = this.session.createRecognizer(microphone.sampleRate, {
      onPartial: (raw) => {
        const text = cleanTranscript(raw);
        if (text === this.snapshot.partial) return;
        this.set({ partial: text });
        handlers.onPartial?.(text);
      },
      onFinal: (raw) => {
        const text = cleanTranscript(raw);
        if (this.snapshot.partial) this.set({ partial: "" });
        if (text) handlers.onFinal(text);
        else handlers.onPartial?.("");
      },
    });
    this.set({ status: "listening" });
  }

  /** Releases the microphone. The sentence in progress is finished and delivered. */
  stop(): void {
    this.token += 1;
    this.release();
    this.set({ status: "idle", error: null, partial: "" });
  }

  /** Stops and unloads the model. */
  dispose(): void {
    this.stop();
    this.session?.terminate();
    this.session = null;
    this.sessionLanguage = null;
    this.listeners.clear();
  }

  private release(): void {
    this.microphone?.stop();
    this.microphone = null;
    this.recognizer?.finish();
    this.recognizer = null;
  }
}
