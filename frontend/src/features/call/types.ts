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
  /**
   * Which connection sent it: a tag the relay stamps on every caption it
   * passes on. It is not the client id, which is a secret. A caption made on
   * this device has none, and that is how the screen knows it is "You". Only
   * a caption with the same sender can replace an earlier one.
   */
  sender?: string;
  /** Counts the versions of a growing caption, so one that arrives late does not undo a newer one. */
  seq?: number;
};

/** The only message kinds the skeleton sends. Text only: never audio or video. */
export type CallMessage =
  | { type: "caption"; caption: Caption }
  /** `ack: true` marks the answer to someone else's hello. An ack is never answered. */
  | { type: "hello"; role: CallRole; ack?: boolean }
  | { type: "bye"; role: CallRole };

/**
 * - connecting:   the first connection is being made.
 * - connected:    messages go through.
 * - reconnecting: the connection dropped and the browser is trying again.
 * - full:         the room (or the server) has no place left.
 * - closed:       the server closed the room (or `close()` was called here).
 * - failed:       the server refused, or the browser has given up.
 */
export type TransportStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "full"
  | "failed"
  | "closed"
  | "unsupported";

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
  /** Later status changes. Transports whose status never changes leave it out. */
  onStatus?(listener: (status: TransportStatus) => void): () => void;
  /** How many connections are open in the room, this one included. */
  onPeople?(listener: (people: number) => void): () => void;
  /** A message that did not reach the server. */
  onSendFailed?(listener: (message: CallMessage) => void): () => void;
  /** The connection was lost with this message on its way. It is kept, and sent when the connection is back. */
  onHeld?(listener: (message: CallMessage) => void): () => void;
  /** The server took a message and passed it to this many other people. Zero: nobody was there to read it. */
  onDelivered?(listener: (delivery: { message: CallMessage; delivered: number }) => void): () => void;
  close(): void;
}

export const MAX_CAPTION_LENGTH = 280;
export const MAX_CAPTIONS = 200;
export const MAX_ROOM_LENGTH = 32;
