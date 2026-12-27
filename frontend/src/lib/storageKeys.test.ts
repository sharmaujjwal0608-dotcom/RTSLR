import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { VOSK_INDEXED_DB_NAME } from "@/features/call/stt/voskClient";
import { TRANSCRIPT_STORAGE_KEYS } from "@/features/language/sessionHistory";
import { LEARNING_STORAGE_KEYS, LEARNING_STORAGE_PREFIX } from "@/features/learning/progressStore";
import { RECOGNITION_STORAGE_NAMES } from "@/features/recognition/sampleStore";
import { INDEXED_DB_NAMES, LOCAL_STORAGE_KEYS, LOCAL_STORAGE_NAMESPACES, STORAGE_PREFIX, THEME_KEY } from "./storageKeys";
import { THEME_KEY as THEME_KEY_IN_USE } from "./theme";

/**
 * "Delete all my local data" can only promise to delete what it knows about
 * (package P-03). These tests fail when a storage name is used somewhere in
 * src without being listed in storageKeys.ts.
 */

const SRC = resolve(process.cwd(), "src");
const REGISTRY = join(SRC, "lib", "storageKeys.ts");

/** Every .ts and .tsx file under src, without the tests. */
function sourceFiles(dir: string = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Every quoted text that starts with the storage prefix, comments included. */
function storageNames(text: string): string[] {
  return [...text.matchAll(/["'`](rtslr\.[^"'`]*)["'`]/g)].map((match) => match[1]);
}

describe("storage names", () => {
  it("finds a quoted storage name in source text", () => {
    expect(storageNames('const KEY = "rtslr.new.thing";')).toEqual(["rtslr.new.thing"]);
    expect(storageNames("save(`rtslr.studio.${name}`)")).toEqual(["rtslr.studio.${name}"]);
    expect(storageNames('import "./rtslr-home.css"; const id = "rtslr-samples";')).toEqual([]);
  });

  it("lists every rtslr. name that src uses", () => {
    const files = sourceFiles();
    // A wrong folder would find nothing and pass: make sure the real tree was read.
    expect(files).toContain(REGISTRY);
    expect(files).toContain(join(SRC, "components", "studio", "StudioClient.tsx"));

    const listed = new Set([...LOCAL_STORAGE_KEYS, ...LOCAL_STORAGE_NAMESPACES]);
    const unlisted = files
      .filter((file) => file !== REGISTRY)
      .flatMap((file) =>
        storageNames(readFileSync(file, "utf8"))
          .filter((name) => !listed.has(name))
          .map((name) => `${relative(SRC, file)}: "${name}" is not listed in lib/storageKeys.ts`),
      );
    expect(unlisted).toEqual([]);
  });

  it("keeps every key under the prefix, once", () => {
    for (const key of LOCAL_STORAGE_KEYS) expect(key.startsWith(STORAGE_PREFIX)).toBe(true);
    for (const space of LOCAL_STORAGE_NAMESPACES) expect(space.startsWith(STORAGE_PREFIX)).toBe(true);
    expect(new Set(LOCAL_STORAGE_KEYS).size).toBe(LOCAL_STORAGE_KEYS.length);
    expect(new Set(INDEXED_DB_NAMES).size).toBe(INDEXED_DB_NAMES.length);
  });

  it("agrees with the names the features define", () => {
    expect(LOCAL_STORAGE_KEYS).toEqual(expect.arrayContaining(Object.values(TRANSCRIPT_STORAGE_KEYS)));
    expect(LOCAL_STORAGE_KEYS).toEqual(expect.arrayContaining(Object.values(LEARNING_STORAGE_KEYS)));
    expect(LOCAL_STORAGE_KEYS).toEqual(expect.arrayContaining([...RECOGNITION_STORAGE_NAMES.localStorageKeys]));
    expect(LOCAL_STORAGE_NAMESPACES).toContain(LEARNING_STORAGE_PREFIX);
    expect(THEME_KEY).toBe(THEME_KEY_IN_USE);

    expect(INDEXED_DB_NAMES).toEqual(expect.arrayContaining([...RECOGNITION_STORAGE_NAMES.indexedDbDatabases]));
    expect(INDEXED_DB_NAMES).toContain(VOSK_INDEXED_DB_NAME);
    // The delete routine does not look in these places. If a feature starts to
    // use one, teach lib/storedData.ts to clear it before changing this test.
    expect(RECOGNITION_STORAGE_NAMES.sessionStorageKeys).toEqual([]);
    expect(RECOGNITION_STORAGE_NAMES.cacheStorageNames).toEqual([]);
  });

  it("stays free of imports, so no page downloads feature code for a key name", () => {
    expect(readFileSync(REGISTRY, "utf8")).not.toMatch(/^\s*(import|export\s.*\bfrom)\b|\brequire\(/m);
    const wipe = readFileSync(join(SRC, "lib", "storedData.ts"), "utf8");
    expect([...wipe.matchAll(/\bfrom\s+"([^"]+)"/g)].map((match) => match[1])).toEqual(["./storageKeys"]);
    expect(wipe).not.toMatch(/\bimport\(/);
  });
});
