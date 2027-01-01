/**
 * The call pipeline, written down as data.
 *
 * Two directions:
 *   signer  → speaker:  camera → hand landmarks → features → sign model
 *                       → hold-to-confirm → caption → transport → read aloud
 *   speaker → signer:   microphone → speech-to-text → caption → transport
 *                       → on-screen caption
 *
 * Each stage says honestly whether it works today. The call page renders this
 * list, so the screen and the code cannot drift apart.
 *
 * The sign model is the one the Studio opens with: the 26 ISL letters and 139
 * word signs. It needs the shoulders in view, so the call tracks the body too.
 * It is not validated.
 */

import { selectDefaultModelId } from "../recognition/registry";

export const CALL_SIGN_MODEL_ID = selectDefaultModelId(false);

/**
 * - ready:     implemented elsewhere in RTSLR and reused as is.
 * - skeleton:  wired up, but only a stand-in exists.
 * - not_built: not written yet.
 */
export type StageStatus = "ready" | "skeleton" | "not_built";

export type PipelineDirection = "sign_to_speech" | "speech_to_text";

export type StageId =
  | "camera"
  | "landmarks"
  | "features"
  | "sign_model"
  | "stabilizer"
  | "sign_caption"
  | "transport"
  | "read_aloud"
  | "microphone"
  | "speech_to_text"
  | "speech_caption"
  | "show_caption";

export type PipelineStage = {
  id: StageId;
  direction: PipelineDirection;
  status: StageStatus;
  /** Where the code lives, relative to frontend/src, or null when not built. */
  module: string | null;
};

export const CALL_PIPELINE: readonly PipelineStage[] = [
  { id: "camera", direction: "sign_to_speech", status: "ready", module: "features/tracking/camera.ts" },
  { id: "landmarks", direction: "sign_to_speech", status: "ready", module: "features/tracking/landmarker.ts" },
  { id: "features", direction: "sign_to_speech", status: "ready", module: "features/tracking/features.ts" },
  { id: "sign_model", direction: "sign_to_speech", status: "skeleton", module: "features/recognition/models/unified/index.ts" },
  { id: "stabilizer", direction: "sign_to_speech", status: "ready", module: "features/recognition/stabilizer.ts" },
  { id: "sign_caption", direction: "sign_to_speech", status: "ready", module: "features/call/captions.ts" },
  { id: "transport", direction: "sign_to_speech", status: "skeleton", module: "features/call/transport.ts" },
  { id: "read_aloud", direction: "sign_to_speech", status: "ready", module: "features/language/speech.ts" },
  { id: "microphone", direction: "speech_to_text", status: "ready", module: "features/call/stt/microphone.ts" },
  { id: "speech_to_text", direction: "speech_to_text", status: "ready", module: "features/call/speechToText.ts" },
  { id: "speech_caption", direction: "speech_to_text", status: "ready", module: "features/call/captions.ts" },
  { id: "show_caption", direction: "speech_to_text", status: "ready", module: "components/call/CallClient.tsx" },
];

export function stagesFor(direction: PipelineDirection): PipelineStage[] {
  return CALL_PIPELINE.filter((stage) => stage.direction === direction);
}
