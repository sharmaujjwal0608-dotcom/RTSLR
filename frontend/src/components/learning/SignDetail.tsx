"use client";

import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { useState } from "react";
import { STUDIO_HREF } from "@/components/layout/navigation";
import {
  Breadcrumb,
  Button,
  Container,
  DataRow,
  DefinitionList,
  ExternalLink,
  Heading,
  Notice,
  PageHeader,
} from "@/components/ui";
import { categoryHref, getSign, signHref, signsInCategory } from "@/features/learning/content";
import { drawnLetter } from "@/features/learning/letters";
import type { ModelSupport } from "@/features/learning/modelSupport";
import { BOX_INTERVAL_DAYS, type SelfRating } from "@/features/learning/srs";
import { useProgress } from "@/features/learning/useProgress";
import { defineMessages, useI18n, useMessages } from "@/i18n";
import { LetterStage } from "./LetterFigures";
import { SignMedia } from "./SignMedia";
import { FavouriteButton, StorageNotice, fill, useCategoryTitle, useReadableDay, useSignWords } from "./shared";
import "./learn.css";

const messages = defineMessages({
  en: {
    trail: "You are here",
    learn: "Learn ISL",
    letterTitle: "Letter {sign}",
    digitTitle: "Number {sign}",
    letterLead: "One of the 26 letters used for fingerspelling: spelling a name or a word letter by letter.",
    meaning: "Meaning",
    english: "English",
    hindi: "Hindi",
    hindiPending: "Not yet checked by a native reader",
    lookUpTitle: "Where to look it up",
    lookUpLetter:
      "To see the letter signed by a person, use the official dictionary of the Indian Sign Language Research and Training Centre (ISLRTC). The link opens the ISLRTC website. Find the dictionary there.",
    lookUpWord:
      "RTSLR has no picture or video of this sign yet. The official dictionary is published by the Indian Sign Language Research and Training Centre (ISLRTC). The link opens the ISLRTC website. Find the dictionary there and search for the word.",
    sourceLink: "ISLRTC website",
    newTab: "opens in a new tab",
    studioTitle: "In the Studio",
    readsLetter: "The Studio’s ISL model reads all 26 letters. Hold the letter still for half a second.",
    readsWord: "The Studio’s model has this word in its list. Sign the word, then lower your hands.",
    listedAs: "The model lists it under the name “{label}”.",
    readsNoWord: "The Studio’s model does not read this word.",
    readsNoDigit: "The Studio’s model does not read numbers.",
    limit: "The model is experimental and not validated. What the Studio shows is a hint, not proof that you signed correctly.",
    openStudio: "Open Studio",
    rateTitle: "Rate yourself",
    rateBody: "After you have looked the sign up and tried it, record how it went. This is your own judgement.",
    gotIt: "Got it",
    needPractice: "Need practice",
    lastRating: "Your last rating: {rating}. Next review: {due}.",
    savedToday: "Saved. It is due for practice again today.",
    savedTomorrow: "Saved. Next review tomorrow.",
    savedLater: "Saved. Next review in {days} days.",
    previous: "Previous: {word}",
    next: "Next: {word}",
    siblings: "More in this category",
    yours: "Your practice",
    keepTitle: "Keep it for later",
    keepBody: "Saved words are listed on the Progress page and can be shown alone in the word list.",
  },
  hi: {
    trail: "आप यहाँ हैं",
    learn: "ISL सीखें",
    letterTitle: "अक्षर {sign}",
    digitTitle: "संख्या {sign}",
    letterLead: "फ़िंगरस्पेलिंग के 26 अक्षरों में से एक: किसी नाम या शब्द को एक-एक अक्षर करके बताना।",
    meaning: "अर्थ",
    english: "अंग्रेज़ी",
    hindi: "हिंदी",
    hindiPending: "किसी मूल भाषी पाठक ने अभी नहीं जाँचा",
    lookUpTitle: "इसे कहाँ देखें",
    lookUpLetter:
      "अक्षर को किसी व्यक्ति द्वारा संकेत करते देखने के लिए भारतीय सांकेतिक भाषा अनुसंधान एवं प्रशिक्षण केंद्र (ISLRTC) का आधिकारिक शब्दकोश देखें। यह लिंक ISLRTC की वेबसाइट खोलता है। वहाँ शब्दकोश खोलें।",
    lookUpWord:
      "RTSLR के पास इस संकेत की तस्वीर या वीडियो अभी नहीं है। आधिकारिक शब्दकोश भारतीय सांकेतिक भाषा अनुसंधान एवं प्रशिक्षण केंद्र (ISLRTC) प्रकाशित करता है। यह लिंक ISLRTC की वेबसाइट खोलता है। वहाँ शब्दकोश खोलें और शब्द खोजें।",
    sourceLink: "ISLRTC वेबसाइट",
    newTab: "नए टैब में खुलता है",
    studioTitle: "स्टूडियो में",
    readsLetter: "स्टूडियो का ISL मॉडल सभी 26 अक्षर पढ़ता है। अक्षर को आधे सेकंड स्थिर रखें।",
    readsWord: "स्टूडियो के मॉडल की सूची में यह शब्द है। शब्द का संकेत करें, फिर हाथ नीचे करें।",
    listedAs: "मॉडल की सूची में यह “{label}” नाम से है।",
    readsNoWord: "स्टूडियो का मॉडल यह शब्द नहीं पढ़ता।",
    readsNoDigit: "स्टूडियो का मॉडल संख्याएँ नहीं पढ़ता।",
    limit: "मॉडल प्रयोगात्मक है और प्रमाणित नहीं है। स्टूडियो जो दिखाए वह अंदाज़ा भर है, इस बात का प्रमाण नहीं कि आपने संकेत सही किया।",
    openStudio: "स्टूडियो खोलें",
    rateTitle: "खुद को आँकें",
    rateBody: "संकेत देखने और आज़माने के बाद दर्ज करें कि कैसा रहा। यह आपका अपना आकलन है।",
    gotIt: "आ गया",
    needPractice: "और अभ्यास चाहिए",
    lastRating: "आपकी पिछली रेटिंग: {rating}। अगली बार: {due}।",
    savedToday: "सहेजा गया। यह आज फिर अभ्यास के लिए आएगा।",
    savedTomorrow: "सहेजा गया। अगली बार कल।",
    savedLater: "सहेजा गया। अगली बार {days} दिन बाद।",
    previous: "पिछला: {word}",
    next: "अगला: {word}",
    siblings: "इस श्रेणी में और",
    yours: "आपका अभ्यास",
    keepTitle: "बाद के लिए रखें",
    keepBody: "सहेजे गए शब्द प्रगति पेज पर दिखते हैं, और शब्दों की सूची में अकेले भी दिखाए जा सकते हैं।",
  },
});

