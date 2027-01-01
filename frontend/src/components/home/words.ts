import WORDS from "@/features/recognition/models/unified/words_trial.json";

export type WordKey = keyof typeof WORDS;
export type WordTopic = "talking" | "people" | "places" | "doing" | "things" | "describing" | "time" | "work";

/**
 * The word signs of the model the site opens with, sorted for reading. The words and their translations come from the
 * model's own list; words.test.ts fails when a word is missing here or no longer known by the model.
 */
export const WORD_TOPICS: Record<WordTopic, readonly WordKey[]> = {
  talking: [
    "hello", "namaste", "welcome", "good morning", "good afternoon", "good evening", "good night", "bye", "how are you", "my name is",
    "please", "sorry", "thank you", "thank you very much", "yes", "no", "alright", "pleased",
    "i", "you", "he", "she", "it", "we", "you (plural)", "they",
  ],
  people: [
    "mother", "father", "sister", "husband", "family", "friend", "baby", "child", "boy", "girl", "man", "woman", "student", "teacher",
    "doctor", "patient", "police", "soldier", "lawyer", "priest", "waiter", "reporter", "artist", "actor", "author", "secretary", "manager",
  ],
  places: [
    "house", "bathroom", "school", "university", "library", "hospital", "market", "store or shop", "restaurant", "bank", "temple", "park",
    "ground", "train station", "street or road", "city", "india", "location",
  ],
  doing: ["help", "give", "go", "wait", "sit", "eat", "drink", "open", "close", "call", "finish", "understand", "don't understand", "remember"],
  things: ["water", "tea", "food", "medicine", "book", "pen", "computer", "car", "bus", "price", "language", "sign"],
  describing: [
    "happy", "sad", "pain", "fear", "no fear", "peace", "good", "bad", "correct", "wrong", "easy", "difficult", "hard", "big", "small",
    "new", "old", "fast", "slow", "hot", "cold", "strong", "weak", "thin", "beautiful", "deaf", "hearing",
  ],
  time: ["time", "day", "morning", "today", "tomorrow", "yesterday", "again", "what", "where", "which", "why"],
  work: ["work", "job", "office", "court"],
};

export const wordText = (key: WordKey, locale: "en" | "hi"): string => WORDS[key][locale];
