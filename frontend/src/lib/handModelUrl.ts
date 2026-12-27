/**
 * Address of the hand-tracking model file, for pages that only describe it.
 *
 * `features/tracking/landmarker.ts` holds the same rule next to the code that
 * loads the model. A page that imports it from there downloads the tracking
 * code as well, so pages without a camera read the address from this file.
 * handModelUrl.test.ts fails when the two stop agreeing.
 */
export const DEFAULT_HAND_MODEL_URL = "/models/mediapipe/float16-1/hand_landmarker.task";

export function getHandModelUrl(): string {
  return process.env.NEXT_PUBLIC_HAND_MODEL_URL || DEFAULT_HAND_MODEL_URL;
}
