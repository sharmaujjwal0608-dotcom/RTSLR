import { afterEach, describe, expect, it, vi } from "vitest";
import { FIRST_BOOK_ID, MemoryNotesBackend, NOTE_TEXT_MAX, NOTES_DB_NAME, NotesStore, type Note, type NotesChange } from "./notesStore";
import { booksWithNotes, copyFiles, fileName, noteName, saveCopy } from "./saveCopy";
import { SPELL_GAP_MS, addSign } from "./signText";
import { INDEXED_DB_NAMES } from "@/lib/storageKeys";
import { deleteStoredData } from "@/lib/storedData";

/** A browser that keeps what it is given, and can be told to refuse. */
class Browser extends MemoryNotesBackend {
  override readonly persistent = true;
  refuse: string | null = null;
  writes: NotesChange[][] = [];
  hold: Promise<void> | null = null;
  override async write(changes: readonly NotesChange[]) {
    await this.hold;
    if (this.refuse) throw Object.assign(new Error("no"), { name: this.refuse });
    this.writes.push([...changes]);
    await super.write(changes);
  }
}

async function open(browser = new Browser()) {
  let time = 1000;
  const store = new NotesStore(browser, () => ++time);
  await store.load();
  return { browser, store, texts: () => store.getState().notes.map((note) => note.text) };
}

