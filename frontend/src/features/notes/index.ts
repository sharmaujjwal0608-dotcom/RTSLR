/** The notes of My space (/my-space): what a person signs or types for themself. Kept in this browser; see notesStore.ts for the privacy contract. */
export {
  BOOK_COVERS,
  BOOK_NAME_MAX,
  FIRST_BOOK_ID,
  NOTE_TEXT_MAX,
  NOTE_TITLE_MAX,
  NOTES_DB_NAME,
  getNotesStore,
  isEmptyNote,
} from "./notesStore";
export type { BookCover, Note, NoteBook, NotesError, NotesState, NotesStore } from "./notesStore";
export { booksWithNotes, download, fileName, noteAsText, noteName, saveCopy } from "./saveCopy";
export type { CopyResult } from "./saveCopy";
export { SPELL_GAP_MS, addSign } from "./signText";
