"use client";

/**
 * My space: a place to write for oneself, by signing or typing. Two screens: `Library` shows the books and their
 * notes, `NoteScreen` is one open note. Which note is open is in the address (`?note=`), so the browser's Back
 * button closes it. What is stored and where: features/notes/notesStore.ts.
 */
import { useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Container, Notice } from "@/components/ui";
import { formatMessage } from "@/features/language";
import { getNotesStore } from "@/features/notes";
import { useMessages } from "@/i18n";
import { Library } from "./Library";
import { NoteScreen } from "./NoteScreen";
import { spaceMessages } from "./messages";
import "./space.css";

const show = (noteId: string | null) => window.history.pushState(null, "", noteId ? `?note=${encodeURIComponent(noteId)}` : window.location.pathname);

export function SpaceClient() {
  const t = useMessages(spaceMessages);
  const store = getNotesStore();
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getServerState);
  const noteId = useSearchParams().get("note");
  const note = state.notes.find((one) => one.id === noteId) ?? null;

  useEffect(() => {
    void store.load();
    // Notes written in another tab or window appear when the person comes back to this one. Without this, a change
    // here would write the old text of the note over the new one.
    const onVisible = () => {
      if (document.visibilityState === "visible") void store.load();
    };
    document.addEventListener("visibilitychange", onVisible);
    // Two windows side by side are both visible all the time.
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [store]);

  const open = note !== null;
  useEffect(() => {
    if (!open) store.removeEmpty();
  }, [open, store]);

  const notices = (
    <>
      {state.status === "ready" && !state.persistent && <Notice tone="warning" title={t.memoryTitle}>{t.memoryText}</Notice>}
      {state.error && <Notice tone="danger" live="assertive" title={t.errorTitle}>{t.errors[state.error]}</Notice>}
      {state.unreadable > 0 && <Notice tone="warning" compact>{formatMessage(t.unreadable, { count: state.unreadable })}</Notice>}
    </>
  );

  return (
    <>
      {note ? (
        <NoteScreen key={note.id} note={note} state={state} store={store} notices={notices} onClose={() => show(null)} />
      ) : (
        <Library state={state} store={store} notices={notices} onOpen={show} />
      )}
      <Container size="wide" className="pb-section-tight">
        <p className="max-w-reading border-t border-line pt-5 text-small text-muted">{t.privacy}</p>
      </Container>
    </>
  );
}
