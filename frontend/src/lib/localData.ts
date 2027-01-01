/**
 * The full "delete all my local data" routine (docs/SECURITY_PRIVACY.md §8).
 *
 * It imports the stores it has to empty, which is feature code. Load it with
 * `import("@/lib/localData")` at the moment the person confirms, never from a
 * file that every page downloads. The names are in ./storageKeys.ts and the
 * part that needs no feature code is in ./storedData.ts.
 */
import { progressStore } from "@/features/learning/progressStore";
import { getNotesStore } from "@/features/notes";
import { getSampleStore } from "@/features/recognition/sampleStore";
import { deleteStoredData, type DeleteReport } from "./storedData";

export type { DeleteReport };

export async function deleteAllLocalData(): Promise<DeleteReport> {
  const errors: string[] = [];
  // Empty the stores that are open in this page first, so that they do not
  // write their copy back and do not keep the sample database open.
  try {
    const samples = getSampleStore();
    await samples.clearAll();
    samples.close();
  } catch (e) {
    errors.push(`samples: ${(e as Error).message}`);
  }
  try {
    await getNotesStore().clearAll();
  } catch (e) {
    errors.push(`notes: ${(e as Error).message}`);
  }
  try {
    progressStore.reset();
  } catch (e) {
    errors.push(`learning: ${(e as Error).message}`);
  }
  const report = await deleteStoredData();
  return { ...report, errors: [...errors, ...report.errors] };
}
