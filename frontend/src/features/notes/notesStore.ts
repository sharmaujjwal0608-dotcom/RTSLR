/**
 * My space: notes a person signs or types for themself, kept in books.
 *
 * Privacy contract (docs/SECURITY_PRIVACY.md, section 8):
 *  - Text only. No picture, video or hand point is stored.
 *  - Kept in this browser (IndexedDB `rtslr-notes`) and never sent anywhere.
 *  - Nothing is written before the person writes something: an empty note lives in memory only.
 *  - When IndexedDB is missing or refuses to open (private windows, blocked storage) the store works in memory and
 *    says so: `persistent` is false.
 *  - Records are checked on the way back in. One that cannot be read is counted, left as it is and never overwritten.
 *
 * Every change is written at once. A change made while a write is under way is written right after it, so the last
 * text always wins and a fast typist does not queue up hundreds of writes.
 */

export const NOTES_DB_NAME = "rtslr-notes";
export const NOTES_DB_VERSION = 1;
const RECORD_VERSION = 1;

export const BOOK_NAME_MAX = 40;
export const NOTE_TITLE_MAX = 120;
export const NOTE_TEXT_MAX = 100_000;

export const BOOK_COVERS = ["teal", "clay", "iris", "sky", "leaf", "sun"] as const;
export type BookCover = (typeof BOOK_COVERS)[number];

/** The book that is always there. Its name is "" until the person gives it one; the page then shows a translated name. */
export const FIRST_BOOK_ID = "first";

export type NoteBook = { id: string; name: string; cover: BookCover; createdAt: number };
export type Note = { id: string; bookId: string; title: string; text: string; createdAt: number; updatedAt: number };

export type NotesError =
  /** The browser has no room left. */
  | "full"
  | "failed";

export type NotesState = {
  status: "loading" | "ready";
  /** True when notes survive closing the browser. */
  persistent: boolean;
  /** The first book, then the others, oldest first. */
  books: readonly NoteBook[];
  /** Newest change first. */
  notes: readonly Note[];
  /** Something is not written yet. */
  saving: boolean;
  /** Why the last write did not work. The notes are still on the screen; the next change tries again. */
  error: NotesError | null;
  /** Stored records that could not be read. */
  unreadable: number;
};

type StoreName = "books" | "notes";
export type NotesChange = { store: StoreName; id: string; record: object | null };

export interface NotesBackend {
  readonly persistent: boolean;
  load(): Promise<{ books: unknown[]; notes: unknown[] }>;
  /** All changes or none. A `null` record deletes. */
  write(changes: readonly NotesChange[]): Promise<void>;
  clear(): Promise<void>;
  close(): void;
}

/* ------------------------------------------------------------------ Reading back */

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const isId = (value: unknown): value is string => isText(value, 80) && value !== "";

export function parseBook(value: unknown): NoteBook | null {
  if (!isRecord(value) || value.v !== RECORD_VERSION) return null;
  const { id, name, cover, createdAt } = value;
  if (!isId(id) || !isText(name, BOOK_NAME_MAX) || !isTime(createdAt)) return null;
  return { id, name, cover: BOOK_COVERS.find((one) => one === cover) ?? BOOK_COVERS[0], createdAt };
}

export function parseNote(value: unknown): Note | null {
  if (!isRecord(value) || value.v !== RECORD_VERSION) return null;
  const { id, bookId, title, text, createdAt, updatedAt } = value;
  if (!isId(id) || !isId(bookId) || !isText(title, NOTE_TITLE_MAX) || !isText(text, NOTE_TEXT_MAX)) return null;
  if (!isTime(createdAt) || !isTime(updatedAt)) return null;
  return { id, bookId, title, text, createdAt, updatedAt };
}

/* ------------------------------------------------------------------ Where it is kept */

export class MemoryNotesBackend implements NotesBackend {
  readonly persistent: boolean = false;
  readonly stored: Record<StoreName, Map<string, object>> = { books: new Map(), notes: new Map() };

