/**
 * Every name RTSLR uses in browser storage, in one place.
 *
 * This file imports nothing, so a page can read a key without downloading
 * feature code. What is stored under these names is deleted by
 * ./storedData.ts (and ./localData.ts, which also empties the open stores).
 *
 * New storage: add its name here. storageKeys.test.ts fails when a "rtslr."
 * name is written anywhere else in src without being listed in this file.
 */

/** Every localStorage key starts with this. Deletion removes all keys that do. */
export const STORAGE_PREFIX = "rtslr.";

export const THEME_KEY = "rtslr.theme";
export const LOCALE_KEY = "rtslr.locale";

/* Studio settings (components/studio/StudioClient.tsx). */
export const STUDIO_SETTINGS_KEY = "rtslr.studio.settings";
export const WORD_DELAY_KEY = "rtslr.studio.unifiedWordDelay";
export const WORD_SCORE_KEY = "rtslr.studio.unifiedWordScore";

/** The sign model chosen in My space (components/space/SignCamera.tsx). */
export const SPACE_MODEL_KEY = "rtslr.space.model";

/** Settings of a model that was removed. Nothing writes them now; they stay listed so that older ones are deleted too. */
const RETIRED_KEYS = [
  "rtslr.studio.fingerspellingMinScore",
  "rtslr.studio.fingerspellingPipeline",
  "rtslr.studio.fingerspellingFace",
] as const;

/*
 * The features below define these names themselves. The values are repeated
 * here so that this file stays free of imports; the test checks they agree.
 */

/** TRANSCRIPT_STORAGE_KEYS in features/language/sessionHistory.ts. */
const TRANSCRIPT_KEYS = [
  "rtslr.transcript.keepHistory",
  "rtslr.transcript.history",
  "rtslr.transcript.outputLanguage",
] as const;

/** LEARNING_STORAGE_KEYS in features/learning/progressStore.ts. */
const LEARNING_KEYS = ["rtslr.learning.progress", "rtslr.learning.probe"] as const;

export const LOCAL_STORAGE_KEYS: readonly string[] = [
  THEME_KEY,
  LOCALE_KEY,
  STUDIO_SETTINGS_KEY,
  WORD_DELAY_KEY,
  WORD_SCORE_KEY,
  SPACE_MODEL_KEY,
  ...RETIRED_KEYS,
  ...TRANSCRIPT_KEYS,
  ...LEARNING_KEYS,
];

/**
 * Name spaces a feature reserves (LEARNING_STORAGE_PREFIX). Code may name one
 * of these; every key inside it is still listed above.
 */
export const LOCAL_STORAGE_NAMESPACES: readonly string[] = ["rtslr.learning."];

/**
 * IndexedDB databases: the recorded samples (features/recognition/sampleStore.ts),
 * the notes of My space (features/notes/notesStore.ts)
 * and the speech-to-text model kept by the Call page's worker
 * (features/call/stt/voskClient.ts).
 */
export const INDEXED_DB_NAMES: readonly string[] = ["rtslr-samples", "rtslr-notes", "/vosk"];
