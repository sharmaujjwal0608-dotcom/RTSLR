import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "@/i18n";
import { HomeApplications, HomeEducation, HomePrivacy } from "./HomeFieldGuide";

afterEach(() => { cleanup(); localStorage.clear(); });

function renderGuide() {
  return render(<I18nProvider><HomeEducation/><HomeApplications/><HomePrivacy/></I18nProvider>);
}

it("opens a learning concept and links to learning, use cases and local data", () => {
  renderGuide();
  const summary = screen.getByText("Follow a reference").closest("summary")!;
  expect(summary.parentElement).not.toHaveAttribute("open");
  fireEvent.click(summary);
  expect(summary.parentElement).toHaveAttribute("open");
  expect(screen.getByRole("link", { name: "Start learning ISL" })).toHaveAttribute("href", "/learn");
  expect(screen.getByRole("link", { name: "Explore all use cases" })).toHaveAttribute("href", "/use-cases");
  expect(screen.getByRole("link", { name: "Manage local data" })).toHaveAttribute("href", "#local-data");
});

it("renders the learning concepts and privacy instructions in Hindi", () => {
  localStorage.setItem("rtslr.locale", "hi");
  renderGuide();
  expect(screen.getByRole("heading", { name: "भारतीय सांकेतिक भाषा को जानें।" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "आपका कैमरा। आपका नियंत्रण।" })).toBeVisible();
  expect(screen.getByRole("link", { name: "स्थानीय डेटा प्रबंधित करें" })).toHaveAttribute("href", "#local-data");
});