describe("the notes store", () => {
  it("opens with one book and no notes, and writes nothing by itself", async () => {
    const { browser, store } = await open();
    expect(store.getState()).toMatchObject({ status: "ready", persistent: true, notes: [], saving: false, error: null });
    expect(store.getState().books.map((book) => book.id)).toEqual([FIRST_BOOK_ID]);
    store.addNote(FIRST_BOOK_ID);
    await store.settled();
    expect(browser.writes).toEqual([]);
  });

  it("gives notes and books back after the browser was closed", async () => {
    const { browser, store } = await open();
    const school = store.addBook("  School ", "sky")!;
    const note = store.addNote(school.id);
    store.changeNote(note.id, { title: "Exam", text: "Maths was hard" });
    await store.settled();

    const again = await open(browser);
    expect(again.store.getState().books.map((book) => book.name)).toEqual(["", "School"]);
    expect(again.store.getState().notes).toEqual([expect.objectContaining({ bookId: school.id, title: "Exam", text: "Maths was hard" })]);
  });

  it("writes the last text, however fast it changes", async () => {
    const { browser, store } = await open();
    let release = () => {};
    browser.hold = new Promise((resolve) => (release = resolve));
    const note = store.addNote(FIRST_BOOK_ID);
    for (const text of ["I", "I a", "I am", "I am happy"]) store.changeNote(note.id, { text });
    expect(store.getState().saving).toBe(true);
    release();
    await store.settled();
    expect(store.getState().saving).toBe(false);
    expect(browser.writes.length).toBeLessThan(4);
    expect((browser.stored.notes.get(note.id) as Note).text).toBe("I am happy");
  });

  it("says so when a change was not saved, keeps it on the screen, and saves it with the next one", async () => {
    const { browser, store, texts } = await open();
    const note = store.addNote(FIRST_BOOK_ID);
    browser.refuse = "QuotaExceededError";
    store.changeNote(note.id, { text: "Too long" });
    await store.settled();
    expect(store.getState()).toMatchObject({ error: "full", saving: false });
    // Coming back to the tab reads the stored notes again: the one that is not stored must survive that.
    await store.load();
    expect(texts()).toEqual(["Too long"]);

    browser.refuse = null;
    const other = store.addNote(FIRST_BOOK_ID);
    store.changeNote(other.id, { text: "Short" });
    await store.settled();
    expect(store.getState().error).toBeNull();
    expect([...browser.stored.notes.values()].map((one) => (one as Note).text).sort()).toEqual(["Short", "Too long"]);
  });

  it("moves the notes of a deleted book to the first book", async () => {
    const { browser, store } = await open();
    const work = store.addBook("Work", "clay")!;
    const note = store.addNote(work.id);
    store.changeNote(note.id, { text: "Meeting" });
    store.removeBook(work.id);
    store.removeBook(FIRST_BOOK_ID); // the first book always stays
    await store.settled();
    const again = await open(browser);
    expect(again.store.getState().books).toHaveLength(1);
    expect(again.store.getState().notes).toEqual([expect.objectContaining({ text: "Meeting", bookId: FIRST_BOOK_ID })]);
  });

  it("deletes a note, and drops notes without a word in them", async () => {
    const { browser, store, texts } = await open();
    const [gone, kept, blank] = [1, 2, 3].map(() => store.addNote(FIRST_BOOK_ID));
    store.changeNote(gone.id, { text: "gone" });
    store.changeNote(kept.id, { text: "kept" });
    store.changeNote(blank.id, { text: "   " });
    store.removeNote(gone.id);
    store.removeEmpty();
    await store.settled();
    expect(texts()).toEqual(["kept"]);
    expect([...browser.stored.notes.keys()]).toEqual([kept.id]);
  });

  it("puts the note written last on top, and does not count a move to another book as writing", async () => {
    const { store, texts } = await open();
    const first = store.addNote(FIRST_BOOK_ID);
    store.changeNote(first.id, { text: "first" });
    const second = store.addNote(FIRST_BOOK_ID);
    store.changeNote(second.id, { text: "second" });
    store.changeNote(first.id, { bookId: store.addBook("Family", "sun")!.id });
    expect(texts()).toEqual(["second", "first"]);
    store.changeNote(first.id, { text: "first again" });
    expect(texts()).toEqual(["first again", "second"]);
  });

  it("counts records it cannot read and leaves them alone", async () => {
    const browser = new Browser();
    const good = { v: 1, id: "a", bookId: "lost-book", title: "", text: "good", createdAt: 1, updatedAt: 1 };
    browser.stored.notes.set("a", good);
    browser.stored.notes.set("b", { ...good, id: "b", v: 99 });
    browser.stored.notes.set("c", { ...good, id: "c", text: "x".repeat(NOTE_TEXT_MAX + 1) });
    const { store, texts } = await open(browser);
    expect(texts()).toEqual(["good"]);
    expect(store.getState().unreadable).toBe(2);
    expect(browser.stored.notes.size).toBe(3);
  });

  it("takes over what another window wrote, and keeps a note whose book was deleted there", async () => {
    const one = await open();
    const school = one.store.addBook("School", "sky")!;
    const note = one.store.addNote(school.id);
    one.store.changeNote(note.id, { text: "old" });
    await one.store.settled();
    const two = await open(one.browser);
    one.store.changeNote(note.id, { text: "new" });
    await one.store.settled();
    await two.store.load(); // the person comes back to the second window
    two.store.changeNote(note.id, { title: "Exam" });
    await two.store.settled();
    expect(one.browser.stored.notes.get(note.id)).toMatchObject({ title: "Exam", text: "new", bookId: school.id });

    one.browser.stored.books.delete(school.id);
    await two.store.load();
    expect(two.store.getState().notes).toEqual([expect.objectContaining({ text: "new", bookId: FIRST_BOOK_ID })]);
  });

  it("keeps an open note that was emptied again", async () => {
    const { store } = await open();
    const note = store.addNote(FIRST_BOOK_ID);
    store.changeNote(note.id, { text: "A" });
    store.changeNote(note.id, { text: "" });
    await store.settled();
    await store.load();
    expect(store.getState().notes.map((one) => one.id)).toEqual([note.id]);
  });

  it("opens in memory when the browser does not even let the page look at its storage", async () => {
    const before = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
    Object.defineProperty(globalThis, "indexedDB", { configurable: true, get: () => { throw new DOMException("blocked", "SecurityError"); } });
    try {
      const store = new NotesStore();
      await store.load();
      expect(store.getState()).toMatchObject({ status: "ready", persistent: false });
      expect((await deleteStoredData()).errors).toBeDefined();
    } finally {
      if (before) Object.defineProperty(globalThis, "indexedDB", before);
      else delete (globalThis as { indexedDB?: unknown }).indexedDB;
    }
  });

  it("works in memory, and says so, in a browser without storage", async () => {
    const store = new NotesStore(); // jsdom has no IndexedDB
    await store.load();
    expect(store.getState()).toMatchObject({ status: "ready", persistent: false });
  });

  it("is empty after “Delete my data”, and its database is on the list of what that deletes", async () => {
    const { browser, store } = await open();
    store.changeNote(store.addNote(FIRST_BOOK_ID).id, { text: "private" });
    store.addBook("Diary", "iris");
    await store.clearAll();
    expect(store.getState()).toMatchObject({ notes: [], books: [expect.objectContaining({ id: FIRST_BOOK_ID })] });
    expect(browser.stored.notes.size + browser.stored.books.size).toBe(0);
    expect(INDEXED_DB_NAMES).toContain(NOTES_DB_NAME);
  });
});

