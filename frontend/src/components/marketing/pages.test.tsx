import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { DATASETS, FONTS, MODEL_DATA, OTHER_MODELS } from "@/content/credits/credits";
import libraryList from "@/content/credits/libraries.json";
import { MODEL_RECORDS } from "@/content/research/system";
import { I18nProvider } from "@/i18n";
import { LOCALE_KEY } from "@/lib/storageKeys";
import { AboutPage } from "./AboutPage";
import { CreditsPage } from "./CreditsPage";
import { HowItWorksPage } from "./HowItWorksPage";
import { UseCasesPage } from "./UseCasesPage";

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const readJson = (file: string) => JSON.parse(readFileSync(path.join(frontend, file), "utf8"));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function show(page: ReactElement, locale: "en" | "hi" = "en") {
  window.localStorage.setItem(LOCALE_KEY, locale);
  return render(<I18nProvider>{page}</I18nProvider>);
}

const PAGES = [
  ["How it works", <HowItWorksPage key="how" />],
  ["Use cases", <UseCasesPage key="use" />],
  ["About", <AboutPage key="about" />],
  ["Credits", <CreditsPage key="credits" />],
] as const;

describe.each(PAGES)("%s", (_name, page) => {
  it.each(["en", "hi"] as const)("has one main heading and names no ISL feature as ASL (%s)", (locale) => {
    const { container } = show(page, locale);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/Recognition Studio|Custom ASL|reliabl|Interpreter\b/);
    // Statements the model status sheet does not allow.
    expect(text).not.toMatch(/\d\s?%/);
  });
});

