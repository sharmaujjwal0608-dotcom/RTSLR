/**
 * What RTSLR is built from, for the Credits page: datasets, the models trained on them, other people's models and
 * fonts. Code libraries are in libraries.json, written by scripts/list-library-credits.mjs.
 *
 * Every value here was copied from a file on disk and the file is named beside it. A value that no local file gives
 * is `null`; the page then says "not confirmed". Do not fill a gap from memory.
 *
 * Names of people, datasets and licences are not translated. Sentences are, and each has both languages.
 */
import type { ModelRecordKey } from "../research/system";

export type Text = { en: string; hi: string };

export type DatasetCredit = {
  id: string;
  name: string;
  /** How model files and model records spell it. credits.test.ts looks these up. */
  alsoNamed: readonly string[];
  /** As the source asks to be cited. */
  by: string | null;
  licence: string;
  url: string;
  /** Extra condition of the licence that changes what the data may be used for. */
  condition?: Text;
  usedFor: Text;
  changed: Text;
};

const POINTS_ONLY: Text = {
  en: "Only the points of the hands were measured from the photos. No photo is part of the site.",
  hi: "तस्वीरों से केवल हाथों के बिंदु मापे गए। कोई तस्वीर साइट का हिस्सा नहीं है।",
};

/**
 * Sources: RTSLR-V2/DATASET_REGISTRY.json and DATASET_LICENSES.json (licences, links), the `license` and
 * `attribution` fields of public/models/unified/student.json and unified_trial/student.json (authors of INCLUDE,
 * ISLAN and ISL-Connect, "landmarks extracted and augmented"), the dataset's own description.txt (NITJ) and README.md (ISL-Fingerspelling), and the header of
 * content/demo/islLetterPoses.ts (the drawings).
 */
