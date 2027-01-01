/**
 * A copy of the notes as ordinary text files on the person's computer: one folder for every book, one file for every
 * note. The browser asks which folder to use. Browsers that cannot write to a folder get one file to download.
 */
import type { Note, NoteBook } from "./notesStore";

export type CopyBook = { name: string; notes: readonly Note[] };
export type CopyResult = { ok: true; files: number; place: "folder" | "download" } | { ok: false; reason: "cancelled" | "failed" };

/** The part of the File System Access API used here. Chrome and Edge have it; TypeScript does not know it yet. */
type FileHandle = { createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }> };
type FolderHandle = {
  getDirectoryHandle(name: string, options: { create: true }): Promise<FolderHandle>;
  getFileHandle(name: string, options: { create: true }): Promise<FileHandle>;
};
type FolderPicker = (options: { id: string; mode: "readwrite" }) => Promise<FolderHandle>;

const folderPicker = (): FolderPicker | null => {
  const picker = (window as unknown as { showDirectoryPicker?: FolderPicker }).showDirectoryPicker;
  return typeof picker === "function" ? picker.bind(window) : null;
};

/** A name Windows, macOS and Linux all accept. */
export function fileName(name: string, fallback: string): string {
  const clean = name
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .replace(/[. ]+$/, "");
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(clean) ? fallback : clean;
}

/** `name`, or `name (2)` and so on when it is taken. File names that differ only in case are the same on Windows. */
function unused(name: string, taken: Set<string>): string {
  let free = name;
  for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${name} (${n})`;
  taken.add(free.toLowerCase());
  return free;
}

const day = (time: number) => {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
};

const NAME_LENGTH = 60;

/** The title, or the start of the text in whole words, with "…" when its line goes on. */
export function noteName(note: Pick<Note, "title" | "text">): string {
  const line = note.title.trim() || note.text.trim().split("\n")[0].trim();
  if (note.title.trim() || line.length <= NAME_LENGTH) return line;
  const start = line.slice(0, NAME_LENGTH + 1);
  const lastSpace = start.lastIndexOf(" ");
  return `${start.slice(0, lastSpace > 0 ? lastSpace : NAME_LENGTH).trim()}…`;
}

export const noteAsText = (note: Note): string => [note.title.trim(), note.text.trim()].filter(Boolean).join("\n\n") + "\n";

/** Every file of the copy: its folder, its name and what is in it. */
export function copyFiles(books: readonly CopyBook[]): { folder: string; name: string; text: string }[] {
  const folders = new Set<string>();
  return books
    .filter((book) => book.notes.length > 0)
    .flatMap((book) => {
      const folder = unused(fileName(book.name, "Book"), folders);
      const names = new Set<string>();
      return book.notes.map((note) => ({
        folder,
        name: `${unused(`${day(note.createdAt)} ${fileName(noteName(note).replace(/…$/, ""), "Note")}`, names)}.txt`,
        text: noteAsText(note),
      }));
    });
}

export function download(text: string, name: string): boolean {
  try {
    // The mark at the start makes older Windows programs read Hindi correctly.
    const url = URL.createObjectURL(new Blob(["\ufeff", text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}

/** Call from a press on a button: the browser only then shows its folder window. */
export async function saveCopy(books: readonly CopyBook[]): Promise<CopyResult> {
  const files = copyFiles(books);
  const pick = folderPicker();
  if (!pick) {
    const all = books.filter((book) => book.notes.length > 0).map((book) => `# ${book.name}\n\n${book.notes.map(noteAsText).join("\n---\n\n")}`);
    return download(all.join("\n\n"), `My space ${day(Date.now())}.txt`) ? { ok: true, files: 1, place: "download" } : { ok: false, reason: "failed" };
  }
  try {
    const root = await (await pick({ id: "rtslr-my-space", mode: "readwrite" })).getDirectoryHandle("My space", { create: true });
    for (const file of files) {
      const folder = await root.getDirectoryHandle(file.folder, { create: true });
      const stream = await (await folder.getFileHandle(file.name, { create: true })).createWritable();
      await stream.write(`\ufeff${file.text}`);
      await stream.close();
    }
    return { ok: true, files: files.length, place: "folder" };
  } catch (error) {
    return { ok: false, reason: (error as { name?: string } | null)?.name === "AbortError" ? "cancelled" : "failed" };
  }
}

/** The books with the notes in them, as `saveCopy` wants them. */
export const booksWithNotes = (books: readonly NoteBook[], notes: readonly Note[], nameOf: (book: NoteBook) => string): CopyBook[] =>
  books.map((book) => ({ name: nameOf(book), notes: notes.filter((note) => note.bookId === book.id) }));
