import { describe, expect, it } from "vitest";
import { MODEL_IDS, createModel } from "@/features/recognition";
import { SIMULATOR_POSES, createMotionHistory, createSimulatorSource, extractFrameFeatures, type SimulatorPose } from "@/features/tracking";
import { OFFERED_SIMULATOR_POSES, offeredPose } from "./simulatorPoses";

/** Two seconds of the simulator's hand at 30 frames a second, read by the real ASL letters model. */
async function read(pose: SimulatorPose): Promise<{ label: string | null; share: number }> {
  const model = createModel(MODEL_IDS.legacyAsl);
  await model.load();
  const source = createSimulatorSource({ pose });
  const history = createMotionHistory();
  const counts = new Map<string, number>();
  const frames = 60;
  for (let i = 0; i < frames; i++) {
    const result = model.predict(extractFrameFeatures(source.nextFrame(i * 33), history));
    if (result.status === "recognized" && result.label) counts.set(result.label, (counts.get(result.label) ?? 0) + 1);
  }
  const [label, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return { label, share: count / frames };
}

describe("simulator poses the Studio offers", () => {
  it.each(SIMULATOR_POSES)("pose %s is offered exactly when the ASL letters model reads it as itself", async (pose) => {
    const { label, share } = await read(pose);
    const readsAsItself = label === pose && share >= 0.9;
    expect({ pose, label, readsAsItself }).toEqual({ pose, label, readsAsItself: (OFFERED_SIMULATOR_POSES as readonly string[]).includes(pose) });
  });

  it("starts with A, the pose of the ?demo=simulator link", () => {
    expect(OFFERED_SIMULATOR_POSES[0]).toBe("A");
    expect(offeredPose("C")).toBe("A");
    expect(offeredPose("L")).toBe("L");
  });
});
