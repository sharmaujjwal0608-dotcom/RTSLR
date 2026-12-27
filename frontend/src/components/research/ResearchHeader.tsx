"use client";

import { Notice, PageHeader } from "@/components/ui";
import { defineMessages, useI18n, useMessages, type Locale } from "@/i18n";

const messages = defineMessages({
  en: {
    title: "R&D notes",
    lead: "The working notes behind RTSLR: how the pipeline is built, which models run, which sources were checked, what has been measured and what has not. Search the notes or pick a section to go straight to a model, a dataset or a source.",
    checked: "Published sources last checked",
    checkedLocal: "Datasets used, runs and roadmap last checked against local files",
    statusTitle: "No ISL model is validated yet",
    status:
      "The Studio runs one experimental ISL model. Its first test figures, with the limits of each test, are in the model explorer below. It has not been tested on enough new signers, so accuracy on people it has never seen is not known. Figures from other groups are labelled with their source. RTSLR is not suitable for medical, legal, emergency or other high-stakes communication.",
    languageTitle: "The notes are in English",
    language: "",
  },
  hi: {
    title: "शोध नोट्स",
    lead: "RTSLR के कामकाजी नोट्स: पाइपलाइन कैसे बनी है, कौन-से मॉडल चलते हैं, कौन-से स्रोत जाँचे गए, क्या मापा गया है और क्या नहीं। नोट्स में खोजें या कोई अनुभाग चुनें और सीधे किसी मॉडल, डेटासेट या स्रोत पर पहुँचें।",
    checked: "प्रकाशित स्रोत अंतिम बार जाँचे गए",
    checkedLocal: "उपयोग किए गए डेटासेट, रन और रोडमैप स्थानीय फ़ाइलों से अंतिम बार मिलाए गए",
    statusTitle: "अभी कोई ISL मॉडल प्रमाणित नहीं है",
    status:
      "स्टूडियो में एक प्रयोगात्मक ISL मॉडल चलता है। उसकी पहली जाँच के आँकड़े, हर जाँच की सीमाओं के साथ, नीचे मॉडल एक्सप्लोरर में हैं। उसकी जाँच पर्याप्त नए संकेतकर्ताओं पर नहीं हुई है, इसलिए जिन लोगों को उसने कभी नहीं देखा उन पर उसकी सटीकता पता नहीं है। दूसरे समूहों के आँकड़े अपने स्रोत के साथ दिखाए गए हैं। RTSLR चिकित्सा, क़ानूनी, आपातकालीन या दूसरी गंभीर बातचीत के लिए उपयुक्त नहीं है।",
    languageTitle: "टिप्पणियाँ अंग्रेज़ी में हैं",
    language:
      "इस पेज के शीर्षक और लेबल हिंदी में हैं। शोध अभिलेख — शीर्षक, सारांश, सीमाएँ, चेतावनियाँ और लाइसेंस की शब्दावली — अपनी मूल भाषा अंग्रेज़ी में ही दिखाए गए हैं, ताकि अनुवाद में उनका अर्थ न बदले।",
  },
});

/** "2026-11-21" as a date in words. The record's own text is shown when it is not a date. */
function formatDate(iso: string, locale: Locale): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

export type ResearchHeaderProps = {
  /** ISO date on which the published sources were last checked, from the research records. */
  checkedOn?: string;
  /** ISO date on which the used-by, run and roadmap records were checked against local files. */
  localCheckedOn?: string;
};

export function ResearchHeader({ checkedOn, localCheckedOn }: ResearchHeaderProps) {
  const t = useMessages(messages);
  const { locale } = useI18n();

  return (
    <PageHeader title={t.title} lead={t.lead}>
      <div className="flex max-w-narrow flex-col gap-5">
        {checkedOn || localCheckedOn ? (
          <ul className="flex flex-col gap-1 text-small text-muted">
            {checkedOn ? (
              <li>
                {t.checked}: <time dateTime={checkedOn}>{formatDate(checkedOn, locale)}</time>
              </li>
            ) : null}
            {localCheckedOn ? (
              <li>
                {t.checkedLocal}: <time dateTime={localCheckedOn}>{formatDate(localCheckedOn, locale)}</time>
              </li>
            ) : null}
          </ul>
        ) : null}
        <Notice tone="warning" title={t.statusTitle}>
          {t.status}
        </Notice>
        {locale === "hi" ? (
          <Notice tone="info" title={t.languageTitle}>
            {t.language}
          </Notice>
        ) : null}
      </div>
    </PageHeader>
  );
}
