import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "@/i18n";
import { StudioPreview } from "./StudioPreview";

afterEach(cleanup);

it("keeps a simulated letter out of the transcript until the visitor confirms it", () => {
  render(<I18nProvider><StudioPreview /></I18nProvider>);
  expect(screen.getByRole("region", { name: "Simulated preview" })).toBeTruthy();
  const toggle = screen.getByRole("button", { name: "Landmarks" });
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Hold letter" }));
  expect(screen.getByText("Awaiting confirmation")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add to transcript" }));
  expect(screen.getByText("Speech ready")).toBeTruthy();
  expect(screen.getAllByText("A")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Replay" }));
  expect(screen.getByText("Awaiting confirmation")).toBeTruthy();
});
