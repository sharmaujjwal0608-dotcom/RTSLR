"use client";

import { Heading, Notice, PageHeader, Section, StatusPill, TextLink } from "@/components/ui";
import type { Tone } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import "./marketing.css";

export type Fit = "works" | "care" | "unsuitable";
type Situation = { title: string; situation: string; fit: Fit; reason: string };

const messages = defineMessages({
  en: {
    title: "What you can use RTSLR for today",
    lead: "Six everyday situations. Each one says whether RTSLR works for it today, needs care or is not suitable, and why.",
    listLabel: "Six situations",
    fit: { works: "Works today", care: "With care", unsuitable: "Not suitable" } satisfies Record<Fit, string>,
    situations: [
      {
        title: "Practising ISL letters",
        situation: "You are learning the alphabet and want to see what a camera makes of your hand shapes.",
        fit: "works",
        reason: "It is practice, so a wrong letter costs nothing. The Studio shows which letter a model read. It does not tell you whether your sign is correct: that comes from people who sign.",
      },
      {
        title: "Showing what sign recognition is",
        situation: "A Deaf association or a student group runs a stall, a class or a talk about ISL and technology.",
        fit: "works",
        reason: "The simulator needs no camera, so nobody is filmed, and the Studio says that the model is experimental. It shows hand tracking, not how Deaf people sign.",
      },
      {
        title: "A few routine words at work",
        situation: "A Deaf employee and a hearing colleague who does not sign need to exchange a handful of words at a desk.",
        fit: "care",
        reason: "It reads one letter or one word at a time from a fixed list, with mistakes. Both people have to read the text and correct it, and it does not turn speech or text into signs.",
      },
      {
        title: "A handful of words at home",
        situation: "A family wants a few often-used words on a screen, including signs of their own.",
        fit: "care",
        reason: "Signs you record yourself are matched to your own samples. Samples made by one person often do not fit another person's hands, and poor light or fast movement adds mistakes.",
      },
      {
        title: "A hand shape exercise in class",
        situation: "A teacher at a school for Deaf children wants pupils to practise hand shapes between lessons.",
        fit: "care",
        reason: "The model makes mistakes, and it cannot judge a sign or a pupil's progress. A teacher who signs has to stay in charge.",
      },
      {
        title: "A ticket or enquiry counter",
        situation: "Someone comes to a counter where no member of staff signs.",
        fit: "unsuitable",
        reason: "The model is not validated and has not been tested with the public. Where a decision, a payment or a person's rights are involved, a wrong word does harm.",
      },
    ] satisfies Situation[],
    never: {
      title: "Never for medical, legal or emergency communication",
      text: "A consultation, a consent form, a police statement, a call for help: in all of these a wrong or missing word can cause real harm. RTSLR must not be relied on there.",
      notice: "Use a qualified interpreter. RTSLR does not replace one.",
    },
    more: { how: "How it works", studio: "Open Studio" },
  },
  hi: {
    title: "आज आप RTSLR का उपयोग किसलिए कर सकते हैं",
    lead: "रोज़मर्रा की छह स्थितियाँ। हर एक में लिखा है कि RTSLR आज उसके लिए काम करता है, सावधानी माँगता है या उपयुक्त नहीं है, और क्यों।",
    listLabel: "छह स्थितियाँ",
    fit: { works: "आज काम करता है", care: "सावधानी के साथ", unsuitable: "उपयुक्त नहीं" } satisfies Record<Fit, string>,
    situations: [
      {
        title: "ISL के अक्षरों का अभ्यास",
        situation: "आप वर्णमाला सीख रहे हैं और देखना चाहते हैं कि कैमरा आपके हाथों के आकार को क्या पढ़ता है।",
        fit: "works",
        reason: "यह अभ्यास है, इसलिए गलत अक्षर से कोई नुक़सान नहीं। स्टूडियो दिखाता है कि मॉडल ने कौन-सा अक्षर पढ़ा। वह यह नहीं बताता कि आपका संकेत सही है या नहीं: यह संकेत करने वाले लोग ही बता सकते हैं।",
      },
      {
        title: "यह दिखाना कि संकेत-पहचान क्या है",
        situation: "कोई बधिर संघ या विद्यार्थियों का समूह ISL और तकनीक पर स्टॉल, कक्षा या बातचीत रखता है।",
        fit: "works",
        reason: "सिम्युलेटर को कैमरा नहीं चाहिए, इसलिए किसी की तस्वीर नहीं ली जाती, और स्टूडियो बताता है कि मॉडल प्रयोगात्मक हैं। यह हाथों की ट्रैकिंग दिखाता है, यह नहीं कि बधिर लोग कैसे संकेत करते हैं।",
      },
      {
        title: "काम की जगह पर कुछ रोज़ के शब्द",
        situation: "एक बधिर कर्मचारी और एक सुनने वाले सहकर्मी को, जो संकेत नहीं जानते, मेज़ पर कुछ शब्दों का आदान-प्रदान करना है।",
        fit: "care",
        reason: "यह तय सूची से एक बार में एक अक्षर या एक शब्द पढ़ता है, और गलतियाँ करता है। दोनों को पाठ पढ़कर सुधारना होगा, और यह बोली या पाठ को संकेतों में नहीं बदलता।",
      },
      {
        title: "घर के कुछ गिने-चुने शब्द",
        situation: "एक परिवार चाहता है कि अक्सर काम आने वाले कुछ शब्द स्क्रीन पर आ सकें, उनके अपने संकेत भी।",
        fit: "care",
        reason: "आपके रिकॉर्ड किए संकेतों का मिलान आपके अपने नमूनों से होता है। एक व्यक्ति के नमूने अक्सर दूसरे के हाथों से मेल नहीं खाते, और कम रोशनी या तेज़ हरकत से गलतियाँ बढ़ती हैं।",
      },
      {
        title: "कक्षा में हस्त-आकार का अभ्यास",
        situation: "बधिर बच्चों के विद्यालय के एक शिक्षक चाहते हैं कि विद्यार्थी पाठों के बीच हस्त-आकारों का अभ्यास करें।",
        fit: "care",
        reason: "मॉडल गलतियाँ करता है, और किसी संकेत या विद्यार्थी की प्रगति को नहीं आँक सकता। संकेत जानने वाले शिक्षक की देखरेख ज़रूरी है।",
      },
      {
        title: "टिकट या पूछताछ काउंटर",
        situation: "कोई व्यक्ति ऐसे काउंटर पर आता है जहाँ कोई कर्मचारी संकेत नहीं जानता।",
        fit: "unsuitable",
        reason: "मॉडल प्रमाणित नहीं है और उसकी जाँच जनता के साथ नहीं हुई है। जहाँ कोई फ़ैसला, भुगतान या किसी के अधिकार जुड़े हों, वहाँ गलत शब्द नुक़सान करता है।",
      },
    ] satisfies Situation[],
    never: {
      title: "चिकित्सा, क़ानूनी या आपातकालीन बातचीत के लिए कभी नहीं",
      text: "डॉक्टर से परामर्श, सहमति का फ़ॉर्म, पुलिस को बयान, मदद की पुकार: इन सबमें एक गलत या छूटा हुआ शब्द असली नुक़सान कर सकता है। वहाँ RTSLR पर निर्भर नहीं रहना चाहिए।",
      notice: "योग्य दुभाषिए की मदद लें। RTSLR उसकी जगह नहीं लेता।",
    },
    more: { how: "यह कैसे काम करता है", studio: "स्टूडियो खोलें" },
  },
});

const fitTone: Record<Fit, Tone> = { works: "success", care: "warning", unsuitable: "danger" };

/** /use-cases: six situations in one list, each with one verdict and one reason. */
export function UseCasesPage() {
  const t = useMessages(messages);

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />

      <Section spacing="none" className="pb-section">
        <ul className="entry-list" aria-label={t.listLabel}>
          {t.situations.map((item) => (
            <li key={item.title}>
              <div className="flex flex-col gap-2">
                <Heading as="h2" size="h3">{item.title}</Heading>
                <p className="max-w-[44ch] text-body text-muted">{item.situation}</p>
              </div>
              <div className="flex flex-col items-start gap-3">
                <StatusPill tone={fitTone[item.fit]}>{t.fit[item.fit]}</StatusPill>
                <p className="max-w-reading text-body text-ink">{item.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section tone="surface" title={t.never.title} lead={t.never.text}>
        <Notice tone="danger" className="max-w-3xl">{t.never.notice}</Notice>
        <div className="mt-8 flex flex-col items-start">
          <TextLink href="/product" arrow>{t.more.how}</TextLink>
          <TextLink href="/studio" arrow>{t.more.studio}</TextLink>
        </div>
      </Section>
    </>
  );
}
