"use client";

import { Camera, ListChecks, Repeat } from "lucide-react";
import { Button, Container, Notice, PageHeader, Tabs } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import { MeaningQuiz } from "./MeaningQuiz";
import { SelfPractice } from "./SelfPractice";
import { LearnNav, StorageNotice } from "./shared";

const messages = defineMessages({
  en: {
    title: "Practice",
    lead: "Three ways to practise. Only the first is marked right or wrong, because only meanings can be checked here.",
    tabsLabel: "Practice type",
    quizTab: "Meaning quiz",
    selfTab: "Self-check",
    cameraTab: "Camera",
    quizTitle: "Meaning quiz",
    selfTitle: "Self-check practice",
    cameraTitle: "Practise with the camera",
    cameraIntro:
      "The Studio is RTSLR's camera workspace. It can try to read ISL letters and some words as you sign them, and it can compare a sign with samples you record yourself. It cannot tell you whether a sign is correct ISL.",
    canTitle: "What the Studio can do",
    can1: "Try to read your signing with the experimental ISL model: the 26 letters and a fixed list of words.",
    can2: "Let you record your own samples of a sign, after you have learned it from the official dictionary or a teacher, and tell you whether a later attempt matches your own recording.",
    can3: "Run in your browser: the camera picture is handled on your device and is not uploaded.",
    cannotTitle: "What it cannot do",
    cannot1: "Tell you whether your sign is correct ISL. A match with your own samples only means you were consistent with yourself; if your recording was wrong, a matching attempt is wrong in the same way.",
    cannot2: "Read ISL without mistakes. The ISL model is experimental and not validated. It misreads signs, so a letter or word on the screen does not prove that you signed it correctly.",
    cannot3: "Replace a teacher or a fluent signer, who can see things a hand-tracking camera does not, such as facial expression and body position.",
    warningTitle: "Practice, not a check of your signing",
    warningBody:
      "Treat anything the Studio shows as a hint. Do not rely on it for medical, legal or emergency communication, or for anything else that matters.",
    openStudio: "Open Studio",
  },
  hi: {
    title: "अभ्यास",
    lead: "अभ्यास के तीन तरीके। केवल पहले में सही या ग़लत बताया जाता है, क्योंकि यहाँ केवल अर्थों की जाँच हो सकती है।",
    tabsLabel: "अभ्यास का प्रकार",
    quizTab: "अर्थ क्विज़",
    selfTab: "स्वयं-जाँच",
    cameraTab: "कैमरा",
    quizTitle: "अर्थ क्विज़",
    selfTitle: "स्वयं-जाँच अभ्यास",
    cameraTitle: "कैमरे के साथ अभ्यास करें",
    cameraIntro:
      "स्टूडियो RTSLR का कैमरा कार्यक्षेत्र है। आप संकेत करते हैं तो यह ISL के अक्षर और कुछ शब्द पढ़ने की कोशिश कर सकता है, और किसी संकेत की तुलना आपके अपने रिकॉर्ड किए नमूनों से कर सकता है। यह नहीं बता सकता कि संकेत सही ISL है या नहीं।",
    canTitle: "स्टूडियो क्या कर सकता है",
    can1: "प्रयोगात्मक ISL मॉडल से आपके संकेत पढ़ने की कोशिश करता है: 26 अक्षर और तय सूची के शब्द।",
    can2: "किसी संकेत को आधिकारिक शब्दकोश या शिक्षक से सीखने के बाद आपको उसके अपने नमूने रिकॉर्ड करने देता है, और बताता है कि बाद का प्रयास आपकी अपनी रिकॉर्डिंग से मेल खाता है या नहीं।",
    can3: "आपके ब्राउज़र में चलता है: कैमरे की तस्वीर आपके डिवाइस पर ही इस्तेमाल होती है और अपलोड नहीं की जाती।",
    cannotTitle: "यह क्या नहीं कर सकता",
    cannot1: "यह नहीं बता सकता कि आपका संकेत सही ISL है। अपने नमूनों से मेल खाने का अर्थ केवल इतना है कि आपने खुद को दोहराया; अगर आपकी रिकॉर्डिंग ग़लत थी, तो मेल खाता प्रयास भी उसी तरह ग़लत है।",
    cannot2: "बिना गलती के ISL नहीं पढ़ सकता। ISL मॉडल प्रयोगात्मक है और प्रमाणित नहीं है। वह संकेत ग़लत पढ़ता है, इसलिए स्क्रीन पर दिखा अक्षर या शब्द यह साबित नहीं करता कि आपने संकेत सही किया।",
    cannot3: "किसी शिक्षक या धाराप्रवाह संकेतकर्ता की जगह नहीं ले सकता, जो वह देख सकते हैं जो हाथ ट्रैक करने वाला कैमरा नहीं देखता, जैसे चेहरे के भाव और शरीर की स्थिति।",
    warningTitle: "अभ्यास, आपके संकेत की जाँच नहीं",
    warningBody:
      "स्टूडियो जो भी दिखाए उसे अंदाज़ा भर समझें। चिकित्सा, क़ानूनी या आपातकालीन बातचीत के लिए, या किसी और ज़रूरी काम के लिए इस पर निर्भर न रहें।",
    openStudio: "स्टूडियो खोलें",
  },
});

function CameraPractice() {
  const t = useMessages(messages);
  return (
    <div className="flex flex-col gap-8">
      <p className="max-w-reading text-body text-muted">{t.cameraIntro}</p>
      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="flex flex-col gap-3">
          <h3 className="text-h4 text-ink">{t.canTitle}</h3>
          <ul className="divide-y divide-line border-y border-line text-small text-ink">
            {[t.can1, t.can2, t.can3].map((line) => (
              <li key={line} className="py-3">
                {line}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-h4 text-ink">{t.cannotTitle}</h3>
          <ul className="divide-y divide-line border-y border-line text-small text-ink">
            {[t.cannot1, t.cannot2, t.cannot3].map((line) => (
              <li key={line} className="py-3">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Notice tone="warning" title={t.warningTitle}>
        {t.warningBody}
      </Notice>
      <div>
        <Button href="/studio" size="lg">
          {t.openStudio}
        </Button>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <h2 className="sr-only">{title}</h2>
      {children}
    </div>
  );
}

export function PracticeHub() {
  const t = useMessages(messages);
  return (
    <>
      <PageHeader title={t.title} lead={t.lead}>
        <LearnNav current="practice" />
      </PageHeader>
      <Container className="flex flex-col gap-8 pb-section-tight">
        <StorageNotice />
        <Tabs
          label={t.tabsLabel}
          items={[
            {
              id: "quiz",
              label: t.quizTab,
              icon: <ListChecks />,
              content: (
                <Panel title={t.quizTitle}>
                  <MeaningQuiz />
                </Panel>
              ),
            },
            {
              id: "self",
              label: t.selfTab,
              icon: <Repeat />,
              content: (
                <Panel title={t.selfTitle}>
                  <SelfPractice />
                </Panel>
              ),
            },
            {
              id: "camera",
              label: t.cameraTab,
              icon: <Camera />,
              content: (
                <Panel title={t.cameraTitle}>
                  <CameraPractice />
                </Panel>
              ),
            },
          ]}
        />
      </Container>
    </>
  );
}
