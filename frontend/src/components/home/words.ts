import WORDS from "@/features/recognition/models/unified/words.json";

export type WordKey = keyof typeof WORDS;
export type WordTopic = "talking" | "people" | "places" | "work";

/**
 * The word signs of the 52-word model, sorted for reading. The words and their translations come from the model's own
 * list; words.test.ts fails when a word is missing here or no longer known by the model.
 */
export const WORD_TOPICS: Record<WordTopic, readonly WordKey[]> = {
  talking: [
    "hello", "good morning", "good afternoon", "good evening", "good night", "how are you", "thank you", "alright", "pleased",
    "i", "you", "he", "she", "it", "we", "you (plural)", "they",
  ],
  people: ["student", "teacher", "doctor", "patient", "police", "soldier", "lawyer", "priest", "waiter", "reporter", "artist", "actor", "author", "secretary", "manager"],
  places: [
    "house", "school", "university", "library", "hospital", "market", "store or shop", "restaurant", "bank", "temple", "park", "ground",
    "train station", "street or road", "city", "india", "location",
  ],
  work: ["job", "office", "court"],
};

export const wordText = (key: WordKey, locale: "en" | "hi"): string => WORDS[key][locale];