describe("signs as text", () => {
  const word = (label: string) => ({ label, isWord: true, gapMs: 1000 });
  const letter = (label: string, gapMs = 1000) => ({ label, isWord: false, gapMs });

  it("puts spaces around words and none inside a spelled word", () => {
    const text = [word("Hello"), word("I"), letter("R", Infinity), letter("I"), letter("A"), word("Good morning")].reduce(addSign, "");
    expect(text).toBe("Hello I RIA Good morning ");
  });

  it("starts a new word after a pause, and after typed text", () => {
    expect(addSign("RIA", letter("X", SPELL_GAP_MS + 1))).toBe("RIA X");
    expect(addSign("typed", letter("A", Infinity))).toBe("typed A");
    expect(addSign("new line\n", letter("A", Infinity))).toBe("new line\nA");
  });

  it("takes back letters that were part of the word sign", () => {
    expect(addSign("Hello VU", { ...word("Water"), strayLetters: 2 })).toBe("Hello Water ");
    expect(addSign("", { ...word("Water"), strayLetters: 3 })).toBe("Water ");
  });
});

describe("a copy on the computer", () => {
  const note = (text: string, title = "", bookId = "b"): Note => ({ id: text, bookId, title, text, createdAt: new Date(2027, 0, 1, 12).getTime(), updatedAt: 0 });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("gives every name a form that Windows accepts", () => {
    expect(fileName("Work: notes / 2027?", "Book")).toBe("Work notes 2027");
    expect(fileName("मेरे विचार", "Book")).toBe("मेरे विचार");
    for (const bad of ["", "...", "CON", "lpt1.txt", "???"]) expect(fileName(bad, "Book"), bad).toBe("Book");
  });

  it("names a note by its title, or by whole words from its first line", () => {
    const long = "I was happy today. My friend came home and we talked for hours.";
    expect(noteName({ title: " Exam ", text: long })).toBe("Exam");
    expect(noteName({ title: "", text: "Short line\nsecond line" })).toBe("Short line");
    expect(noteName({ title: "", text: long })).toBe("I was happy today. My friend came home and we talked for…");
    expect(noteName({ title: "", text: "x".repeat(80) })).toBe(`${"x".repeat(60)}…`);
    expect(copyFiles([{ name: "A", notes: [note(long)] }])[0].name).toBe("2027-01-01 I was happy today. My friend came home and we talked for.txt");
  });

  it("is one folder for a book and one file for a note, and no file replaces another", () => {
    const files = copyFiles([
      { name: "School", notes: [note("same"), note("SAME"), note("body", "Exam")] },
      { name: "school", notes: [note("x")] },
      { name: "Empty", notes: [] },
    ]);
    expect(files.map((file) => `${file.folder}/${file.name}`)).toEqual([
      "School/2027-01-01 same.txt",
      "School/2027-01-01 SAME (2).txt",
      "School/2027-01-01 Exam.txt",
      "school (2)/2027-01-01 x.txt",
    ]);
    expect(files[2].text).toBe("Exam\n\nbody\n");
  });

  it("is written into the folder the person chose", async () => {
    const written: Record<string, string> = {};
    const folder = (path: string): unknown => ({
      getDirectoryHandle: async (name: string) => folder(`${path}${name}/`),
      getFileHandle: async (name: string) => ({ createWritable: async () => ({ write: async (data: string) => void (written[path + name] = data), close: async () => {} }) }),
    });
    vi.stubGlobal("showDirectoryPicker", async () => folder(""));
    const books = booksWithNotes([{ id: "b", name: "Diary", cover: "teal", createdAt: 0 }], [note("hello")], (book) => book.name);
    expect(await saveCopy(books)).toEqual({ ok: true, files: 1, place: "folder" });
    expect(written).toEqual({ "My space/Diary/2027-01-01 hello.txt": "\ufeffhello\n" });
  });

  it("is not made when the person closes the folder window, and that is no error", async () => {
    vi.stubGlobal("showDirectoryPicker", async () => Promise.reject(Object.assign(new Error(), { name: "AbortError" })));
    expect(await saveCopy([{ name: "A", notes: [note("x")] }])).toEqual({ ok: false, reason: "cancelled" });
  });
});
