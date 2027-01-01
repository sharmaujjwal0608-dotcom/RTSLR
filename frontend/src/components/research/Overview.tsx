"use client";

import { ASSUMPTIONS, ESTABLISHED_FACTS } from "@/content/research/notes";
import { defineMessages, useMessages } from "@/i18n";
import { DocSection, Fact, HashLink, Mono, ReferenceLink, SubHeading } from "./parts";

export const overviewMessages = defineMessages({
  en: {
    goalTitle: "What RTSLR is trying to do",
    goal1:
      "RTSLR aims to recognise Indian Sign Language (ISL) from an ordinary camera, in the browser, without sending video anywhere. Hand landmarks are extracted on the device and classified there.",
    goal2:
      "The first milestone was deliberately narrow: static ISL fingerspelling and digits, evaluated on signers the model has never seen. That evaluation has not been done yet. An experimental model now also reads a short window of hand and body movement, for letters and a fixed list of word signs. None of this is \"ISL recognition\" in general: grammar, facial expression and the use of space are not read.",
    goal3:
      "Today the pipeline runs end to end with two experimental ISL models, each for letters and a fixed list of words. A model built from samples a person records in their own browser can also run, and so can the old rules for ASL letters, which read the simulator too. No model is validated. Three earlier ISL models were removed in December 2026.",
    establishedTitle: "What is established",
    establishedIntro: "Statements read on a source that was opened. The ids link to the reference list.",
    assumedTitle: "What is assumed",
    assumedIntro:
      "These statements are used in planning but were not verified against a source. Each one names the work that would settle it.",
    assumptionsCaption: "Open and unsupported assumptions, from the research notes (section 9)",
    colWhy: "Why it is unverified",
    colResolve: "How to resolve it",
    noSource: "RTSLR dataset survey (see Dataset explorer)",
  },
  hi: {
    goalTitle: "RTSLR क्या करने की कोशिश कर रहा है",
    goal1:
      "RTSLR का लक्ष्य साधारण कैमरे से, ब्राउज़र के भीतर ही, भारतीय सांकेतिक भाषा (ISL) को पहचानना है — वीडियो कहीं भेजे बिना। हाथ के लैंडमार्क डिवाइस पर ही निकाले जाते हैं और वहीं वर्गीकृत होते हैं।",
    goal2:
      "पहला पड़ाव जान-बूझकर सीमित रखा गया था: स्थिर ISL फ़िंगरस्पेलिंग और अंक, जिनका मूल्यांकन ऐसे संकेतकर्ताओं पर हो जिन्हें मॉडल ने पहले कभी नहीं देखा। वह मूल्यांकन अभी नहीं हुआ है। एक प्रयोगात्मक मॉडल अब हाथों और शरीर की थोड़ी देर की गति भी पढ़ता है: अक्षरों और तय सूची के शब्दों के लिए। फिर भी यह सामान्य अर्थ में \"ISL पहचान\" नहीं है: व्याकरण, चेहरे के भाव और स्थान का उपयोग नहीं पढ़ा जाता।",
    goal3:
      "आज पाइपलाइन शुरू से अंत तक दो प्रयोगात्मक ISL मॉडलों के साथ चलती है, जो अक्षर और तय सूची के शब्द पढ़ते हैं। अपने ब्राउज़र में रिकॉर्ड किए गए नमूनों से बना मॉडल भी चल सकता है, और ASL अक्षरों के पुराने नियम भी, जो सिम्युलेटर को भी पढ़ते हैं। कोई भी मॉडल प्रमाणित नहीं है। तीन पुराने ISL मॉडल दिसंबर 2026 में हटा दिए गए।",
    establishedTitle: "क्या स्थापित है",
    establishedIntro: "ऐसे कथन जो खोले गए स्रोत पर पढ़े गए। आईडी संदर्भ सूची से जुड़ी हैं।",
    assumedTitle: "क्या माना गया है",
    assumedIntro:
      "ये कथन योजना बनाने में इस्तेमाल हुए हैं, पर किसी स्रोत से सत्यापित नहीं किए गए। हर कथन के साथ वह काम लिखा है जिससे वह तय होगा।",
    assumptionsCaption: "खुली और असमर्थित मान्यताएँ, शोध टिप्पणियों (अनुभाग 9) से",
    colWhy: "असत्यापित क्यों है",
    colResolve: "कैसे तय होगा",
    noSource: "RTSLR का डेटासेट सर्वेक्षण (डेटासेट एक्सप्लोरर देखें)",
  },
});

export function Overview() {
  const t = useMessages(overviewMessages);
  return (
    <DocSection id="overview">
      <div className="flex flex-col gap-14">
        <div>
          <SubHeading id="overview-goal">{t.goalTitle}</SubHeading>
          <div className="mt-4 flex max-w-reading flex-col gap-4 text-body text-ink">
            <p>{t.goal1}</p>
            <p>{t.goal2}</p>
            <p>{t.goal3}</p>
          </div>
        </div>

        <div>
          <SubHeading id="overview-established">{t.establishedTitle}</SubHeading>
          <p className="mt-3 max-w-reading text-body text-muted">{t.establishedIntro}</p>
          <ul className="mt-6 flex max-w-narrow flex-col border-t border-line">
            {ESTABLISHED_FACTS.map((fact) => (
              <li key={fact.statement} className="flex flex-col gap-2 border-b border-line py-4">
                <p lang="en" className="max-w-reading text-body text-ink">
                  {fact.statement}
                </p>
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  {fact.referenceIds.length > 0 ? (
                    fact.referenceIds.map((id) => <ReferenceLink key={id} id={id} />)
                  ) : (
                    <HashLink id="datasets" className="text-caption">
                      {t.noSource}
                    </HashLink>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <SubHeading id="overview-assumed">{t.assumedTitle}</SubHeading>
          <p className="mt-3 max-w-reading text-body text-muted">{t.assumedIntro}</p>
          <p className="mt-6 text-caption text-muted">{t.assumptionsCaption}</p>
          {/* A list, not a table: three columns of sentences cannot be read on a phone. */}
          <ol aria-label={t.assumptionsCaption} className="mt-3 flex max-w-narrow flex-col border-t border-line">
            {ASSUMPTIONS.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 border-b border-line py-4">
                <p className="flex items-baseline gap-3">
                  <Mono className="shrink-0 text-muted">{item.id}</Mono>
                  <span lang="en" className="text-body font-semibold text-ink">
                    {item.assumption}
                  </span>
                </p>
                <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                  <Fact label={t.colWhy}>
                    <span lang="en">{item.whyUnverified}</span>
                  </Fact>
                  <Fact label={t.colResolve}>
                    <span lang="en">{item.howToResolve}</span>
                  </Fact>
                </dl>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </DocSection>
  );
}
