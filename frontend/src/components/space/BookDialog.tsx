"use client";

import { useId, useState } from "react";
import { Button, Dialog, Input } from "@/components/ui";
import { BOOK_COVERS, BOOK_NAME_MAX, type BookCover, type NoteBook } from "@/features/notes";
import { useMessages } from "@/i18n";
import { spaceMessages } from "./messages";

type Save = (name: string, cover: BookCover) => void;

/** Names a book and gives it a cover: a new one, or one that exists. */
export function BookDialog({ editing, nameOf, onClose, onSave }: { editing: NoteBook | "new" | null; nameOf: (book: NoteBook) => string; onClose: () => void; onSave: Save }) {
  const t = useMessages(spaceMessages);
  const formId = useId();
  const isNew = editing === "new";
  return (
    <Dialog
      open={editing !== null}
      onClose={onClose}
      title={isNew ? t.newBook : t.editBook}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Button type="submit" form={formId}>{isNew ? t.createBook : t.saveBook}</Button>
        </>
      }
    >
      {editing && (
        <BookForm
          key={isNew ? "new" : editing.id}
          id={formId}
          name={isNew ? "" : nameOf(editing)}
          cover={isNew ? BOOK_COVERS[1] : editing.cover}
          onSave={onSave}
        />
      )}
    </Dialog>
  );
}

function BookForm({ id, name: firstName, cover: firstCover, onSave }: { id: string; name: string; cover: BookCover; onSave: Save }) {
  const t = useMessages(spaceMessages);
  const [name, setName] = useState(firstName);
  const [cover, setCover] = useState<BookCover>(firstCover);
  const [missing, setMissing] = useState(false);
  return (
    <form
      id={id}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onSave(name, cover);
        else setMissing(true);
      }}
    >
      <Input
        label={t.bookName}
        hint={t.bookNameHint}
        error={missing && !name.trim() ? t.bookNameMissing : undefined}
        value={name}
        maxLength={BOOK_NAME_MAX}
        autoComplete="off"
        onChange={(event) => setName(event.target.value)}
      />
      <fieldset>
        <legend className="text-small font-semibold text-ink">{t.cover}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {BOOK_COVERS.map((one) => (
            <label key={one} className="space-swatch" data-cover={one}>
              <input type="radio" name={`${id}-cover`} value={one} checked={cover === one} onChange={() => setCover(one)} />
              <span>{t.covers[one]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </form>
  );
}
