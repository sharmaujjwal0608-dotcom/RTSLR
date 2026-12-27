import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MemorySampleBackend, MODEL_IDS, SampleStore, createModel, useRecognition } from "@/features/recognition";

/** The real hook and controller, with a model whose files fail to load the first time only. */
it("reload asks for the same model again after it failed, and does nothing once it is ready", async () => {
  let attempts = 0;
  const makeModel = vi.fn((id: string) => {
    const model = createModel(id, { store: new SampleStore(new MemorySampleBackend()) });
    const load = model.load.bind(model);
    model.load = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("The model files could not be loaded.");
      return load();
    };
    return model;
  });
  const { result } = renderHook(() =>
    useRecognition({ subscribe: null, modelId: MODEL_IDS.legacyAsl, controllerOptions: { createModel: makeModel } }),
  );

  await waitFor(() => expect(result.current.modelStatus).toBe("error"));
  expect(result.current.modelMessage).toBe("The model files could not be loaded.");
  expect(makeModel).toHaveBeenCalledTimes(1);

  act(() => result.current.reload());
  await waitFor(() => expect(result.current.modelStatus).toBe("ready"));
  expect(result.current.activeModelId).toBe(MODEL_IDS.legacyAsl);
  expect(result.current.modelMessage).toBeNull();
  expect(makeModel).toHaveBeenCalledTimes(2);

  act(() => result.current.reload());
  expect(result.current.modelStatus).toBe("ready");
  expect(makeModel).toHaveBeenCalledTimes(2);
});