export const DATASETS: readonly DatasetCredit[] = [
  {
    id: "include",
    name: "INCLUDE",
    alsoNamed: ["INCLUDE"],
    by: "A. Sridhar, R. G. Ganesan, P. Kumar, M. Khapra. “INCLUDE: A Large Scale Dataset for Indian Sign Language Recognition”, ACM Multimedia 2020",
    licence: "CC BY 4.0",
    url: "https://zenodo.org/records/4010759",
    usedFor: {
      en: "The word signs of the letters-and-words model.",
      hi: "अक्षर और शब्द वाले मॉडल के शब्द-संकेत।",
    },
    changed: {
      en: "Only the points of the hands and upper body were measured from the videos. No video is part of the site.",
      hi: "वीडियो से केवल हाथों और ऊपरी शरीर के बिंदु मापे गए। कोई वीडियो साइट का हिस्सा नहीं है।",
    },
  },
  {
    id: "isl_connect",
    name: "ISL-Connect",
    alsoNamed: ["ISL-Connect"],
    by: "S. Mouli, N. Raj K, A. Gupta et al. “ISL-Connect: A Large-Scale Real-World Indian Sign Language Dataset Collected from Deaf Signers”, arXiv:2612.32802, 2026",
    licence: "CC BY 4.0",
    url: "https://arxiv.org/abs/2612.32802",
    usedFor: {
      en: "109 of the word signs of the 139-word trial model.",
      hi: "139 शब्दों वाले परीक्षण मॉडल के 109 शब्द-संकेत।",
    },
    changed: {
      en: "Only the published points of the hands and upper body were used, converted to this project's own measurements. The model never saw its videos, and none is part of the site.",
      hi: "केवल हाथों और ऊपरी शरीर के प्रकाशित बिंदु लिए गए और इस प्रोजेक्ट के अपने मापों में बदले गए। मॉडल ने इसके वीडियो कभी नहीं देखे, और कोई वीडियो साइट का हिस्सा नहीं है।",
    },
  },
  {
    id: "islan",
    name: "ISLAN",
    alsoNamed: ["ISLAN"],
    by: "R. Elakkiya. Mendeley Data, V1, 2021, doi:10.17632/rc349j45m5.1",
    licence: "CC BY 4.0",
    url: "https://data.mendeley.com/datasets/rc349j45m5/1",
    usedFor: {
      en: "Letters of the letters-and-words model, and the hand drawings of most letters on this site.",
      hi: "अक्षर और शब्द वाले मॉडल के अक्षर, और इस साइट पर ज़्यादातर अक्षरों के हाथों के चित्र।",
    },
    changed: {
      en: "Only the points of the hands were measured from the photos, then varied for training. For the drawings, one photo per letter was measured, turned upright, centred and scaled. No photo is part of the site.",
      hi: "तस्वीरों से केवल हाथों के बिंदु मापे गए, फिर प्रशिक्षण के लिए उनमें बदलाव किए गए। चित्रों के लिए हर अक्षर की एक तस्वीर मापी गई, सीधी की गई, बीच में रखी गई और एक नाप में लाई गई। कोई तस्वीर साइट का हिस्सा नहीं है।",
    },
  },
  {
    id: "realsign",
    name: "RealSign",
    alsoNamed: ["RealSign"],
    by: "RealSign62 (the account that published it; no names are given)",
    licence: "CC0 1.0",
    url: "https://github.com/RealSign62/RealSign-Indian-Sign-Language-Dataset",
    usedFor: {
      en: "Letters of the letters-and-words model, and the hand drawings of C, J, L, Q, R, S and V.",
      hi: "अक्षर और शब्द वाले मॉडल के अक्षर, और C, J, L, Q, R, S और V के हाथों के चित्र।",
    },
    changed: {
      en: "Only the points of the hands were measured from the photos. For the drawings, one photo per letter was measured, centred and scaled. No photo is part of the site.",
      hi: "तस्वीरों से केवल हाथों के बिंदु मापे गए। चित्रों के लिए हर अक्षर की एक तस्वीर मापी गई, बीच में रखी गई और एक नाप में लाई गई। कोई तस्वीर साइट का हिस्सा नहीं है।",
    },
  },
  {
    id: "hannure",
    name: "Indian-Sign-Language-dataset",
    alsoNamed: ["Indian-Sign-Language-dataset by A. Hannure", "Hannure"],
    by: "A. Hannure",
    licence: "Apache-2.0",
    url: "https://github.com/ayesha-hannure/Indian-Sign-Language-dataset",
    usedFor: {
      en: "Letters of the letters-and-words model.",
      hi: "अक्षर और शब्द वाले मॉडल के अक्षर।",
    },
    changed: POINTS_ONLY,
  },
  {
    id: "nitj",
    name: "NITJ-ISLC-CB",
    alsoNamed: ["NITJ ISL", "NITJ"],
    by: "N. Bahia. “NITJ-ISLC-CB sign language character dataset”, version 1, Zenodo, 2026",
    licence: "CC BY 4.0",
    url: "https://doi.org/10.5281/zenodo.21713512",
    usedFor: {
      en: "Letters of the letters-and-words model. Only the public part of the dataset was used.",
      hi: "अक्षर और शब्द वाले मॉडल के अक्षर। डेटासेट का केवल सार्वजनिक हिस्सा इस्तेमाल हुआ।",
    },
    changed: POINTS_ONLY,
  },
];

export type ModelData = {
  /** The model did learn from data, but which data is not confirmed. */
  readonly unconfirmed?: true;
  /** Ids from DATASETS. Empty when the model learned from no dataset, or when the data is not confirmed. */
  datasets: readonly string[];
  note?: Text;
};

/**
 * The data behind each model of `MODEL_RECORDS` (content/research/system.ts), by record key. The page takes names
 * and versions from the records, so they always match the Studio.
 *
 * Sources: the `license` field of public/models/unified/student.json; the header of
 * features/recognition/models/fingerspelling/index.ts; reports/ALPHABET_TRAINING.md for the alphabet model.
 */
