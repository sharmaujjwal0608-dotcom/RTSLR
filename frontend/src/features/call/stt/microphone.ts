/**
 * Microphone capture for speech-to-text. This is the only place the app asks
 * for the microphone (the camera lives in features/tracking/camera.ts and
 * always asks for video only).
 *
 * Rules, matching the camera's:
 * - starts only from a user action;
 * - `{ audio, video: false }`;
 * - samples go to the on-device recogniser and nowhere else: no MediaRecorder,
 *   no upload, no storage;
 * - `stop()` ends the track, so the browser's microphone indicator goes off.
 */

export const PCM_WORKLET_URL = "/stt/pcm-worklet.js";
const PCM_PROCESSOR_NAME = "rtslr-pcm-capture";

export type MicrophoneErrorCode = "unsupported_browser" | "microphone_denied" | "no_microphone" | "microphone_failed";

export class MicrophoneError extends Error {
  constructor(
    readonly code: MicrophoneErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MicrophoneError";
  }
}

export type Microphone = {
  /** Sample rate of the blocks passed to `onSamples`. */
  sampleRate: number;
  stop(): void;
};

export type OpenMicrophone = (onSamples: (samples: Float32Array) => void, onEnded: () => void) => Promise<Microphone>;

function toMicrophoneError(error: unknown): MicrophoneError {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return new MicrophoneError("microphone_denied", "Microphone permission was refused.");
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return new MicrophoneError("no_microphone", "No microphone was found.");
  }
  return new MicrophoneError("microphone_failed", error instanceof Error ? error.message : "The microphone could not be started.");
}

/**
 * Opens the microphone and calls `onSamples` with mono blocks. `onEnded` is
 * called if the device goes away (unplugged, permission revoked).
 */
export const openMicrophone: OpenMicrophone = async (onSamples, onEnded) => {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof AudioContext === "undefined" ||
    typeof AudioWorkletNode === "undefined"
  ) {
    throw new MicrophoneError("unsupported_browser", "This browser cannot capture audio for speech-to-text.");
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
  } catch (error) {
    throw toMicrophoneError(error);
  }

  const context = new AudioContext();
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    for (const track of stream.getTracks()) track.stop();
    void context.close().catch(() => {});
  };

  try {
    await context.audioWorklet.addModule(PCM_WORKLET_URL);
    const source = context.createMediaStreamSource(stream);
    const capture = new AudioWorkletNode(context, PCM_PROCESSOR_NAME, { numberOfInputs: 1, numberOfOutputs: 0 });
    capture.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (!stopped) onSamples(event.data);
    };
    source.connect(capture);
    if (context.state === "suspended") await context.resume();
  } catch (error) {
    stop();
    throw toMicrophoneError(error);
  }

  for (const track of stream.getAudioTracks()) {
    track.addEventListener("ended", () => {
      if (stopped) return;
      stop();
      onEnded();
    });
  }

  return { sampleRate: context.sampleRate, stop };
};
