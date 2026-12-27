"use client";

import { Container, ExternalLink, Heading, PageHeader, Section } from "@/components/ui";
import {
  ALPHABET_CATEGORY_IDS,
  DICTIONARY_SOURCE,
  EVERYDAY_CATEGORY_IDS,
  type CategoryId,
} from "@/features/learning/content";
import { defineMessages, useMessages } from "@/i18n";
import { LessonList } from "./LessonList";
import { LetterGrid } from "./LetterFigures";
import { WordList } from "./WordList";
import { LearnNav, StorageNotice } from "./shared";
import "./learn.css";

const messages = defineMessages({
  en: {
    alphabetTitle: "Letters and numbers",
    alphabetLead:
      "The 26 ISL letters as drawings and the numbers 0 to 9 as a list. Fingerspelling spells a word out letter by letter, for example a name.",
    lettersTitle: "The 26 letters",
    notAsl:
      "ISL fingerspelling is largely two-handed, like British Sign Language. It is not the one-handed alphabet of American Sign Language (ASL), which is common online and does not teach ISL letters.",
    numbersTitle: "Numbers",
    numbersLead: "The numbers are listed with their Hindi names. There are no drawings of them yet.",
    everydayTitle: "Everyday words",
    everydayLead: "Greetings, daily needs, family, question words, time and places, each with its English and Hindi meaning.",
    noPictures: "There are no pictures or videos of these signs here yet. To see how a word is signed, look it up in the official dictionary on the",
    dictionary: "ISLRTC website",
    newTab: "opens in a new tab",
    wordsTitle: "The words",
    lessonsTitle: "Go through them in order",
    lessonsLead: "A lesson shows one item at a time and remembers where you stopped.",
  },
  hi: {
    alphabetTitle: "अक्षर और संख्याएँ",
    alphabetLead:
      "ISL के 26 अक्षर चित्रों में और 0 से 9 तक की संख्याएँ सूची में। फ़िंगरस्पेलिंग में किसी शब्द, जैसे किसी नाम, को एक-एक अक्षर करके बताया जाता है।",
    lettersTitle: "26 अक्षर",
    notAsl:
      "ISL की फ़िंगरस्पेलिंग ज़्यादातर दोनों हाथों से होती है, ब्रिटिश सांकेतिक भाषा की तरह। यह अमेरिकी सांकेतिक भाषा (ASL) की एक हाथ वाली वर्णमाला नहीं है, जो इंटरनेट पर आम मिलती है और ISL के अक्षर नहीं सिखाती।",
    numbersTitle: "संख्याएँ",
    numbersLead: "संख्याएँ अपने हिंदी नामों के साथ सूची में हैं। इनके चित्र अभी नहीं हैं।",
    everydayTitle: "रोज़मर्रा के शब्द",
    everydayLead: "अभिवादन, रोज़ की ज़रूरतें, परिवार, प्रश्नवाचक शब्द, समय और स्थान; हर शब्द अंग्रेज़ी और हिंदी अर्थ के साथ।",
    noPictures: "यहाँ इन संकेतों की तस्वीरें या वीडियो अभी नहीं हैं। कोई शब्द कैसे संकेत किया जाता है, यह आधिकारिक शब्दकोश में देखें:",
    dictionary: "ISLRTC वेबसाइट",
    newTab: "नए टैब में खुलता है",
    wordsTitle: "शब्द",
    lessonsTitle: "इन्हें क्रम से देखें",
    lessonsLead: "पाठ एक बार में एक आइटम दिखाता है और याद रखता है कि आप कहाँ रुके थे।",
  },
});

const NUMBERS: readonly CategoryId[] = ["numbers"];

export type CategoryStudyProps = { variant: "alphabet" | "everyday" };

/** `/learn/alphabet` and `/learn/everyday`: the letters or the words, then their lessons. */
export function CategoryStudy({ variant }: CategoryStudyProps) {
  const t = useMessages(messages);
  const lessons = (categories: readonly CategoryId[]) => (
    <Section tone="surface" spacing="tight" title={t.lessonsTitle} lead={t.lessonsLead} titleSize="h3">
      <LessonList categories={categories} />
    </Section>
  );

  if (variant === "alphabet") {
    return (
      <>
        <PageHeader title={t.alphabetTitle} lead={t.alphabetLead}>
          <LearnNav current="alphabet" />
        </PageHeader>
        <section data-tone="brand" aria-labelledby="letters" className="learn-stage">
          <Container className="flex flex-col gap-6">
            <div className="flex max-w-3xl flex-col gap-2">
              <Heading as="h2" size="h2" id="letters">{t.lettersTitle}</Heading>
              <p className="text-body text-muted">{t.notAsl}</p>
            </div>
            <LetterGrid wide />
          </Container>
        </section>
        <Section spacing="tight" title={t.numbersTitle} lead={t.numbersLead} titleSize="h3">
          <StorageNotice className="mb-6" />
          <WordList categories={NUMBERS} plain />
        </Section>
        {lessons(ALPHABET_CATEGORY_IDS)}
      </>
    );
  }

  return (
    <>
      <PageHeader title={t.everydayTitle} lead={t.everydayLead}>
        <LearnNav current="everyday" />
      </PageHeader>
      <Container className="flex flex-col gap-8 pb-section-tight">
        <StorageNotice />
        <p className="max-w-reading text-small text-muted">
          {t.noPictures}{" "}
          <ExternalLink href={DICTIONARY_SOURCE.url} newTabLabel={t.newTab}>{t.dictionary}</ExternalLink>
        </p>
        <section aria-labelledby="words" className="flex flex-col gap-5">
          <Heading as="h2" size="h3" id="words">{t.wordsTitle}</Heading>
          <WordList categories={EVERYDAY_CATEGORY_IDS} />
        </section>
      </Container>
      {lessons(EVERYDAY_CATEGORY_IDS)}
    </>
  );
}
