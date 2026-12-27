import { describe, expect, it } from "vitest";
import { createRoomCode, isRoomCode, readRoomCode, roomLink } from "./roomCode";

describe("room codes", () => {
  it("generates long codes that differ and pass their own check", () => {
    const codes = Array.from({ length: 200 }, () => createRoomCode());
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(isRoomCode(code)).toBe(true);
    expect(codes[0]).toHaveLength(16);
  });

  it("uses every character of the alphabet equally: bytes that would favour some are skipped", () => {
    let call = 0;
    const code = createRoomCode((bytes) => bytes.fill(call++ === 0 ? 255 : 0));
    expect(code).toBe("aaaa-aaaaa-aaaaa");
  });

  it("refuses short, made-up and look-alike codes", () => {
    for (const bad of ["", "a", "family-1", "aaaa-aaaaa-aaaa", "aaaa-aaaaa-aaaa1", "AAAA-aaaaa-aaaaa", "aaaa-aaaaa-aaaaa\n", null, 5]) {
      expect(isRoomCode(bad)).toBe(false);
    }
  });

  it("reads a code from a link, from the page address and from loose typing", () => {
    const code = createRoomCode();
    const link = roomLink("https://example.test", code);
    expect(link.split("#")[0]).not.toContain(code);
    for (const input of [code, ` ${code.toUpperCase()} `, code.replace(/-/g, ""), code.replace(/-/g, " "), link, `#room=${code}`]) {
      expect(readRoomCode(input)).toBe(code);
    }
    for (const input of ["", "family-1", "#room=", "https://example.test/call", `${code}x`]) expect(readRoomCode(input)).toBeNull();
  });
});