  async load() {
    return { books: [...this.stored.books.values()], notes: [...this.stored.notes.values()] };
  }
  async write(changes: readonly NotesChange[]) {
    for (const { store, id, record } of changes) {
      if (record) this.stored[store].set(id, record);
      else this.stored[store].delete(id);
    }
  }
  async clear() {
    this.stored.books.clear();
    this.stored.notes.clear();
  }
  close() {}
}

const done = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    // A failed request ends in an abort too, and only then `tx.error` says why (for example that the disk is full).
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });

class IndexedDbNotesBackend implements NotesBackend {
  readonly persistent = true;
  private constructor(private db: IDBDatabase | null) {}

  static open(factory: IDBFactory): Promise<IndexedDbNotesBackend> {
    return new Promise((resolve, reject) => {
      const request = factory.open(NOTES_DB_NAME, NOTES_DB_VERSION);
      request.onupgradeneeded = () => {
        for (const name of ["books", "notes"] satisfies StoreName[]) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: "id" });
        }
      };
      request.onblocked = () => reject(new Error("IndexedDB open was blocked by another tab"));
      request.onerror = () => reject(request.error ?? new Error("IndexedDB could not be opened"));
      request.onsuccess = () => {
        const backend = new IndexedDbNotesBackend(request.result);
        // Lets "Delete my data" in another tab delete the database.
        request.result.onversionchange = () => backend.close();
        resolve(backend);
      };
    });
  }

  private transaction(mode: IDBTransactionMode): IDBTransaction {
    if (!this.db) throw new Error("The notes database is closed");
    return this.db.transaction(["books", "notes"], mode);
  }
  async load() {
    const tx = this.transaction("readonly");
    const [books, notes] = await Promise.all([answer<unknown[]>(tx.objectStore("books").getAll()), answer<unknown[]>(tx.objectStore("notes").getAll())]);
    return { books, notes };
  }
  async write(changes: readonly NotesChange[]) {
    const tx = this.transaction("readwrite");
    for (const { store, id, record } of changes) {
      if (record) tx.objectStore(store).put(record);
      else tx.objectStore(store).delete(id);
    }
    await done(tx);
  }
  async clear() {
    const tx = this.transaction("readwrite");
    tx.objectStore("books").clear();
    tx.objectStore("notes").clear();
    await done(tx);
  }
  close() {
    this.db?.close();
    this.db = null;
  }
}

/** IndexedDB when it works, memory otherwise. Never throws. */
async function openBackend(): Promise<NotesBackend> {
  try {
    // Reading `indexedDB` itself can throw when the browser blocks storage.
    const factory = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
    if (!factory) return new MemoryNotesBackend();
    return await IndexedDbNotesBackend.open(factory);
  } catch {
    return new MemoryNotesBackend();
  }
}

/* ------------------------------------------------------------------ The store */

const newId = (): string =>
  typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `n-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e12).toString(36)}`;

const firstBook = (): NoteBook => ({ id: FIRST_BOOK_ID, name: "", cover: BOOK_COVERS[0], createdAt: 0 });
export const isEmptyNote = (note: Pick<Note, "title" | "text">): boolean => !note.title.trim() && !note.text.trim();

const inOrder = (notes: readonly Note[]) => [...notes].sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt);
function withFirstBook(books: readonly NoteBook[]): NoteBook[] {
  const first = books.find((book) => book.id === FIRST_BOOK_ID) ?? firstBook();
  return [first, ...books.filter((book) => book !== first).sort((a, b) => a.createdAt - b.createdAt)];
}

const LOADING: NotesState = { status: "loading", persistent: false, books: [firstBook()], notes: [], saving: false, error: null, unreadable: 0 };

