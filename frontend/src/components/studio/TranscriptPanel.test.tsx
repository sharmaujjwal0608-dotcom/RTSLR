import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useTranscript } from "@/features/language";
import { I18nProvider } from "@/i18n";
import { TranscriptPanel } from "./TranscriptPanel";

function Editor() {
  return <TranscriptPanel transcript={useTranscript()} />;
}

afterEach(cleanup);

it("enables transcript actions after typing and restores cleared text with Undo", () => {
  render(<I18nProvider><Editor /></I18nProvider>);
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
