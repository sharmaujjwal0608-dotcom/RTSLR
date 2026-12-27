import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { DeleteLocalData } from "./DeleteLocalData";

/**
 * The footer's "Delete my data" control (package P-03). The full
 * routine imports feature code, so it must not load with every page: it is
 * fetched when the person confirms. Afterwards the page starts again, so that
 * settings held in memory are not written back.
 */

const full = { loads: 0, deleteAllLocalData: vi.fn() };
const reload = vi.fn();

/** Stands in for the file the browser fetches on confirm. */
function fullRoutine(options: { offline?: boolean } = {}) {
  vi.doMock("@/lib/localData", () => {
    full.loads += 1;
    if (options.offline) throw new Error("the file could not be fetched");
    return { deleteAllLocalData: full.deleteAllLocalData };
  });
}

function openDialog() {
  render(
    <I18nProvider>
      <DeleteLocalData />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete my data" }));
}

beforeEach(() => {
  // jsdom has the dialog element but not its methods.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  vi.resetModules();
  full.loads = 0;
  full.deleteAllLocalData.mockReset();
  reload.mockReset();
  vi.stubGlobal("location", { reload });
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.doUnmock("@/lib/localData");
  vi.unstubAllGlobals();
});

describe("DeleteLocalData", () => {
  it("fetches the full routine only on confirm, shows the result, and reloads when the dialog closes", async () => {
    fullRoutine();
    full.deleteAllLocalData.mockResolvedValue({ keys: 3, databases: ["rtslr-samples"], errors: [] });
    openDialog();
    expect(full.loads).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Delete everything" }));
    const result = await screen.findByRole("status");
    expect(result.textContent).toContain("Your data in this browser is deleted");
    expect(result.textContent).toContain("reloads");
    expect(result.textContent).not.toMatch(/keys|db/);
    // Nothing is left to delete, so the button is gone.
    expect(screen.queryByRole("button", { name: "Delete everything" })).toBeNull();
    expect(full.loads).toBe(1);
    expect(full.deleteAllLocalData).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("still deletes what is stored when the full routine cannot be fetched", async () => {
    fullRoutine({ offline: true });
    window.localStorage.setItem("rtslr.theme", "dark");
    window.localStorage.setItem("rtslr.future.unlisted", "1");
    openDialog();

    fireEvent.click(screen.getByRole("button", { name: "Delete everything" }));
    const result = await screen.findByRole("status");
    expect(result.textContent).toContain("Your data in this browser is deleted");
    expect(full.loads).toBe(1);
    expect(full.deleteAllLocalData).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("says before deleting that the page reloads", () => {
    fullRoutine();
    openDialog();
    expect(screen.getByRole("dialog").textContent).toContain("The page then reloads");
  });

  it("says in the language of the page when something could not be deleted, and lets the person try again", async () => {
    fullRoutine();
    full.deleteAllLocalData.mockResolvedValue({ keys: 1, databases: [], errors: ["rtslr-samples is still open."] });
    window.localStorage.setItem("rtslr.locale", "hi");
    render(
      <I18nProvider>
        <DeleteLocalData />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "मेरा डेटा हटाएँ" }));
    fireEvent.click(screen.getByRole("button", { name: "सब कुछ हटाएँ" }));
    const result = await screen.findByRole("status");
    expect(result.textContent).toContain("कुछ डेटा नहीं हट सका");
    expect(result.textContent).not.toContain("still open");
    expect(screen.getByRole("button", { name: "सब कुछ हटाएँ" })).toBeTruthy();
  });

  it("does not reload when the dialog is closed without deleting", () => {
    fullRoutine();
    window.localStorage.setItem("rtslr.theme", "dark");
    openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(reload).not.toHaveBeenCalled();
    expect(full.loads).toBe(0);
    expect(window.localStorage.getItem("rtslr.theme")).toBe("dark");
  });
});
