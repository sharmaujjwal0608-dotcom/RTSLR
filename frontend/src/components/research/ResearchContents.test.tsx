import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { loadResearchData } from "@/content/research";
import { EXPERIMENT_PLANS } from "@/content/research/notes";
import { I18nProvider } from "@/i18n";
import { ResearchContents } from "./ResearchContents";
import { recordEntries, searchEntries } from "./searchIndex";
import { SECTION_IDS } from "./sections";

afterEach(cleanup);

const data = loadResearchData();
const dataset = data.datasets[0];
const reference = data.references[0];

function renderContents() {
  return render(
    <ResearchContents
      datasets={data.datasets}
      experiments={data.experiments}
      references={data.references}
      roadmap={data.roadmap}
    />,
  );
}

function search(value: string) {
  const input = screen.getByRole("searchbox", { name: "Search the notes" });
  fireEvent.change(input, { target: { value } });
  return input as HTMLInputElement;
}

function resultHrefs() {
  return within(screen.getByRole("list", { name: "Search results" }))
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
}

describe("R&D section list", () => {
  it("is one navigation landmark that links to every section and marks the current one", () => {
    renderContents();
    const nav = screen.getByRole("navigation", { name: "On this page" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(SECTION_IDS.map((id) => `#${id}`));
    expect(links.filter((link) => link.getAttribute("aria-current") === "location")).toEqual([links[0]]);
    expect(links[0].textContent).toBe("Overview");
  });

  it("has a button that opens the list on a phone; Escape closes it and returns focus to the button", () => {
    renderContents();
    const toggle = screen.getByRole("button", { name: /On this page/ });
    const panel = document.getElementById(toggle.getAttribute("aria-controls") ?? "");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(panel?.className.split(" ")).toContain("hidden");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(panel?.className.split(" ")).not.toContain("hidden");
    fireEvent.keyDown(screen.getByRole("link", { name: "Dataset explorer" }), { key: "Escape" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
  });

  it("closes the phone list when a section is chosen and names that section on the button", () => {
    renderContents();
    const toggle = screen.getByRole("button", { name: /On this page/ });
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("link", { name: "References" }));
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toContain("References");
  });

  it("opens the list and puts the cursor in the search field from the search button", () => {
    renderContents();
    fireEvent.click(screen.getByRole("button", { name: "Search the notes" }));
    expect(screen.getByRole("button", { name: /On this page/ }).getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("searchbox", { name: "Search the notes" }));
  });
});

describe("R&D search", () => {
  it("announces nothing until there is a query", () => {
    renderContents();
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toBe("");
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("finds a dataset by name and links to its exact place", () => {
    renderContents();
    search(dataset.name);
    const results = within(screen.getByRole("list", { name: "Search results" })).getAllByRole("link");
    const hit = results.find((link) => link.getAttribute("href") === `#${dataset.id}`);
    expect(hit?.textContent).toContain(dataset.name);
    expect(hit?.textContent).toContain("Dataset explorer");
  });

  it("finds a reference by its id, with the count in the status line", () => {
    renderContents();
    search(reference.id);
    const results = within(screen.getByRole("list", { name: "Search results" })).getAllByRole("link");
    expect(results).toHaveLength(1);
    expect(results[0].getAttribute("href")).toBe(`#${reference.id}`);
    expect(results[0].textContent).toContain(reference.title);
    expect(screen.getByRole("status").textContent).toBe("1 result");
  });

  it("finds section headings, recorded runs, experiment plans and roadmap items, in any letter case", () => {
    renderContents();
    search("ROADMAP");
    expect(resultHrefs()[0]).toBe("#roadmap");
    search(EXPERIMENT_PLANS[0].id.toLowerCase());
    expect(resultHrefs()).toContain(`#plan-${EXPERIMENT_PLANS[0].id}`);
    search(data.experiments[0].title.toUpperCase());
    expect(resultHrefs()).toContain(`#${data.experiments[0].id}`);
    search(data.roadmap[0].title);
    expect(resultHrefs()).toContain(`#${data.roadmap[0].id}`);
    search("assumed");
    expect(resultHrefs()).toContain("#overview-assumed");
  });

  it("counts what it shows", () => {
    renderContents();
    search("dataset");
    const count = resultHrefs().length;
    expect(count).toBeGreaterThan(1);
    expect(screen.getByRole("status").textContent).toBe(`${count} results`);
  });

  it("says so when nothing matches, and offers no dead links", () => {
    renderContents();
    search("zzzz qqqq");
    expect(screen.getByRole("status").textContent).toBe("0 results");
    expect(screen.getByText("Nothing matches “zzzz qqqq”")).toBeTruthy();
    expect(screen.getByText(/Try one shorter word/)).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Search results" })).toBeNull();
    expect(within(screen.getByRole("navigation", { name: "On this page" })).queryAllByRole("link")).toHaveLength(0);
  });

  it("clears with Escape and brings the section list back", () => {
    renderContents();
    const input = search("zzzz");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("");
    expect(screen.getByRole("status").textContent).toBe("");
    expect(screen.getAllByRole("link")).toHaveLength(SECTION_IDS.length);
  });

  it("clears with the button and puts the cursor back in the field", () => {
    renderContents();
    const input = search(dataset.name);
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("does not search for a single letter", () => {
    renderContents();
    search("a");
    expect(screen.getByRole("status").textContent).toBe("");
    expect(screen.getAllByRole("link")).toHaveLength(SECTION_IDS.length);
  });

  it("is labelled in Hindi and keeps record text marked as English", () => {
    window.localStorage.setItem("rtslr.locale", "hi");
    try {
      render(
        <I18nProvider>
          <ResearchContents
            datasets={data.datasets}
            experiments={data.experiments}
            references={data.references}
            roadmap={data.roadmap}
          />
        </I18nProvider>,
      );
      const input = screen.getByRole("searchbox", { name: "नोट्स में खोजें" });
      fireEvent.change(input, { target: { value: reference.id } });
      expect(screen.getByRole("status").textContent).toBe("1 नतीजा");
      const link = within(screen.getByRole("list", { name: "खोज के नतीजे" })).getByRole("link");
      expect(link.querySelector('[lang="en"]')?.textContent).toBe(reference.title);
      fireEvent.change(input, { target: { value: "zzzz" } });
      expect(screen.getByText("“zzzz” से कुछ नहीं मिला")).toBeTruthy();
    } finally {
      window.localStorage.removeItem("rtslr.locale");
    }
  });
});

describe("search index", () => {
  const entries = recordEntries({
    datasets: data.datasets,
    experiments: data.experiments,
    plans: EXPERIMENT_PLANS,
    references: data.references,
    roadmap: data.roadmap,
  });

  it("has one entry with its own id for every record", () => {
    const expected =
      data.datasets.length + data.experiments.length + EXPERIMENT_PLANS.length + data.references.length + data.roadmap.length;
    expect(entries).toHaveLength(expected);
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(expected);
  });

  it("needs every word of the query", () => {
    const [first] = reference.title.split(" ");
    expect(searchEntries(entries, `${first} ${reference.id}`).map((entry) => entry.id)).toEqual([reference.id]);
    expect(searchEntries(entries, `${first} zzzz`)).toEqual([]);
    expect(searchEntries(entries, " ")).toEqual([]);
  });
});
