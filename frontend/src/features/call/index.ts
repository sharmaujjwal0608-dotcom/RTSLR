/**
 * Public API of the Accessible Call feature (skeleton). See README.md in this folder.
 */

export {
  MAX_CAPTIONS,
  MAX_CAPTION_LENGTH,
  MAX_ROOM_LENGTH,
} from "./types";
export type {
  CallMessage,
  CallRole,
  CallTransport,
  Caption,
  CaptionSource,
  TransportStatus,
} from "./types";

export {
  EMPTY_SIGNING,
  SIGN_MESSAGE_GAP_MS,
  SIGN_WORD_GAP_MS,
  appendCaption,
  appendSign,
  cleanCaptionText,
  createCaption,
  nextSigning,
  normalizeRoom,
  parseCallMessage,
} from "./captions";
export type { SigningState } from "./captions";

export { createRoomCode, isRoomCode, readRoomCode, roomLink } from "./roomCode";

export {
  WEBRTC_NOT_IMPLEMENTED,
  createLoopbackTransport,
  createRelayTransport,
  createWebRtcTransport,
  isLoopbackSupported,
  isRelaySupported,
} from "./transport";
export type { ChannelLike, EventSourceLike, LoopbackDeps, RelayDeps } from "./transport";

export { DEFAULT_STT_LANGUAGE, STT_MODELS, SpeechToTextController } from "./speechToText";
export type {
  SttDeps,
  SttErrorCode,
  SttHandlers,
  SttLanguage,
  SttModel,
  SttSnapshot,
  SttStatus,
} from "./speechToText";
export { useSpeechToText } from "./useSpeechToText";
export type { UseSpeechToTextResult } from "./useSpeechToText";

export { CALL_PIPELINE, CALL_SIGN_MODEL_ID, stagesFor } from "./pipeline";
export type { PipelineDirection, PipelineStage, StageId, StageStatus } from "./pipeline";

export { useCallSession } from "./useCallSession";
export type { SendOptions, UseCallSessionOptions, UseCallSessionResult } from "./useCallSession";
