import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { LOCALE_KEY, SPACE_MODEL_KEY } from "@/lib/storageKeys";

/* The camera and the recogniser need a browser. These tests look at which model the recogniser is asked for. */
const h = vi.hoisted(() => ({
  asked: [] as string[],
  settings: null as unknown,
  updateSettings: vi.fn(),
  tracking: { status: "idle", source: null as string | null, error: null, handCount: 0 },
}));
vi.mock("@/features/tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/tracking")>()),
  useHandTracking: () => ({
    state: h.tracking,
    videoRef: { current: null },
    canvasRef: { current: null },
    onFrame: () => () => {},
    updateSettings: h.updateSettings,
  }),
}));
vi.mock("@/features/recognition", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/recognition")>();
  return {
    ...actual,
    useRecognition: ({ modelId, settings }: { modelId: string; settings: unknown }) => {
      h.asked.push(modelId);
      h.settings = settings;
      return { state: actual.INITIAL_RECOGNITION_SNAPSHOT.state, modelStatus: "ready", reset: () => {}, reload: () => {} };
    },
  };
});

import { MODEL_IDS, WORD_MODEL_IDS, listModels, wordCount } from "@/features/recognition";
import { SignCamera } from "./SignCamera";

const open = () => render(<I18nProvider><SignCamera onSign={() => {}} /></I18nProvider>);
const choice = () => screen.getByLabelText<HTMLSelectElement>("Sign model");

beforeEach(() => {
  window.localStorage.clear();
  h.asked = [];
  h.updateSettings.mockClear();
  h.tracking = { status: "idle", source: null, error: null, handCount: 0 };
});
afterEach(cleanup);

describe("the sign model of My space", () => {
  it("starts with the model that knows the most words", () => {
    open();
    expect(choice().value).toBe(MODEL_IDS.unifiedTrial);
    expect([...choice().options].map((option) => option.text)).toEqual([
      "ISL letters and 139 words (trial)", "ISL letters and 52 words (Stage A)", "ASL letters (American Sign Language)",
    ]);
    expect(screen.getByText(/letters A to Z and 139 words/)).toBeTruthy();
    expect(new Set(h.asked)).toEqual(new Set([MODEL_IDS.unifiedTrial]));
  });

  it("reads with the model the person picks, and remembers it", async () => {
    open();
    await userEvent.selectOptions(choice(), MODEL_IDS.unified);
    expect(h.asked.at(-1)).toBe(MODEL_IDS.unified);
    expect(screen.getByText(/letters A to Z and 52 words/)).toBeTruthy();

    cleanup();
    h.asked = [];
    open();
    expect(choice().value).toBe(MODEL_IDS.unified);
    // The other model is not loaded on the way.
    expect(new Set(h.asked)).toEqual(new Set([MODEL_IDS.unified]));
  });

  it("goes back to the first model when the saved one is gone, or is not one for notes", () => {
    for (const saved of ["a-removed-model", MODEL_IDS.islUser]) {
      window.localStorage.setItem(SPACE_MODEL_KEY, saved);
      open();
      expect(choice().value, saved).toBe(WORD_MODEL_IDS[0]);
      cleanup();
    }
  });

  it("reads ASL letters with one hand, and says that they are not ISL", async () => {
    open();
    expect(h.updateSettings).toHaveBeenLastCalledWith({ withPose: true });
    expect(h.settings).toMatchObject({ holdSeconds: 0.5 });
    await userEvent.selectOptions(choice(), MODEL_IDS.legacyAsl);
    expect(h.asked.at(-1)).toBe(MODEL_IDS.legacyAsl);
    expect(h.updateSettings).toHaveBeenLastCalledWith({ withPose: false });
    expect(h.settings).toEqual({ minScore: 0.75, holdSeconds: 1.2, repeatWhileHeld: false });
    expect(screen.getByText(/American Sign Language \(ASL\), not ISL/)).toBeTruthy();
    expect(screen.getByText(/Hold one hand up/)).toBeTruthy();

    cleanup();
    h.tracking = { status: "running", source: "camera", error: null, handCount: 0 };
    open();
    expect(screen.getByText("Bring your hands into the picture")).toBeTruthy();
  });

  it("knows every model that reads words", () => {
    const reading = listModels(null).filter((model) => model.availability === "available" && model.info.classes.some((one) => one.classId.startsWith("uw-")));
    expect([...WORD_MODEL_IDS].sort()).toEqual(reading.map((model) => model.id).sort());
    for (const model of reading) expect(wordCount(model.id)).toBe(model.info.classes.filter((one) => one.classId.startsWith("uw-")).length);
  });

  it("is named in Hindi when the interface is", async () => {
    window.localStorage.setItem(LOCALE_KEY, "hi");
    open();
    expect(await screen.findByLabelText("संकेत मॉडल")).toBeTruthy();
  });
});
