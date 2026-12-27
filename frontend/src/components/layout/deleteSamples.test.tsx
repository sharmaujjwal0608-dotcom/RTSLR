import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { DeleteLocalData } from "./DeleteLocalData";

/**
 * "Delete my data", from the press in the footer to the database: nothing is
 * stood in for except the browser's IndexedDB itself, which jsdom does not
 * have. The stand-in below keeps real records, so the test can look at what
 * is left of the samples a person recorded.
 */

type Row = { id: string };
type Database = { rows: Map<string, Row>; hasStore: boolean; open: Set<{ onversionchange: (() => void) | null }> };

function memoryIndexedDb() {
  const databases = new Map<string, Database>();
  const later = (run: () => void) => void queueMicrotask(run);

  const factory = {
    open(name: string) {
      const request: Record<string, unknown> = {};
      later(() => {
        let database = databases.get(name);
        const fresh = !database;
        if (!database) databases.set(name, (database = { rows: new Map(), hasStore: false, open: new Set() }));
        const data = database;
        const connection = {
          onversionchange: null as (() => void) | null,
          objectStoreNames: { contains: () => data.hasStore },
          createObjectStore: () => void (data.hasStore = true),
          close: () => void data.open.delete(connection),
          transaction() {
            const tx: Record<string, unknown> = { error: null };
            const answer = (result?: unknown) => {
              const one: Record<string, unknown> = { result };
              later(() => (one.onsuccess as (() => void) | undefined)?.());
              return one;
            };
            tx.objectStore = () => ({
              getAll: () => answer([...data.rows.values()]),
              put: (row: Row) => answer(void data.rows.set(row.id, row)),
              delete: (id: string) => answer(void data.rows.delete(id)),
              clear: () => answer(void data.rows.clear()),
            });
            setTimeout(() => (tx.oncomplete as (() => void) | undefined)?.(), 0);
            return tx;
          },
        };
        data.open.add(connection);
        request.result = connection;
        if (fresh) (request.onupgradeneeded as (() => void) | undefined)?.();
        (request.onsuccess as (() => void) | undefined)?.();
      });
      return request;
    },
    deleteDatabase(name: string) {
      const request: Record<string, unknown> = {};
      later(() => {
        const database = databases.get(name);
        // As in a browser: every open connection is asked to close; one that does not blocks the delete.
        for (const connection of [...(database?.open ?? [])]) connection.onversionchange?.();
        if (database && database.open.size > 0) return (request.onblocked as (() => void) | undefined)?.();
        databases.delete(name);
        (request.onsuccess as (() => void) | undefined)?.();
      });
      return request;
    },
  };
  return { factory, databases };
}

const reload = vi.fn();

beforeEach(() => {
  // jsdom has the dialog element but not its methods.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  vi.resetModules();
  reload.mockReset();
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("really empties the samples in IndexedDB, also while the page has them open, and moves focus to the result", async () => {
  const { factory, databases } = memoryIndexedDb();
  vi.stubGlobal("indexedDB", factory);

  // A person recorded samples, and the page (the Studio) still has the store open.
  const { getSampleStore, SAMPLE_DB_NAME } = await import("@/features/recognition/sampleStore");
  const store = getSampleStore();
  await store.addSamples([
    { classId: "fs-A", label: "A", hands: 1, vector: new Float32Array(63).fill(0.25) },
    { classId: "fs-B", label: "B", hands: 1, vector: new Float32Array(63).fill(0.5) },
  ]);
  expect(store.persistent).toBe(true);
  expect(databases.get(SAMPLE_DB_NAME)!.rows.size).toBe(2);
  window.localStorage.setItem("rtslr.theme", "dark");

  vi.stubGlobal("location", { reload });
  render(<I18nProvider><DeleteLocalData /></I18nProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Delete my data" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete everything" }));
  const result = await screen.findByRole("status", {}, { timeout: 4000 });

  expect(result.textContent).toContain("Your data in this browser is deleted");
  // The database is gone, not just empty, and nothing kept it open.
  expect(databases.has(SAMPLE_DB_NAME)).toBe(false);
  expect(window.localStorage.length).toBe(0);
  // The button that was pressed is gone: focus is on the result, inside the dialog.
  expect(screen.queryByRole("button", { name: "Delete everything" })).toBeNull();
  expect(document.activeElement).not.toBe(document.body);
  expect(document.activeElement?.contains(result)).toBe(true);
  expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
});
