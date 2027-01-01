/**
 * Deletes what RTSLR has stored in this browser (docs/SECURITY_PRIVACY.md,
 * LOC-06). It imports only the list of names, so it is small enough to ship
 * with the footer and it works without a network connection.
 *
 * ./localData.ts adds the step that empties the stores open in the page.
 */
import { INDEXED_DB_NAMES, LOCAL_STORAGE_KEYS, STORAGE_PREFIX } from "./storageKeys";

export type DeleteReport = {
  /** Keys removed from localStorage and sessionStorage. */
  keys: number;
  /** IndexedDB databases deleted. */
  databases: string[];
  errors: string[];
};

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Removes the listed keys, then every other key under the prefix: one left by
 * an older version, or one that nobody added to the list.
 */
function removeKeys(storage: Storage): number {
  const keys = new Set(LOCAL_STORAGE_KEYS);
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) keys.add(key);
  }
  let removed = 0;
  for (const key of keys) {
    if (storage.getItem(key) !== null) removed++;
    storage.removeItem(key);
  }
  return removed;
}

/** "blocked": a tab or a worker still has the database open. */
function deleteDatabase(name: string): Promise<"deleted" | "blocked" | "unavailable"> {
  return new Promise((resolve) => {
    try {
      // Reading `indexedDB` itself can throw when the browser blocks storage.
      const factory: IDBFactory | undefined = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
      if (!factory) return resolve("unavailable");
      const request = factory.deleteDatabase(name);
      request.onsuccess = () => resolve("deleted");
      request.onerror = () => resolve("unavailable");
      request.onblocked = () => resolve("blocked");
    } catch {
      resolve("unavailable");
    }
  });
}

export async function deleteStoredData(): Promise<DeleteReport> {
  const report: DeleteReport = { keys: 0, databases: [], errors: [] };
  // Reading `window.localStorage` itself throws when the browser blocks storage.
  for (const area of ["localStorage", "sessionStorage"] as const) {
    try {
      report.keys += removeKeys(window[area]);
    } catch (error) {
      report.errors.push(`${area}: ${message(error)}`);
    }
  }
  for (const name of INDEXED_DB_NAMES) {
    const result = await deleteDatabase(name);
    if (result === "deleted") report.databases.push(name);
    else if (result === "blocked") report.errors.push(`${name} is still open. Close other RTSLR tabs and try again.`);
  }
  return report;
}