describe("How it works", () => {
  it("is titled How it works and keeps the measurements for R&D", () => {
    const { container } = show(<HowItWorksPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("How it works");
    expect(container.textContent).not.toMatch(/63-D|156-D|landmark/i);
    cleanup();
    expect(show(<HowItWorksPage />, "hi").container.textContent).not.toMatch(/63-D|156-D|landmark|लैंडमार्क/i);
  });

  it("shows the drawn stage with its source, never as recognition", () => {
    show(<HowItWorksPage />);
    expect(screen.getByRole("img", { name: /Drawing of the ISL letter/ })).toBeTruthy();
    expect(screen.getByText(/not live recognition.*ISLAN \(CC BY 4\.0\).*RealSign \(CC0\)/)).toBeTruthy();
  });

  it("lists the five steps in order", () => {
    show(<HowItWorksPage />);
    const steps = screen.getAllByRole("list").find((list) => list.tagName === "OL" && list.className.includes("how-steps"))!;
    expect(within(steps).getAllByRole("listitem")).toHaveLength(5);
  });

  it("has one row for each model and for each kind of data, and says once that nothing is validated", () => {
    const { container } = show(<HowItWorksPage />);
    const [models, data] = screen.getAllByRole("table");
    expect(within(models).getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual([
      "ISL letters and 139 words",
      "ASL letters",
      "Your own signs",
    ]);
    expect(within(data).getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual([
      "Camera picture",
      "Hand points",
      "Transcript",
      "Your own signs",
      "Your notes in My space",
      "Call text",
      "Speech",
    ]);
    // On a phone the column name stands above each value.
    for (const cell of within(data).getAllByRole("cell")) expect(cell.getAttribute("data-label")).toBeTruthy();
    expect(container.textContent!.match(/None of them is validated/g)).toHaveLength(1);
  });
});

describe("Use cases", () => {
  it("gives six situations, each with one verdict and one reason, all readable without opening anything", () => {
    const { container } = show(<UseCasesPage />);
    const items = within(screen.getByRole("list", { name: "Six situations" })).getAllByRole("listitem");
    expect(items).toHaveLength(6);
    const verdicts = items.map((item) => {
      const found = ["Works today", "With care", "Not suitable"].filter((verdict) => within(item).queryByText(verdict));
      expect(found).toHaveLength(1);
      expect(item.querySelectorAll("p").length).toBe(2);
      return found[0];
    });
    expect(new Set(verdicts).size).toBe(3);
    expect(container.querySelector("details, [role=tab], [hidden]")).toBeNull();
    expect(screen.getByText(/Use a qualified interpreter/)).toBeTruthy();
  });
});

describe("About", () => {
  it("has no team block and no placeholder text", () => {
    const { container } = show(<AboutPage />);
    expect(screen.queryByRole("heading", { name: /team/i })).toBeNull();
    expect(container.textContent).not.toMatch(/to be added|Unfinished content|not listed yet/i);
  });

  it("offers no way to write to us while there is no feedback service", () => {
    // NEXT_PUBLIC_API_BASE_URL is not set in tests.
    const { container } = show(<AboutPage />);
    expect(screen.queryByRole("heading", { name: /Tell us what is wrong or missing/ })).toBeNull();
    expect(container.querySelector("#contact")).toBeNull();
    expect(container.textContent).not.toMatch(/cannot be sent/);
    expect(screen.queryByRole("textbox")).toBeNull();
    cleanup();
    // Credits does not send people to a form that is not there.
    const credits = show(<CreditsPage />);
    expect(credits.container.textContent).not.toMatch(/Tell us|About page/);
    expect(credits.container.querySelector('a[href^="/about"]')).toBeNull();
  });
});

describe("Credits", () => {
  const byName = (name: string) => DATASETS.find((dataset) => dataset.name === name || dataset.alsoNamed.includes(name));

  it("lists every dataset named in the model files and the model records", () => {
    const named = new Set<string>();
    // "Trained only on …: RealSign (CC0 1.0), … (CC BY 4.0)."
    for (const model of ["unified", "unified_trial"]) {
      const licence: string = readJson(`public/models/${model}/student.json`).license;
      for (const part of licence.slice(licence.indexOf(":") + 1).split(/\),/)) named.add(part.split(" (")[0].trim());
    }
    // "… from the INCLUDE dataset"
    for (const record of MODEL_RECORDS) {
      for (const text of [record.description, ...record.limitations]) {
        for (const match of text.matchAll(/([A-Z][\w-]+) dataset/g)) named.add(match[1]);
      }
    }
    // The five datasets of Stage A and the one the trial adds, and none that forbids commercial use.
    expect(named.size).toBe(6);
    expect(DATASETS.some((dataset) => /NC/.test(dataset.licence))).toBe(false);

    show(<CreditsPage />);
    const table = screen.getAllByRole("table")[0];
    for (const name of named) {
      const dataset = byName(name);
      expect(dataset, `${name} is named by a model but has no credit`).toBeTruthy();
      const row = within(table).getByRole("link", { name: new RegExp(`^${dataset!.name}`) }).closest("tr")!;
      expect(row.textContent).toContain(dataset!.licence);
      expect(row.textContent).toContain(dataset!.by);
    }
  });

  it("says for every model that exists what it learned from", () => {
    for (const record of MODEL_RECORDS) {
      if (!record.exists || record.key === "simulator") continue;
      expect(MODEL_DATA[record.key], record.name).toBeTruthy();
    }
    for (const data of Object.values(MODEL_DATA)) {
      for (const id of data.datasets) expect(DATASETS.some((dataset) => dataset.id === id), id).toBe(true);
      // A model with no dataset says why.
      if (data.datasets.length === 0) expect(data.note).toBeTruthy();
    }
    // The model files themselves agree.
    expect(readJson("public/models/unified/student.json").license).toContain("ISLAN");
    expect(MODEL_DATA.isl_unified_a!.datasets).toContain("islan");
    expect(readJson("public/models/unified_trial/student.json").license).toContain("ISL-Connect");
    expect(MODEL_DATA.isl_unified_trial!.datasets).toContain("isl_connect");

    show(<CreditsPage />);
    const models = screen.getAllByRole("table")[1];
    expect(within(models).getByRole("rowheader", { name: /^Your own signs/ })).toBeTruthy();
    // The names are the Studio's own, not the names in the research records.
    const names = within(models).getAllByRole("rowheader").map((cell) => cell.textContent);
    expect(names.some((name) => name?.startsWith("ISL letters and 52 words (Stage A)"))).toBe(true);
    expect(names.join(" ")).not.toMatch(/unified|sequence|ISL alphabet/);
  });

  it("writes “not confirmed” where no local file gives a licence, and never leaves a cell empty", () => {
    show(<CreditsPage />);
    const unknown = [...OTHER_MODELS, ...FONTS].filter((part) => part.licence === null);
    for (const part of unknown) {
      const row = screen.getByRole("rowheader", { name: new RegExp(`^${part.name}`) }).closest("tr")!;
      expect(row.textContent).toContain("not confirmed");
    }
    const [datasets, , otherModels, fonts, libraries] = screen.getAllByRole("table");
    for (const table of [datasets, otherModels, fonts, libraries]) {
      for (const cell of within(table).getAllByRole("cell")) expect(cell.textContent?.trim()).not.toBe("");
    }
  });

  it("lists the libraries the site ships, and only dependencies of the project", () => {
    const { dependencies, devDependencies } = readJson("package.json");
    const listed = libraryList.libraries.map((library) => library.name);
    for (const name of [...listed, ...libraryList.notUsed]) expect({ ...dependencies, ...devDependencies }).toHaveProperty([name]);
    // Every runtime dependency is either credited or known not to be in the site.
    expect([...listed, ...libraryList.notUsed]).toEqual(expect.arrayContaining(Object.keys(dependencies)));
    for (const name of listed) expect(readJson(`node_modules/${name}/package.json`).license).toBe(libraryList.libraries.find((l) => l.name === name)!.licence);

    show(<CreditsPage />);
    const table = screen.getAllByRole("table")[4];
    expect(within(table).getAllByRole("rowheader").map((cell) => cell.textContent?.replace(/ \(.*\)$/, ""))).toEqual(listed);
  });
});
