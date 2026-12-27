import type { SimulatorPose } from "@/features/tracking";

/**
 * The simulator poses the Studio offers: only those that the ASL letters model (the simulator's model) reads as the
 * letter they are named for. The other thirteen drawn shapes are read as a different letter, so offering them would
 * show a wrong result that is not the reader's fault.
 *
 * `simulatorPoses.test.ts` runs every pose through the real model and fails if this list and the model disagree,
 * in either direction.
 */
export const OFFERED_SIMULATOR_POSES = ["A", "B", "D", "E", "F", "G", "I", "K", "L", "M", "R", "V", "W"] as const satisfies readonly SimulatorPose[];

/** A pose from a saved value or a link, if the Studio offers it; otherwise the first offered pose. */
export function offeredPose(pose: SimulatorPose): SimulatorPose {
  return (OFFERED_SIMULATOR_POSES as readonly SimulatorPose[]).includes(pose) ? pose : OFFERED_SIMULATOR_POSES[0];
}
