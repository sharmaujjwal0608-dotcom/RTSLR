import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useTranscript } from "@/features/language";
import { I18nProvider } from "@/i18n";
import { studioMessages } from "./messages";
import { useTranscriptOutput } from "./studioHooks";
import { TranscriptOptions, TranscriptPanel } from "./TranscriptPanel";

const t = studioMessages.en;

function Editor({ compact = false }: { compact?: boolean }) {
  const transcript = useTranscript();
  const output = useTranscriptOutput(transcript);
  return (
    <>
      <TranscriptPanel transcript={transcript} output={output} compact={compact} />
      <TranscriptOptions transcript={transcript} output={output} />
    </>
  );
}

const show = (compact = false) => render(<I18nProvider><Editor compact={compact} /></I18nProvider>);

afterEach(cleanup);

it("enables transcript actions after typing and restores cleared text with Undo", () => {
  show();
  const copy = screen.getByRole<HTMLButtonElement>("button", { name: "Copy" });
  const download = screen.getByRole<HTMLButtonElement>("button", { name: /Download as text/ });
  const field = screen.getByRole<HTMLTextAreaElement>("textbox");
  expect(copy.disabled).toBe(true);
  expect(download.disabled).toBe(true);
  fireEvent.change(field, { target: { value: "Hi" } });
  expect(copy.disabled).toBe(false);
  expect(download.disabled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(field.value).toBe("");
  expect(copy.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(field.value).toBe("Hi");
});

it("says that the transcript was cleared and brings it back from that message", () => {
  show();
  const field = screen.getByRole<HTMLTextAreaElement>("textbox");
  expect(screen.queryByRole("button", { name: t.undoClear })).toBeNull();
  fireEvent.change(field, { target: { value: "Hello School" } });
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));

  const undo = screen.getByRole("button", { name: t.undoClear });
  expect(undo.closest('[role="status"]')?.textContent).toContain(t.cleared);
  fireEvent.click(undo);
  expect(field.value).toBe("Hello School");
  expect(screen.queryByRole("button", { name: t.undoClear })).toBeNull();
});

it("takes the offer back once something new is written", () => {
  show();
  const field = screen.getByRole<HTMLTextAreaElement>("textbox");
  fireEvent.change(field, { target: { value: "Hi" } });
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  fireEvent.change(field, { target: { value: "A" } });
  expect(screen.queryByRole("button", { name: t.undoClear })).toBeNull();
  fireEvent.change(field, { target: { value: "" } });
  expect(screen.queryByRole("button", { name: t.undoClear })).toBeNull();
});

it("has one named text box, and no button called only Stop", () => {
  show();
  expect(screen.getByRole("textbox").getAttribute("id")).toBeTruthy();
  expect(screen.getByLabelText(/Transcript/)).toBe(screen.getByRole("textbox"));
  expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
});

it("leaves Space, Delete last and Speak to the quick bar on a phone", () => {
  show(true);
  for (const name of ["Space", "Delete last", "Speak"]) expect(screen.queryByRole("button", { name })).toBeNull();
  expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
});

it("changes the output language and offers the download with details", () => {
  show();
  const field = screen.getByRole<HTMLTextAreaElement>("textbox");
  expect(field.lang).toBe("en");
  fireEvent.click(screen.getByRole("radio", { name: "हिन्दी", hidden: true }));
  expect(field.lang).toBe("hi");
  fireEvent.click(screen.getByRole("radio", { name: "English", hidden: true }));
  expect(screen.getByRole("button", { name: /Download with details/, hidden: true })).toBeTruthy();
});

it("moves focus to Undo clear after Clear, and back to Clear after the undo", () => {
  show();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Hello" } });
  const clear = screen.getByRole<HTMLButtonElement>("button", { name: "Clear" });
  clear.focus();
  fireEvent.click(clear);
  expect(clear.disabled).toBe(true);
  const undo = screen.getByRole("button", { name: t.undoClear });
  expect(document.activeElement).toBe(undo);
  fireEvent.click(undo);
  expect(document.activeElement).toBe(clear);
  expect(clear.disabled).toBe(false);
});

it("keeps Stop speaking beside Speak in one group, switched off until something is spoken", () => {
  show();
  const stop = screen.getByRole<HTMLButtonElement>("button", { name: t.stopSpeaking });
  const group = stop.closest(".studio-speak");
  expect(group).not.toBeNull();
  expect(group?.contains(screen.getByRole("button", { name: "Speak" }))).toBe(true);
  expect(group?.querySelectorAll("button")).toHaveLength(2);
  expect(stop.disabled).toBe(true);
});

it("on a phone shows no speech group while nothing is spoken", () => {
  show(true);
  expect(document.querySelector(".studio-speak")).toBeNull();
});
