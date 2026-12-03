/**
 * Accessible Call: shared contracts.
 *
 * SKELETON. These types fix the shape of the feature so the real parts (an ISL
 * model, a network transport, speech-to-text) can be plugged in later without
 * touching the page. Nothing here trains or runs a model.
 */

/** Who the person on this device is in the call. */
export type CallRole = "signer" | "speaker";

/**
 * Where a caption's text came from. The interface must always show this, so a
 * typed line is never mistaken for a recognised sign or for recognised speech.
 * - sign:   committed by the ISL sign model (none exists yet).
 * - speech: produced by speech-to-text (not connected yet).
 * - typed:  typed by the person, or picked from the quick phrases.
 */
export type CaptionSource = "sign" | "speech" | "typed";

export type Caption = {
  id: string;
  /** Role of the person who produced it. */
  from: CallRole;
  source: CaptionSource;
  text: string;
  /** Sender's clock, milliseconds since the epoch. Display only. */
  sentAt: number;
};

/** The only message kinds the skeleton sends. Text only: never audio or video. */
export type CallMessage =
  | { type: "caption"; caption: Caption }
  /** `ack: true` marks the answer to someone else's hello. An ack is never answered. */
  | { type: "hello"; role: CallRole; ack?: boolean }
  | { type: "bye"; role: CallRole };

export type TransportStatus = "idle" | "connected" | "closed" | "unsupported";

/**
 * Carries CallMessages between the two people. The skeleton ships one
 * implementation (two tabs of the same browser). A WebRTC data channel plus a
 * signalling server is the planned real one.
 */
export interface CallTransport {
  readonly kind: "loopback" | "relay" | "webrtc";
  readonly status: TransportStatus;
  send(message: CallMessage): void;
  /** Returns an unsubscribe function. */
  onMessage(listener: (message: CallMessage) => void): () => void;
  close(): void;
}

export const MAX_CAPTION_LENGTH = 280;
export const MAX_CAPTIONS = 200;
export const MAX_ROOM_LENGTH = 32;