export type SignDetailProps = {
  signId: string;
  /** Whether the model has the sign in its list: `modelSupport(sign)`, worked out by the page on the server. */
  support: ModelSupport;
};

/** `/learn/sign/[id]`: the drawing for a letter, then meaning, where to look it up, the Studio, and a self-rating. */
export function SignDetail({ signId, support }: SignDetailProps) {
  const t = useMessages(messages);
  const { locale } = useI18n();
  const { ready, state, store } = useProgress();
  const categoryTitle = useCategoryTitle();
  const signWords = useSignWords();
  const readableDay = useReadableDay();
  const [saved, setSaved] = useState("");

  const sign = getSign(signId);
  if (!sign) return null;

  const words = signWords(sign);
  const letter = sign.media ? null : drawnLetter(sign);
  const siblings = signsInCategory(sign.category);
  const position = siblings.findIndex((entry) => entry.id === sign.id);
  const previous = position > 0 ? siblings[position - 1] : undefined;
  const next = position < siblings.length - 1 ? siblings[position + 1] : undefined;
  const card = ready && Object.hasOwn(state.cards, sign.id) ? state.cards[sign.id] : undefined;

  const title =
    sign.kind === "letter"
      ? fill(t.letterTitle, { sign: sign.en })
      : sign.kind === "digit"
        ? fill(t.digitTitle, { sign: sign.en })
        : words.primary;
  const reads =
    support.reads === "letter"
      ? t.readsLetter
      : support.reads === "nothing"
        ? sign.kind === "digit"
          ? t.readsNoDigit
          : t.readsNoWord
        : t.readsWord;

  const rate = (rating: SelfRating) => {
    const days = BOX_INTERVAL_DAYS[store.rateSign(sign.id, rating).box];
    setSaved(days === 0 ? t.savedToday : days === 1 ? t.savedTomorrow : fill(t.savedLater, { days }));
  };

  const pictured = Boolean(letter || sign.media);

  const meaning = sign.kind === "letter" ? null : (
    <section className="flex flex-col gap-3">
      <Heading as="h2" size="h3">{t.meaning}</Heading>
      <DefinitionList>
        <DataRow label={t.english} value={<span lang="en">{sign.en}</span>} />
        <DataRow label={t.hindi} value={<span lang="hi">{sign.hi}</span>} detail={sign.hiReviewed ? undefined : t.hindiPending} />
      </DefinitionList>
    </section>
  );

  const lookUp = (
    <section className="flex flex-col gap-3">
      <Heading as="h2" size="h3">{t.lookUpTitle}</Heading>
      <p className="text-body text-muted">{letter ? t.lookUpLetter : t.lookUpWord}</p>
      <p className="text-body">
        <ExternalLink href={sign.source.url} newTabLabel={t.newTab}>{t.sourceLink}</ExternalLink>
      </p>
    </section>
  );

  const studio = (
    <section className="flex flex-col gap-3" data-reads={support.reads}>
      <Heading as="h2" size="h3">{t.studioTitle}</Heading>
      <p className="text-body text-ink">{reads}</p>
      {support.reads === "word" && support.listedAs ? (
        <p className="text-small text-muted">{fill(t.listedAs, { label: support.listedAs })}</p>
      ) : null}
      {support.reads === "nothing" ? null : (
        <>
          <p className="text-small text-muted">{t.limit}</p>
          <div className="mt-1">
            <Button href={STUDIO_HREF} variant="accent">{t.openStudio}</Button>
          </div>
        </>
      )}
    </section>
  );

  const rating = (
    <section className="flex flex-col gap-3">
      <Heading as="h2" size="h3">{t.rateTitle}</Heading>
      <p className="text-body text-muted">{t.rateBody}</p>
      <div className="flex flex-wrap gap-3">
        <Button leadingIcon={<Check />} onClick={() => rate("got-it")}>{t.gotIt}</Button>
        <Button variant="secondary" leadingIcon={<RotateCcw />} onClick={() => rate("need-practice")}>
          {t.needPractice}
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {saved ? <Notice tone="success" compact>{saved}</Notice> : null}
      </div>
      {card ? (
        <p className="text-caption text-muted">
          {fill(t.lastRating, { rating: card.lastRating === "got-it" ? t.gotIt : t.needPractice, due: readableDay(card.due) })}
        </p>
      ) : null}
    </section>
  );

  const siblingNav = previous || next ? (
    <nav aria-label={t.siblings} className="learn-sign-nav flex flex-wrap justify-between gap-3 border-t border-line pt-6">
      {previous ? (
        <Button variant="secondary" href={signHref(previous.id)} leadingIcon={<ArrowLeft />}>
          {fill(t.previous, { word: previous[locale] })}
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button variant="secondary" href={signHref(next.id)} icon={<ArrowRight />}>
          {fill(t.next, { word: next[locale] })}
        </Button>
      ) : null}
    </nav>
  ) : null;

  return (
    <>
      <PageHeader
        title={<span lang={sign.kind === "letter" || sign.kind === "digit" ? undefined : words.primaryLang}>{title}</span>}
        lead={sign.kind === "letter" ? t.letterLead : words.secondary ? <span lang={words.secondaryLang}>{words.secondary}</span> : undefined}
        actions={pictured ? <FavouriteButton sign={sign} /> : undefined}
        breadcrumb={
          <Breadcrumb
            label={t.trail}
            items={[
              { label: t.learn, href: "/learn" },
              { label: categoryTitle(sign.category), href: categoryHref(sign.category) },
              { label: title },
            ]}
          />
        }
      />

      {pictured ? (
        <Container className="learn-sign pb-section-tight" data-picture>
          {letter ? <LetterStage letter={letter} /> : <SignMedia sign={sign} showWord={false} />}
          <div className="flex max-w-reading min-w-0 flex-col gap-10">
            <StorageNotice />
            {meaning}
            {lookUp}
            {studio}
            {rating}
            {siblingNav}
          </div>
        </Container>
      ) : (
        /* No picture exists for a word or a number: what it means and where to see it on one side, your own practice on the other. */
        <Container className="learn-sign pb-section-tight" data-plain>
          <div className="flex min-w-0 flex-col gap-10">
            <StorageNotice />
            {meaning}
            {lookUp}
            {studio}
          </div>
          <aside aria-label={t.yours} className="learn-sign-yours flex min-w-0 flex-col gap-8">
            {rating}
            <section className="flex flex-col items-start gap-3 border-t border-line pt-6">
              <Heading as="h2" size="h4">{t.keepTitle}</Heading>
              <p className="text-small text-muted">{t.keepBody}</p>
              <FavouriteButton sign={sign} />
            </section>
          </aside>
          {siblingNav}
        </Container>
      )}
    </>
  );
}
