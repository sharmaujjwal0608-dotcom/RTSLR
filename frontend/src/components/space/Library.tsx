"use client";

import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Button, ConfirmAction, Container, EmptyState, Heading, Input, PageHeader, showToast } from "@/components/ui";
import { formatMessage } from "@/features/language";
import { FIRST_BOOK_ID, booksWithNotes, isEmptyNote, noteName, saveCopy, type NoteBook, type NotesState, type NotesStore } from "@/features/notes";
import { useI18n, useMessages } from "@/i18n";
import { BookDialog } from "./BookDialog";
import { spaceMessages } from "./messages";

const ALL = "all";

/** The name a person sees: the first book has a translated one until they give it their own. */
export const useBookName = (): ((book: NoteBook) => string) => {
  const t = useMessages(spaceMessages);
  return (book) => book.name || t.firstBook;
};

export function Library({ state, store, notices, onOpen }: { state: NotesState; store: NotesStore; notices: ReactNode; onOpen: (noteId: string) => void }) {
  const t = useMessages(spaceMessages);
  const { locale } = useI18n();
  const nameOf = useBookName();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [chosen, setChosen] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  /** The book being edited, "new" for a new one, null while the dialog is closed. */
  const [editing, setEditing] = useState<NoteBook | "new" | null>(null);
  const [copying, setCopying] = useState(false);

  const ready = state.status === "ready";
  const notes = state.notes.filter((note) => !isEmptyNote(note));
  const book = state.books.find((one) => one.id === chosen) ?? null;
  const inBook = book ? notes.filter((note) => note.bookId === book.id) : notes;
  const words = query.trim().toLocaleLowerCase();
  const found = words ? inBook.filter((note) => `${note.title}\n${note.text}`.toLocaleLowerCase().includes(words)) : inBook;

  const dates = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { dateStyle: "medium", timeStyle: "short" });
  const counted = (count: number) => (count === 1 ? t.oneNote : formatMessage(t.manyNotes, { count }));

  const openNote = (event: MouseEvent, id: string) => {
    // A new tab, a new window or a download stays what the person asked for.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(id);
  };

  const copy = async () => {
    setCopying(true);
    const result = await saveCopy(booksWithNotes(state.books, notes, nameOf));
    setCopying(false);
    if (!result.ok) {
      if (result.reason === "failed") showToast({ tone: "danger", message: t.copyFailed });
      return;
    }
    const message = result.place === "download" ? t.copyDownload : result.files === 1 ? t.copyFolderOne : formatMessage(t.copyFolder, { count: result.files });
    showToast({ tone: "success", message });
  };

  const tile = (id: string, name: string, count: number, cover: string) => (
    <li key={id}>
      <button type="button" className="space-book" data-cover={cover} aria-pressed={(book?.id ?? ALL) === id} onClick={() => setChosen(id)}>
        <span className="space-book-name">{name}</span>
        <span className="text-caption">{counted(count)}</span>
      </button>
    </li>
  );

  return (
    <>
      <PageHeader
        variant="tool"
        title={t.title}
        lead={t.lead}
        actions={
          <>
            <Button variant="secondary" leadingIcon={<Download />} disabled={notes.length === 0} loading={copying} onClick={() => void copy()}>{t.saveCopy}</Button>
            <Button leadingIcon={<Plus />} disabled={!ready} onClick={() => onOpen(store.addNote(book?.id ?? FIRST_BOOK_ID).id)}>{t.newNote}</Button>
          </>
        }
      />
      <Container size="wide" className="flex flex-col gap-8 pb-8">
        {notices}

        <section aria-labelledby="space-books" className="flex flex-col gap-4">
          <Heading as="h2" size="h4" id="space-books">{t.books}</Heading>
          <ul className="space-shelf">
            {tile(ALL, t.allNotes, notes.length, ALL)}
            {state.books.map((one) => tile(one.id, nameOf(one), notes.filter((note) => note.bookId === one.id).length, one.cover))}
            <li>
              <button type="button" className="space-book" data-cover="new" disabled={!ready} onClick={() => setEditing("new")}>
                <Plus aria-hidden="true" className="size-6" />
                <span className="space-book-name">{t.newBook}</span>
              </button>
            </li>
          </ul>
        </section>

        <section aria-labelledby="space-notes" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 ref={headingRef} id="space-notes" tabIndex={-1} className="min-w-0 text-h3 break-words text-ink outline-none">{book ? nameOf(book) : t.allNotes}</h2>
            {book && (
              <div className="flex flex-wrap items-start gap-2">
                <Button variant="ghost" size="sm" leadingIcon={<Pencil />} onClick={() => setEditing(book)}>{t.editBook}</Button>
                {book.id !== FIRST_BOOK_ID && (
                  <ConfirmAction
                    key={book.id}
                    label={t.deleteBook}
                    title={t.deleteBookTitle}
                    description={formatMessage(t.deleteBookText, { book: nameOf(state.books[0]) })}
                    confirmLabel={t.deleteBook}
                    cancelLabel={t.cancel}
                    leadingIcon={<Trash2 />}
                    focusAfterConfirm={headingRef}
                    onConfirm={() => {
                      store.removeBook(book.id);
                      setChosen(ALL);
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {inBook.length > 0 && <Input type="search" label={t.search} value={query} onChange={(event) => setQuery(event.target.value)} className="max-w-md" />}

          {found.length > 0 ? (
            <ul className="space-notes">
              {found.map((note) => {
                const name = noteName(note);
                const rest = note.title.trim() ? note.text.trim() : note.text.trim().slice(name.replace(/…$/, "").length).trim();
                const home = state.books.find((one) => one.id === note.bookId) ?? state.books[0];
                return (
                  <li key={note.id} className="space-note-row" data-cover={home.cover}>
                    <a href={`?note=${encodeURIComponent(note.id)}`} onClick={(event) => openNote(event, note.id)}>
                      <span className="space-note-name">{name}</span>
                      {rest && <span className="space-note-rest">{rest}</span>}
                      <span className="text-caption text-muted">{[dates.format(note.updatedAt), book ? "" : nameOf(home)].filter(Boolean).join(" · ")}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            ready && <EmptyState compact title={words && inBook.length ? t.notFoundTitle : t.noneTitle}>{words && inBook.length ? t.notFoundText : t.noneText}</EmptyState>
          )}
        </section>
      </Container>

      <BookDialog
        editing={editing}
        nameOf={nameOf}
        onClose={() => setEditing(null)}
        onSave={(name, cover) => {
          if (editing === "new") {
            const added = store.addBook(name, cover);
            if (added) setChosen(added.id);
          } else if (editing) {
            store.changeBook(editing.id, { name, cover });
          }
          setEditing(null);
        }}
      />
    </>
  );
}
