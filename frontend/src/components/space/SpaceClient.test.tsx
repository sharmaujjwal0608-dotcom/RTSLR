import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { getNotesStore } from "@/features/notes";
import { LOCALE_KEY } from "@/lib/storageKeys";
import type { CommitEvent } from "@/types/recognition";

/* The address, as Next.js gives it: pushState and the Back button both reach useSearchParams. */
const address = vi.hoisted(() => ({ listeners: new Set<() => void>() }));
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (listener) => {
            address.listeners.add(listener);
            return () => address.listeners.delete(listener);
          },
          () => window.location.search,
        ),
      ),
  };
});
/* The camera needs a browser. What it reads arrives through onSign, and that is what these tests send. */
const camera = vi.hoisted(() => ({ onSign: null as null | ((event: unknown, stray: number) => void) }));
vi.mock("./SignCamera", () => ({
  SignCamera: ({ onSign }: { onSign: (event: unknown, stray: number) => void }) => {
    camera.onSign = onSign;
    return null;
  },
}));

import { SpaceClient } from "./SpaceClient";

const sign = (label: string, timestamp: number, stray = 0) =>
  act(async () => camera.onSign!({ classId: label.length > 1 ? `uw-${label}` : `fs-${label}`, label, timestamp } as unknown as CommitEvent, stray));
const text = () => screen.getByLabelText<HTMLTextAreaElement>("What is on your mind?");
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

async function start() {
  render(<I18nProvider><SpaceClient /></I18nProvider>);
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "New note" }).disabled).toBe(false));
}

const pushState = window.history.pushState.bind(window.history);
beforeEach(() => {
  window.localStorage.clear();
  pushState(null, "", "/my-space");
  vi.spyOn(window.history, "pushState").mockImplementation((...args) => {
    pushState(...args);
    address.listeners.forEach((listener) => listener());
  });
});
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await getNotesStore().clearAll();
});

describe("My space", () => {
  it("starts with one book and says how to begin", async () => {
    await start();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("My space");
    expect(screen.getByRole("button", { name: /My thoughts/ })).toBeTruthy();
    expect(screen.getByText("Nothing here yet")).toBeTruthy();
    expect(screen.getByText(/Nothing is uploaded/)).toBeTruthy();
    // jsdom has no database: the person must be told that nothing will be kept.
    expect(screen.getByText("Your notes cannot be saved here")).toBeTruthy();
  });

  it("reads the notes again when the person comes back to this window, also when it was visible all the time", async () => {
    await start();
    const load = vi.spyOn(getNotesStore() as { load: () => Promise<void> }, "load");
    act(() => void window.dispatchEvent(new Event("focus")));
    expect(load).toHaveBeenCalledTimes(1);
    cleanup();
    window.dispatchEvent(new Event("focus"));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("writes signs into the note, and takes the last one back", async () => {
    await start();
    await press("New note");
    await sign("Hello", 1000);
    await sign("R", 3000);
    await sign("I", 3600);
    expect(text().value).toBe("Hello RI");
    await press("Undo last sign");
    expect(text().value).toBe("Hello R");
    // After typing, the last sign is no longer the last thing in the text.
    await userEvent.type(text(), "a");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Undo last sign" }).disabled).toBe(true);
    await sign("Water", 9000, 2);
    expect(text().value).toBe("Hello Water ");
  });

  it("keeps the note in the list, opens it again and finds it by a word", async () => {
    await start();
    await press("New note");
    expect(window.location.search).toMatch(/^\?note=/);
    await userEvent.type(text(), "I miss my sister");
    await press("Back to My space");
    await press("New note");
    await userEvent.type(text(), "Exam tomorrow");
    await press("Back to My space");
    expect(within(screen.getByRole("region", { name: "All notes" })).getAllByRole("link")).toHaveLength(2);
    await userEvent.type(screen.getByLabelText("Search notes"), "SISTER");
    const found = screen.getAllByRole("link");
    expect(found).toHaveLength(1);
    await userEvent.click(found[0]);
    expect(text().value).toBe("I miss my sister");
  });

  it("drops a note that was opened and left empty", async () => {
    await start();
    await press("New note");
    await press("Back to My space");
    expect(screen.getByText("Nothing here yet")).toBeTruthy();
    expect(getNotesStore().getState().notes).toEqual([]);
  });

  it("makes a book, puts new notes in it, and keeps the notes when the book is deleted", async () => {
    await start();
    await press("New book");
    await press("Create book");
    expect(screen.getByText("Give the book a name.")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Name"), "Feelings");
    await userEvent.click(screen.getByRole("radio", { name: "Lilac" }));
    await press("Create book");
    expect(screen.getByRole("button", { name: /Feelings/ }).getAttribute("aria-pressed")).toBe("true");

    await press("New note");
    await userEvent.type(text(), "Happy today");
    expect(screen.getByLabelText<HTMLSelectElement>("Book").selectedOptions[0].textContent).toBe("Feelings");
    await press("Back to My space");

    await userEvent.click(screen.getByRole("button", { name: /Feelings/ }));
    await press("Delete book");
    expect(screen.getByText(/They move to “My thoughts”/)).toBeTruthy();
    await press("Delete book");
    expect(screen.queryByRole("button", { name: /Feelings/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Happy today.*My thoughts/ })).toBeTruthy();
  });

  it("asks before it deletes a note", async () => {
    await start();
    await press("New note");
    await userEvent.type(text(), "secret");
    await press("Delete note");
    expect(getNotesStore().getState().notes).toHaveLength(1);
    await press("Delete note");
    expect(screen.getByText("Nothing here yet")).toBeTruthy();
  });

  it("is in Hindi when the interface is", async () => {
    window.localStorage.setItem(LOCALE_KEY, "hi");
    render(<I18nProvider><SpaceClient /></I18nProvider>);
    expect(await screen.findByRole("heading", { level: 1, name: "मेरा स्पेस" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /मेरे विचार/ })).toBeTruthy();
  });
});