export class NotesStore {
  private state: NotesState = LOADING;
  private backend: NotesBackend | null;
  private loading: Promise<void> | null = null;
  private writing: Promise<void> | null = null;
  private readonly waiting = new Map<string, NotesChange>();
  private readonly listeners = new Set<() => void>();
  private askedToKeep = false;

  constructor(
    backend?: NotesBackend,
    private readonly now: () => number = Date.now,
  ) {
    this.backend = backend ?? null;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  readonly getState = (): NotesState => this.state;
  /** What the server draws, and the browser while it takes the page over. */
  readonly getServerState = (): NotesState => LOADING;

  private set(patch: Partial<NotesState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  /** Reads what is stored. Calling it again reads it anew, for notes written in another tab. */
  readonly load = (): Promise<void> => {
    this.loading ??= this.read().finally(() => {
      this.loading = null;
    });
    return this.loading;
  };

  private async read(): Promise<void> {
    this.backend ??= await openBackend();
    const { persistent } = this.backend;
    const before = this.state;
    try {
      const raw = await this.backend.load();
      // The person wrote something meanwhile, or the last write did not work: what is on the screen is newer.
      if (this.waiting.size > 0 || this.writing || (this.state.status === "ready" && this.state !== before)) return;
      const books = raw.books.map(parseBook);
      // A note can outlive its book when another window deleted the book meanwhile.
      const inKnownBook = (note: Note | null) => note && !books.some((book) => book?.id === note.bookId) ? { ...note, bookId: FIRST_BOOK_ID } : note;
      const notes = raw.notes.map(parseNote).map(inKnownBook);
      const stored = notes.filter((note) => note !== null);
      // A note without a word in it, new or emptied again, must not vanish while it is open.
      const empty = this.state.notes.filter((note) => isEmptyNote(note) && !stored.some((one) => one.id === note.id && !isEmptyNote(one)));
      this.set({
        status: "ready",
        persistent,
        books: withFirstBook(books.filter((book) => book !== null)),
        notes: inOrder([...empty, ...stored.filter((note) => !isEmptyNote(note))]),
        unreadable: [...books, ...notes].filter((one) => one === null).length,
      });
    } catch {
      this.set({ status: "ready", persistent, error: "failed" });
    }
  }

  /* ---------------------------------------------------------------- Books */

  addBook(name: string, cover: BookCover): NoteBook | null {
    const clean = name.trim().slice(0, BOOK_NAME_MAX);
    if (!clean) return null;
    const book: NoteBook = { id: newId(), name: clean, cover, createdAt: this.now() };
    this.set({ books: withFirstBook([...this.state.books, book]) });
    this.put("books", book);
    return book;
  }

  changeBook(id: string, patch: Partial<Pick<NoteBook, "name" | "cover">>): void {
    const old = this.state.books.find((book) => book.id === id);
    const name = patch.name === undefined ? old?.name : patch.name.trim().slice(0, BOOK_NAME_MAX);
    if (!old || (!name && name !== old.name)) return;
    const book: NoteBook = { ...old, ...patch, name: name ?? "" };
    this.set({ books: this.state.books.map((one) => (one.id === id ? book : one)) });
    this.put("books", book);
  }

  /** Deletes the book. Its notes are not deleted: they move to the first book. */
  removeBook(id: string): void {
    if (id === FIRST_BOOK_ID || !this.state.books.some((book) => book.id === id)) return;
    const moved = this.state.notes.filter((note) => note.bookId === id).map((note) => ({ ...note, bookId: FIRST_BOOK_ID }));
    this.set({
      books: this.state.books.filter((book) => book.id !== id),
      notes: this.state.notes.map((note) => moved.find((one) => one.id === note.id) ?? note),
    });
    for (const note of moved) if (!isEmptyNote(note)) this.queue({ store: "notes", id: note.id, record: { v: RECORD_VERSION, ...note } });
    this.queue({ store: "books", id, record: null });
    this.flush();
  }

  /* ---------------------------------------------------------------- Notes */

  /** A new, empty note. It is written once it has a word in it. */
  addNote(bookId: string): Note {
    const at = this.now();
    const book = this.state.books.some((one) => one.id === bookId) ? bookId : FIRST_BOOK_ID;
    const note: Note = { id: newId(), bookId: book, title: "", text: "", createdAt: at, updatedAt: at };
    this.set({ notes: inOrder([note, ...this.state.notes]) });
    return note;
  }

  changeNote(id: string, patch: Partial<Pick<Note, "title" | "text" | "bookId">>): void {
    const old = this.state.notes.find((note) => note.id === id);
    if (!old) return;
    const next: Note = {
      ...old,
      bookId: patch.bookId ?? old.bookId,
      title: (patch.title ?? old.title).slice(0, NOTE_TITLE_MAX),
      text: (patch.text ?? old.text).slice(0, NOTE_TEXT_MAX),
    };
    const written = next.title !== old.title || next.text !== old.text;
    if (!written && next.bookId === old.bookId) return;
    // Moving a note to another book is not a change to what it says.
    if (written) next.updatedAt = this.now();
    this.set({ notes: inOrder(this.state.notes.map((note) => (note.id === id ? next : note))) });
    if (!isEmptyNote(next) || !isEmptyNote(old)) this.put("notes", next);
  }

  removeNote(id: string): void {
    if (!this.state.notes.some((note) => note.id === id)) return;
    this.set({ notes: this.state.notes.filter((note) => note.id !== id) });
    this.queue({ store: "notes", id, record: null });
    this.flush();
  }

  /** Call when no note is open: notes without a word in them go away by themselves. */
  removeEmpty(): void {
    for (const note of this.state.notes) if (isEmptyNote(note)) this.removeNote(note.id);
  }

  /* ---------------------------------------------------------------- Writing */

  private put(store: StoreName, record: NoteBook | Note): void {
    this.queue({ store, id: record.id, record: { v: RECORD_VERSION, ...record } });
    this.flush();
  }

  private queue(change: NotesChange): void {
    const key = `${change.store}/${change.id}`;
    this.waiting.delete(key); // the newest change of one record goes last
    this.waiting.set(key, change);
  }

  private flush(): void {
    this.set({ saving: true });
    this.writing ??= this.writeAll().finally(() => {
      this.writing = null;
    });
  }

  private async writeAll(): Promise<void> {
    try {
      this.backend ??= await openBackend();
      while (this.waiting.size > 0) {
        const batch = [...this.waiting];
        this.waiting.clear();
        try {
          await this.backend.write(batch.map(([, change]) => change));
        } catch (error) {
          // Keep them for the next try, except what was changed again meanwhile.
          for (const [key, change] of batch) if (!this.waiting.has(key)) this.waiting.set(key, change);
          throw error;
        }
      }
      this.set({ saving: false, error: null });
      this.askToKeep();
    } catch (error) {
      this.set({ saving: false, error: (error as { name?: string } | null)?.name === "QuotaExceededError" ? "full" : "failed" });
    }
  }

  /** Asks the browser not to clear the notes by itself when the disk gets full. */
  private askToKeep(): void {
    if (this.askedToKeep || !this.backend?.persistent) return;
    this.askedToKeep = true;
    void globalThis.navigator?.storage?.persist?.().catch(() => false);
  }

  /** Resolves when everything is written, or could not be. */
  async settled(): Promise<void> {
    await this.loading;
    await this.writing;
  }

  /** For "Delete my data": empties the store and lets go of the database. */
  async clearAll(): Promise<void> {
    await this.settled();
    this.waiting.clear();
    this.set({ ...LOADING, status: "ready", persistent: this.state.persistent });
    this.backend ??= await openBackend();
    try {
      await this.backend.clear();
    } finally {
      this.backend.close();
      this.backend = null;
    }
  }
}

let shared: NotesStore | null = null;
export const getNotesStore = (): NotesStore => (shared ??= new NotesStore());
