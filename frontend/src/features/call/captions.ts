/**
 * Caption log: pure functions, no React, no storage. Captions live in memory
 * for the length of the call and are gone when the page closes.
 */

import {
  MAX_CAPTIONS,
  MAX_CAPTION_LENGTH,
  MAX_ROOM_LENGTH,
  type CallMessage,
  type CallRole,
  type Caption,
  type CaptionSource,
} from "./types";

const ROLES: readonly CallRole[] = ["signer", "speaker"];
const SOURCES: readonly CaptionSource[] = ["sign", "speech", "typed"];

/** Collapses whitespace, trims and caps the length. Empty string when nothing is left. */
export function cleanCaptionText(input: string): string {
  return input.replace(/\s+/g, " ").trim().slice(0, MAX_CAPTION_LENGTH);
}

/** Room codes: letters, digits and dashes, lower case. Empty string when invalid. */
export function normalizeRoom(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, MAX_ROOM_LENGTH);
}

let counter = 0;
function nextId(now: number): string {
  counter = (counter + 1) % 1_000_000;
  return `${now.toString(36)}-${counter.toString(36)}`;
}

/** Builds a caption, or null when the text is empty after cleaning. */
export function createCaption(
  from: CallRole,
  source: CaptionSource,
  text: string,
  now: number = Date.now(),
  /** Reuse an id to replace an earlier caption (a signed message that is still growing). */
  id?: string,
): Caption | null {
  const clean = cleanCaptionText(text);
  if (!clean) return null;
  return { id: id ?? nextId(now), from, source, text: clean, sentAt: now };
}

/**
 * Appends a caption and keeps the newest MAX_CAPTIONS. A caption whose id is
 * already present replaces the earlier one in place, but only when it comes
 * from the same person: that is how a signed message grows letter by letter.
 */
export function appendCaption(log: readonly Caption[], caption: Caption): Caption[] {
  const index = log.findIndex((c) => c.id === caption.id);
  if (index !== -1) {
    if (log[index].from !== caption.from) return log as Caption[];
    const replaced = [...log];
    replaced[index] = caption;
    return replaced;
  }
  const next = [...log, caption];
  return next.length > MAX_CAPTIONS ? next.slice(next.length - MAX_CAPTIONS) : next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCaption(value: unknown): Caption | null {
  if (!isRecord(value)) return null;
  const { id, from, source, text, sentAt } = value;
  if (typeof id !== "string" || id.length === 0 || id.length > 64) return null;
  if (!ROLES.includes(from as CallRole)) return null;
  if (!SOURCES.includes(source as CaptionSource)) return null;
  if (typeof text !== "string") return null;
  if (typeof sentAt !== "number" || !Number.isFinite(sentAt)) return null;
  const clean = cleanCaptionText(text);
  if (!clean) return null;
  return { id, from: from as CallRole, source: source as CaptionSource, text: clean, sentAt };
}

/**
 * Validates anything received from the other side. Messages come from outside
 * this page, so nothing is trusted: unknown shapes return null and are dropped.
 */
export function parseCallMessage(value: unknown): CallMessage | null {
  if (!isRecord(value)) return null;
  if (value.type === "caption") {
    const caption = parseCaption(value.caption);
    return caption ? { type: "caption", caption } : null;
  }
  if (value.type === "hello" || value.type === "bye") {
    if (!ROLES.includes(value.role as CallRole)) return null;
    const role = value.role as CallRole;
    if (value.type === "bye") return { type: "bye", role };
    return value.ack === true ? { type: "hello", role, ack: true } : { type: "hello", role };
  }
  return null;
}

/**
 * Adds one recognised sign to the text the signer is building. A single
 * character (a fingerspelled letter or digit) joins the current word; a longer
 * label (a word-level sign) is set apart with spaces.
 */
export function appendSign(current: string, label: string): string {
  const sign = label.trim();
  if (!sign) return current;
  const next = sign.length === 1 ? current + sign : `${current.trimEnd()} ${sign} `.trimStart();
  return next.slice(0, MAX_CAPTION_LENGTH);
}

/** A pause this long between signs starts a new word. */
export const SIGN_WORD_GAP_MS = 5000;
/** A pause this long between signs starts a new message. */
export const SIGN_MESSAGE_GAP_MS = 12000;

/** The signed message being built: one caption that grows as signs are recognised. */
export type SigningState = { id: string | null; text: string; at: number };

export const EMPTY_SIGNING: SigningState = { id: null, text: "", at: 0 };

/**
 * Where the next recognised sign goes. Signs that follow each other closely
 * extend the current message; a short pause adds a space; a long pause (or no
 * message yet) starts a new one, signalled by `id: null`.
 */
export function nextSigning(state: SigningState, label: string, now: number): SigningState {
  const gap = now - state.at;
  const fresh = state.id === null || gap > SIGN_MESSAGE_GAP_MS;
  let base = fresh ? "" : state.text;
  if (!fresh && gap > SIGN_WORD_GAP_MS && base && !base.endsWith(" ")) base += " ";
  return { id: fresh ? null : state.id, text: appendSign(base, label), at: now };
}
