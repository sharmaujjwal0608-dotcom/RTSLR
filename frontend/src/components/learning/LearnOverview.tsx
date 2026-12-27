"use client";

import { STUDIO_HREF } from "@/components/layout/navigation";
import { Button, Container, ExternalLink, Heading, PageHeader, Section, TextLink } from "@/components/ui";
import { CATEGORIES, DICTIONARY_SOURCE, SIGNS } from "@/features/learning/content";
import { defineMessages, useMessages } from "@/i18n";
import { LetterGrid } from "./LetterFigures";
import { ProgressSummary } from "./ProgressSummary";
import { WordList } from "./WordList";
import { LearnNav, StorageNotice, fill } from "./shared";
import "./learn.css";

const messages = defineMessages({
  en: {
    title: "Learn ISL",
    lead: "The 26 letters of Indian Sign Language as drawings, and a list of {count} words and numbers in English and Hindi.",
    startLabel: "What you can do today",
    studioTitle: "Practise letters in the Studio",
    studioText: "Look at a letter below, then make it in front of your camera. The Studio tries to read it. It is experimental and not validated, so what it shows is a hint, not proof that you signed correctly.",
    studioAction: "Open Studio",
    quizTitle: "Meaning quiz",
    quizText: "Questions on what each word means in English and Hindi. It checks your memory of meanings, not your signing.",
    quizAction: "Start a quiz",
    listTitle: "Browse the word list",
    listText: "Search {count} words and numbers, save the ones you want, and rate yourself after you have looked a sign up.",
    listAction: "Go to the list",
    noPictures: "There are no pictures or videos of word signs here yet. To see how a word is signed, look it up in the official dictionary on the",
    dictionary: "ISLRTC website",
    newTab: "opens in a new tab",
    lettersTitle: "The 26 letters",
    lettersLead: "ISL letters mostly use two hands. Choose one to see it large.",
    wordsTitle: "Numbers and words",
  },
  hi: {
    title: "ISL सीखें",
    lead: "भारतीय सांकेतिक भाषा के 26 अक्षर चित्रों में, और {count} शब्दों और संख्याओं की सूची अंग्रेज़ी और हिंदी में।",
    startLabel: "आज आप क्या कर सकते हैं",
    studioTitle: "स्टूडियो में अक्षरों का अभ्यास करें",
    studioText: "नीचे कोई अक्षर देखें, फिर उसे अपने कैमरे के सामने बनाएँ। स्टूडियो उसे पढ़ने की कोशिश करता है। यह प्रयोगात्मक है और प्रमाणित नहीं है, इसलिए जो दिखे वह अंदाज़ा भर है, इस बात का प्रमाण नहीं कि आपने संकेत सही किया।",
    studioAction: "स्टूडियो खोलें",
    quizTitle: "अर्थ क्विज़",
    quizText: "हर शब्द के अंग्रेज़ी और हिंदी अर्थ पर प्रश्न। इससे अर्थों की याद परखी जाती है, संकेत करना नहीं।",
    quizAction: "क्विज़ शुरू करें",
    listTitle: "शब्द-सूची देखें",
    listText: "{count} शब्दों और संख्याओं में खोजें, जो चाहें उन्हें सहेजें, और संकेत देखने के बाद खुद को आँकें।",
    listAction: "सूची पर जाएँ",
    noPictures: "यहाँ शब्दों के संकेतों की तस्वीरें या वीडियो अभी नहीं हैं। कोई शब्द कैसे संकेत किया जाता है, यह आधिकारिक शब्दकोश में देखें:",
    dictionary: "ISLRTC वेबसाइट",
    newTab: "नए टैब में खुलता है",
    lettersTitle: "26 अक्षर",
    lettersLead: "ISL के अक्षर ज़्यादातर दोनों हाथों से बनते हैं। किसी एक को बड़ा देखने के लिए चुनें।",
    wordsTitle: "संख्याएँ और शब्द",
  },
});

const LIST_CATEGORIES = CATEGORIES.map((category) => category.id).filter((id) => id !== "alphabet");
const LIST_COUNT = SIGNS.filter((sign) => sign.category !== "alphabet").length;

/** `/learn`: what works today first, then the letters and the word list. */
export function LearnOverview() {
  const t = useMessages(messages);
  return (
    <>
      <PageHeader title={t.title} lead={fill(t.lead, { count: LIST_COUNT })}>
        <LearnNav current="overview" />
      </PageHeader>

      <Container className="flex flex-col gap-8 pb-section-tight">
        <StorageNotice />
        <div>
          <ol className="learn-activities" aria-label={t.startLabel}>
            <li>
              <Heading as="h2" size="h3">{t.studioTitle}</Heading>
              <p className="text-body text-muted">{t.studioText}</p>
              <Button href={STUDIO_HREF} variant="accent" className="mt-2">{t.studioAction}</Button>
            </li>
            <li>
              <Heading as="h2" size="h3">{t.quizTitle}</Heading>
              <p className="text-body text-muted">{t.quizText}</p>
              <TextLink href="/learn/practice" arrow>{t.quizAction}</TextLink>
            </li>
            <li>
              <Heading as="h2" size="h3">{t.listTitle}</Heading>
              <p className="text-body text-muted">{fill(t.listText, { count: LIST_COUNT })}</p>
              <TextLink href="/learn#words" arrow>{t.listAction}</TextLink>
            </li>
          </ol>
          <p className="max-w-reading border-t border-line pt-5 text-small text-muted">
            {t.noPictures}{" "}
            <ExternalLink href={DICTIONARY_SOURCE.url} newTabLabel={t.newTab}>{t.dictionary}</ExternalLink>
          </p>
        </div>
        <ProgressSummary />
      </Container>

      <section data-tone="brand" aria-labelledby="letters" className="learn-stage">
        <Container className="flex flex-col gap-6">
          <div className="flex max-w-3xl flex-col gap-2">
            <Heading as="h2" size="h2" id="letters" className="scroll-mt-24">{t.lettersTitle}</Heading>
            <p className="text-body text-muted">{t.lettersLead}</p>
          </div>
          <LetterGrid wide />
        </Container>
      </section>

      <Section id="words" title={t.wordsTitle} className="scroll-mt-16">
        <WordList categories={LIST_CATEGORIES} />
      </Section>
    </>
  );
}
