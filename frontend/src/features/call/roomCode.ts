/**
 * Room codes. The code is the only key to a conversation, so people never make
 * one up: the page generates it. 14 characters out of 31 give about 69 bits,
 * far beyond guessing through a web server.
 */

/** No i, l, o, 0 or 1: they are easily mixed up when a code is read aloud. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const GROUPS = [4, 5, 5] as const;
const ROOM_CODE = new RegExp(`^${GROUPS.map((n) => `[${ALPHABET}]{${n}}`).join("-")}$`);

export function isRoomCode(value: unknown): value is string {
  return typeof value === "string" && ROOM_CODE.test(value);
}

export function createRoomCode(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  // Bytes at or above this limit are skipped, so every character is equally likely.
  const limit = 256 - (256 % ALPHABET.length);
  const size = GROUPS.reduce((sum, n) => sum + n, 0);
  let picked = "";
  while (picked.length < size) {
    for (const byte of random(new Uint8Array(size * 2))) {
      if (byte < limit && picked.length < size) picked += ALPHABET[byte % ALPHABET.length];
    }
  }
  let at = 0;
  return GROUPS.map((n) => picked.slice(at, (at += n))).join("-");
}

const HASH_KEY = "room";

/**
 * Link that opens the call page with the code filled in. The code sits after
 * the "#", which browsers do not send to any server, so it stays out of access
 * logs and out of the address other sites see.
 */
export function roomLink(origin: string, code: string): string {
  return `${origin}/call#${HASH_KEY}=${code}`;
}

/** Reads a code from what a person typed or pasted: a code, a link, or a link's "#..." part. Null when there is none. */
export function readRoomCode(input: string): string | null {
  const text = input.trim().toLowerCase();
  const hash = text.lastIndexOf("#");
  const candidate = hash === -1 ? text : (new URLSearchParams(text.slice(hash + 1)).get(HASH_KEY) ?? "");
  const letters = candidate.replace(/[\s-]/g, "");
  let at = 0;
  const code = GROUPS.map((n) => letters.slice(at, (at += n))).join("-");
  return letters.length === at && isRoomCode(code) ? code : null;
}
