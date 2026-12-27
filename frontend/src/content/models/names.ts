import { useMessages } from "@/i18n";

/**
 * The names of the models as people see them, in one place. No recognition code is imported here, so a page that only
 * names a model does not carry it. A test checks the ids and word counts against the real models.
 */
export type ModelKey = "stageA" | "own" | "asl" | "validated";

export const MODEL_KEYS: Readonly<Record<string, ModelKey>> = {
  "rtslr-isl-unified-stage-a": "stageA",
  "rtslr-isl-user-templates": "own",
  "rtslr-legacy-asl-rules": "asl",
  "rtslr-isl-static": "validated",
};

/** `{count}` in a name. */
export const MODEL_WORD_COUNTS: Partial<Record<ModelKey, number>> = { stageA: 52 };

export const MODEL_NAMES: { en: Record<ModelKey, string>; hi: Record<ModelKey, string> } = {
  en: {
    stageA: "ISL letters and {count} words (Stage A)",
    own: "Your own signs",
    asl: "ASL letters (simulator only)",
    validated: "Validated ISL model",
  },
  hi: {
    stageA: "ISL के अक्षर और {count} शब्द (Stage A)",
    own: "आपके अपने संकेत",
    asl: "ASL के अक्षर (केवल सिम्युलेटर)",
    validated: "प्रमाणित ISL मॉडल",
  },
};

/** The name of a model as the Studio shows it, in the language of the interface. */
export function useModelName(): (id: string, fallback?: string) => string {
  const names = useMessages(MODEL_NAMES);
  return (id, fallback = id) => {
    const key = MODEL_KEYS[id];
    if (!key) return fallback;
    return names[key].replace("{count}", String(MODEL_WORD_COUNTS[key] ?? ""));
  };
}
