"use client";

import { ArrowLeft, CircleCheck, Download, Trash2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ConfirmAction, Container, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { FIRST_BOOK_ID, NOTE_TEXT_MAX, NOTE_TITLE_MAX, addSign, download, fileName, isEmptyNote, noteAsText, noteName, type Note, type NotesState, type NotesStore } from "@/features/notes";
import { useMessages } from "@/i18n";
import type { CommitEvent } from "@/types/recognition";
import { useBookName } from "./Library";
import { SignCamera } from "./SignCamera";
import { spaceMessages } from "./messages";

const TITLE_ID = "space-note-title";
const MAX_UNDO = 50;

export function NoteScreen({ note, state, store, notices, onClose }: { note: Note; state: NotesState; store: NotesStore; notices: ReactNode; onClose: () => void }) {
  const t = useMessages(spaceMessages);
  const nameOf = useBookName();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const lastSignAt = useRef(-Infinity);
  /** The text before and after each sign, so the last one can be taken back while nothing was typed since. */
  const [signs, setSigns] = useState<{ before: string; after: string }[]>([]);
  const canUndo = signs.length > 0 && signs[signs.length - 1].after === note.text;
  const { id } = note;
  const empty = isEmptyNote(note);

  // The button that opened this note is gone, and the focus with it.
  useEffect(() => document.getElementById(TITLE_ID)?.focus(), []);

  const onSign = useCallback(
    (event: CommitEvent, strayLetters: number) => {
      const before = store.getState().notes.find((one) => one.id === id)?.text;
      if (before === undefined) return;
      const gapMs = event.timestamp - lastSignAt.current;
      lastSignAt.current = event.timestamp;
      store.changeNote(id, { text: addSign(before, { label: event.label, isWord: event.classId.startsWith("uw-"), gapMs, strayLetters }) });
      const after = store.getState().notes.find((one) => one.id === id)?.text ?? before;
      setSigns((list) => [...list, { before, after }].slice(-MAX_UNDO));
      // A long note scrolls: the new word must be in view.
      requestAnimationFrame(() => {
        if (textRef.current) textRef.current.scrollTop = textRef.current.scrollHeight;
      });
    },
    [id, store],
  );

  const undoSign = () => {
    store.changeNote(id, { text: signs[signs.length - 1].before });
    setSigns((list) => list.slice(0, -1));
  };

  const inBook = state.books.some((book) => book.id === note.bookId) ? note.bookId : FIRST_BOOK_ID;

  return (
    <>
      <PageHeader
        variant="tool"
        title={<span id={TITLE_ID} tabIndex={-1} className="outline-none">{note.title.trim() || (empty ? t.newNote : t.yourNote)}</span>}
        breadcrumb={<Button variant="ghost" size="sm" leadingIcon={<ArrowLeft />} onClick={onClose}>{t.back}</Button>}
        actions={
          <p className="inline-flex items-center gap-2 text-small text-muted">
            {!empty && !state.saving && !state.error && state.persistent && <CircleCheck aria-hidden="true" className="size-4 text-success" />}
            {empty ? t.notSavedYet : state.saving ? t.saving : state.error || !state.persistent ? "" : t.saved}
          </p>
        }
      />
      <Container size="wide" className="flex flex-col gap-6 pb-8">
        {notices}
        <div className="space-note">
          <SignCamera onSign={onSign} />

          <div className="flex min-w-0 flex-col gap-5">
            <Input
              label={t.noteTitle}
              hint={t.noteTitleHint}
              value={note.title}
              maxLength={NOTE_TITLE_MAX}
              autoComplete="off"
              onChange={(event) => store.changeNote(id, { title: event.target.value })}
            />
            <div className="flex flex-col gap-3">
              <Textarea
                ref={textRef}
                label={t.noteText}
                hint={t.noteTextHint}
                rows={10}
                value={note.text}
                maxLength={NOTE_TEXT_MAX}
                onChange={(event) => store.changeNote(id, { text: event.target.value })}
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => store.changeNote(id, { text: `${note.text} ` })}>{t.space}</Button>
                <Button variant="secondary" size="sm" leadingIcon={<Undo2 />} disabled={!canUndo} onClick={undoSign}>{t.undoSign}</Button>
              </div>
            </div>
            <Select
              label={t.book}
              value={inBook}
              options={state.books.map((book) => ({ value: book.id, label: nameOf(book) }))}
              onChange={(event) => store.changeNote(id, { bookId: event.target.value })}
            />
            <div className="flex flex-wrap items-start gap-3 border-t border-line pt-5">
              <Button variant="secondary" size="sm" leadingIcon={<Download />} disabled={empty} onClick={() => download(noteAsText(note), `${fileName(noteName(note).replace(/…$/, ""), "Note")}.txt`)}>{t.downloadNote}</Button>
              <ConfirmAction
                label={t.deleteNote}
                title={t.deleteNoteTitle}
                description={t.deleteNoteText}
                confirmLabel={t.deleteNote}
                cancelLabel={t.cancel}
                leadingIcon={<Trash2 />}
                onConfirm={() => {
                  store.removeNote(id);
                  onClose();
                }}
              />
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}