export const MODEL_DATA: Partial<Record<ModelRecordKey, ModelData>> = {
  isl_unified_a: { datasets: ["realsign", "hannure", "nitj", "include", "islan"] },
  isl_unified_trial: {
    datasets: ["realsign", "hannure", "nitj", "include", "islan", "isl_connect"],
    note: {
      en: "Also two alphabet videos of two people and two word videos of one person, all used with permission. Only the points of the hands and upper body were measured from them, and the videos are not part of the site.",
      hi: "साथ ही दो लोगों के वर्णमाला के दो वीडियो और एक व्यक्ति के शब्दों के दो वीडियो, सभी अनुमति के साथ। उनसे केवल हाथों और ऊपरी शरीर के बिंदु मापे गए, और वीडियो साइट का हिस्सा नहीं हैं।",
    },
  },
  own_signs: {
    datasets: [],
    note: {
      en: "No dataset. It knows only the samples you record, and they stay in your browser.",
      hi: "कोई डेटासेट नहीं। यह केवल आपके रिकॉर्ड किए नमूने जानता है, और वे आपके ब्राउज़र में ही रहते हैं।",
    },
  },
  legacy_asl: {
    datasets: [],
    note: {
      en: "No dataset. Its rules were written by hand for the first prototype.",
      hi: "कोई डेटासेट नहीं। इसके नियम पहले प्रोटोटाइप के लिए हाथ से लिखे गए थे।",
    },
  },
};

export type PartCredit = {
  id: string;
  name: string;
  by: string | null;
  licence: string | null;
  url: string | null;
  usedFor: Text;
  changed: Text;
};

const UNCHANGED: Text = { en: "Not changed.", hi: "कोई बदलाव नहीं।" };

/**
 * Models made by others that run in the browser.
 *
 * Sources: headers of features/tracking/landmarker.ts, pose.ts and features/pipeline/vision/face.ts ("the unchanged
 * float16 model from Google"; no licence is stated there or beside the files in public/models/mediapipe, so it is
 * null); STT_MODELS in features/call/speechToText.ts (licence), the README inside the model archive (copyright) and
 * scripts/fetch_stt_model.py (link, repacking).
 */
export const OTHER_MODELS: readonly PartCredit[] = [
  {
    id: "mediapipe-models",
    name: "MediaPipe Hand Landmarker, Pose Landmarker and Face Landmarker",
    by: "Google",
    licence: null,
    url: "https://mediapipe.dev",
    usedFor: {
      en: "Finding the points of the hands and the upper body in the camera picture. The face part is not used at present.",
      hi: "कैमरे की तस्वीर में हाथों और ऊपरी शरीर के बिंदु ढूँढना। चेहरे वाला हिस्सा अभी इस्तेमाल नहीं होता।",
    },
    changed: UNCHANGED,
  },
  {
    id: "vosk-model",
    name: "vosk-model-small-en-us-0.15",
    by: "Alpha Cephei Inc.",
    licence: "Apache-2.0",
    url: "https://alphacephei.com/vosk/models",
    usedFor: {
      en: "Turning English speech into text on your device, in Call.",
      hi: "कॉल में अंग्रेज़ी बोली को आपके डिवाइस पर ही पाठ में बदलना।",
    },
    changed: {
      en: "Packed into a different archive format. The model itself is not changed.",
      hi: "इसे दूसरे आर्काइव फ़ॉर्मैट में पैक किया गया। मॉडल में कोई बदलाव नहीं।",
    },
  },
];

/**
 * Sources: app/fonts/astryx/outfit.LICENSE.txt and SOURCE.md for Outfit. Noto Sans Devanagari and IBM Plex Mono are
 * fetched by next/font at build time (app/layout.tsx) and no file in the project states their author or licence:
 * M00 confirmed both on the web on 2026-12-26, at the pages linked below.
 */
export const FONTS: readonly PartCredit[] = [
  {
    id: "outfit",
    name: "Outfit",
    by: "The Outfit Project Authors",
    licence: "SIL Open Font License 1.1",
    url: "https://github.com/Outfitio/Outfit-Fonts",
    usedFor: { en: "English text.", hi: "अंग्रेज़ी पाठ।" },
    changed: UNCHANGED,
  },
  {
    id: "noto-sans-devanagari",
    name: "Noto Sans Devanagari",
    by: "The Noto Project Authors",
    licence: "SIL Open Font License 1.1",
    url: "https://fontsource.org/fonts/noto-sans-devanagari/about",
    usedFor: { en: "Hindi text.", hi: "हिंदी पाठ।" },
    changed: UNCHANGED,
  },
  {
    id: "ibm-plex-mono",
    name: "IBM Plex Mono",
    by: "IBM Corp.",
    licence: "SIL Open Font License",
    url: "https://github.com/ibm/plex",
    usedFor: { en: "Scores, timers and codes.", hi: "स्कोर, टाइमर और कोड।" },
    changed: UNCHANGED,
  },
];
