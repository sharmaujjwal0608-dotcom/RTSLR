import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyProgress, progressStore } from "@/features/learning/progressStore";
import { getSampleStore } from "@/features/recognition/sampleStore";
import { getNotesStore } from "@/features/notes";
import { deleteAllLocalData } from "./localData";
import { INDEXED_DB_NAMES, LOCAL_STORAGE_KEYS, STORAGE_PREFIX } from "./storageKeys";
import { deleteStoredData } from "./storedData";

/**
 * "Delete all my local data" (package P-03): nothing under the "rtslr." prefix
 * is left, and nothing that belongs to another site's code is touched.
 */

type Outcome = "deleted" | "blocked" | "failed";

/** An IndexedDB that only knows how to delete, and notes what it was asked. */
function fakeIndexedDb(outcomes: Record<string, Outcome> = {}): string[] {
  const asked: string[] = [];
  vi.stubGlobal("indexedDB", {
    deleteDatabase(name: string) {
      asked.push(name);
      const request: { onsuccess?: () => void; onerror?: () => void; onblocked?: () => void } = {};
      queueMicrotask(() => {
        const outcome = outcomes[name] ?? "deleted";
        if (outcome === "blocked") request.onblocked?.();
        else if (outcome === "failed") request.onerror?.();
        else request.onsuccess?.();
      });
      return request;
    },
  });
  return asked;
}

const keysUnderPrefix = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? "").filter((key) => key.startsWith(STORAGE_PREFIX));

/** Every listed key, one that nobody listed, and one that is not ours. */
function seed() {
  for (const key of LOCAL_STORAGE_KEYS) window.localStorage.setItem(key, "1");
  window.localStorage.setItem("rtslr.future.unlisted", "1");
  window.localStorage.setItem("other-site.setting", "keep");
  window.sessionStorage.setItem("rtslr.session.unlisted", "1");
  window.sessionStorage.setItem("other-site.session", "keep");
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("deleteStoredData", () => {
  it("leaves no rtslr. key, listed or not, and keeps other keys", async () => {
    fakeIndexedDb();
    seed();
    const report = await deleteStoredData();

    expect(keysUnderPrefix(window.localStorage)).toEqual([]);
    expect(keysUnderPrefix(window.sessionStorage)).toEqual([]);
    expect(window.localStorage.getItem("other-site.setting")).toBe("keep");
    expect(window.sessionStorage.getItem("other-site.session")).toBe("keep");
    expect(report.keys).toBe(LOCAL_STORAGE_KEYS.length + 2);
    expect(report.errors).toEqual([]);
  });

  it("deletes every listed database, the speech model included", async () => {
    const asked = fakeIndexedDb();
    const report = await deleteStoredData();

    expect(asked).toEqual([...INDEXED_DB_NAMES]);
    expect(asked).toContain("rtslr-samples");
    expect(asked).toContain("/vosk");
    expect(report.databases).toEqual([...INDEXED_DB_NAMES]);
  });

  it("says which database is still open elsewhere and deletes the rest", async () => {
    fakeIndexedDb({ "/vosk": "blocked" });
    seed();
    const report = await deleteStoredData();

    expect(report.databases).toEqual(["rtslr-samples", "rtslr-notes"]);
    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]).toContain("/vosk");
    expect(keysUnderPrefix(window.localStorage)).toEqual([]);
  });

  it("still removes the keys in a browser without IndexedDB", async () => {
    vi.stubGlobal("indexedDB", undefined);
    seed();
    const report = await deleteStoredData();

    expect(keysUnderPrefix(window.localStorage)).toEqual([]);
    expect(report.databases).toEqual([]);
    expect(report.errors).toEqual([]);
  });
});

describe("deleteAllLocalData", () => {
  it("empties the open stores first, then leaves no rtslr. key", async () => {
    const asked = fakeIndexedDb();
    const samples = getSampleStore();
    const order: string[] = [];
    const clearAll = vi.spyOn(samples, "clearAll").mockImplementation(async () => void order.push("clear"));
    const close = vi.spyOn(samples, "close").mockImplementation(() => void order.push(`close before ${asked.length} deletions`));

    progressStore.toggleFavourite("hello");
    expect(window.localStorage.getItem("rtslr.learning.progress")).not.toBeNull();
    seed();
    const notes = getNotesStore();
    await notes.load();
    notes.changeNote(notes.addNote("first").id, { text: "private" });

    const report = await deleteAllLocalData();

    expect(notes.getState().notes).toEqual([]);
    expect(clearAll).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(order).toEqual(["clear", "close before 0 deletions"]);
    expect(progressStore.getSnapshot().state).toEqual(emptyProgress());
    expect(keysUnderPrefix(window.localStorage)).toEqual([]);
    expect(keysUnderPrefix(window.sessionStorage)).toEqual([]);
    expect(window.localStorage.getItem("other-site.setting")).toBe("keep");
    expect(report.databases).toEqual([...INDEXED_DB_NAMES]);
    expect(report.errors).toEqual([]);
  });

  it("still deletes what is stored when a store cannot be emptied", async () => {
    fakeIndexedDb();
    vi.spyOn(getSampleStore(), "clearAll").mockRejectedValue(new Error("storage failed"));
    seed();

    const report = await deleteAllLocalData();

    expect(report.errors).toEqual(["samples: storage failed"]);
    expect(keysUnderPrefix(window.localStorage)).toEqual([]);
    expect(report.databases).toEqual([...INDEXED_DB_NAMES]);
  });
});
