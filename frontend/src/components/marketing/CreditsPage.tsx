"use client";

import type { ReactNode } from "react";
import { useModelName } from "@/content/models/names";
import { ExternalLink, PageHeader, Section, TextLink } from "@/components/ui";
import { DATASETS, FONTS, MODEL_DATA, OTHER_MODELS, type PartCredit, type Text } from "@/content/credits/credits";
import libraryList from "@/content/credits/libraries.json";
import { MODEL_RECORDS } from "@/content/research/system";
import { defineMessages, useI18n, useMessages } from "@/i18n";
import { isApiConfigured } from "@/lib/api";
import { InfoTable } from "./InfoTable";
import "./marketing.css";

const messages = defineMessages({
  en: {
    title: "Credits",
    lead: "RTSLR is built on data, models and code that other people shared. This page names each one, its licence and what we changed.",
    notConfirmed: "not confirmed",
    notConfirmedNote: "“Not confirmed” means that no file in this project states it. We do not guess.",
    newTab: "opens in a new tab",
    source: "Source",
    columns: { name: "Name", by: "By", licence: "Licence", usedFor: "Used for", changed: "What we changed" },
    datasets: {
      title: "Data the models learned from",
      lead: "No photo or video from any dataset is part of this site. The models hold only numbers learned from points on hands and bodies.",
      caption: "Datasets: who made each one, its licence, what RTSLR uses it for and what was changed",
    },
    models: {
      title: "Which model learned from which data",
      lead: "The names are the ones the Studio shows.",
      caption: "RTSLR models and the datasets each one was trained on",
      columns: { name: "Model", data: "Trained on", note: "Note" },
      version: "version",
      none: "No dataset",
    },
    otherModels: {
      title: "Models made by others",
      lead: "They run in your browser, like everything else.",
      caption: "Models made by others: who made each one, its licence, what RTSLR uses it for and what was changed",
    },
    fonts: {
      title: "Fonts",
      caption: "Fonts: who made each one, its licence, what RTSLR uses it for and what was changed",
    },
    libraries: {
      title: "Code libraries",
      lead: "Listed from the project's own package files. None of them was changed.",
      caption: "Code libraries: version, who made each one and its licence",
      columns: { name: "Library", version: "Version", by: "By", licence: "Licence" },
    },
    mistake: "Found a mistake or a missing credit?",
    mistakeLink: "Tell us on the About page",
  },
  hi: {
    title: "श्रेय",
    lead: "RTSLR उस डेटा, उन मॉडलों और उस कोड पर बना है जो दूसरों ने साझा किया। यह पेज हर एक का नाम, उसका लाइसेंस और हमारे किए बदलाव बताता है।",
    notConfirmed: "पुष्टि नहीं हुई",
    notConfirmedNote: "“पुष्टि नहीं हुई” का मतलब है कि इस परियोजना की किसी फ़ाइल में यह नहीं लिखा है। हम अंदाज़ा नहीं लगाते।",
    newTab: "नए टैब में खुलता है",
    source: "स्रोत",
    columns: { name: "नाम", by: "किसने बनाया", licence: "लाइसेंस", usedFor: "किस काम आता है", changed: "हमने क्या बदला" },
    datasets: {
      title: "वह डेटा जिससे मॉडलों ने सीखा",
      lead: "किसी भी डेटासेट की कोई तस्वीर या वीडियो इस साइट का हिस्सा नहीं है। मॉडलों में केवल वे संख्याएँ हैं जो हाथों और शरीर के बिंदुओं से सीखी गईं।",
      caption: "डेटासेट: हर एक किसने बनाया, उसका लाइसेंस, RTSLR उसे किस काम में लेता है और क्या बदला गया",
    },
    models: {
      title: "किस मॉडल ने किस डेटा से सीखा",
      lead: "नाम वही हैं जो स्टूडियो दिखाता है।",
      caption: "RTSLR के मॉडल और वे डेटासेट जिन पर हर एक प्रशिक्षित हुआ",
      columns: { name: "मॉडल", data: "किस पर प्रशिक्षित", note: "टिप्पणी" },
      version: "संस्करण",
      none: "कोई डेटासेट नहीं",
    },
    otherModels: {
      title: "दूसरों के बनाए मॉडल",
      lead: "बाक़ी सब की तरह ये भी आपके ब्राउज़र में चलते हैं।",
      caption: "दूसरों के बनाए मॉडल: हर एक किसने बनाया, उसका लाइसेंस, RTSLR उसे किस काम में लेता है और क्या बदला गया",
    },
    fonts: {
      title: "फ़ॉन्ट",
      caption: "फ़ॉन्ट: हर एक किसने बनाया, उसका लाइसेंस, RTSLR उसे किस काम में लेता है और क्या बदला गया",
    },
    libraries: {
      title: "कोड लाइब्रेरी",
      lead: "यह सूची परियोजना की अपनी पैकेज फ़ाइलों से बनी है। इनमें से किसी में बदलाव नहीं किया गया।",
      caption: "कोड लाइब्रेरी: संस्करण, हर एक किसने बनाई और उसका लाइसेंस",
      columns: { name: "लाइब्रेरी", version: "संस्करण", by: "किसने बनाई", licence: "लाइसेंस" },
    },
    mistake: "कोई गलती या छूटा हुआ श्रेय मिला?",
    mistakeLink: "परिचय पेज पर हमें बताएँ",
  },
});

type CreditRow = Record<"name" | "by" | "licence" | "usedFor" | "changed", ReactNode>;

/** /credits: every dataset, model, font and library in the product, from content/credits. */
export function CreditsPage() {
  const t = useMessages(messages);
  const { locale } = useI18n();
  const modelName = useModelName();
  const say = (text: Text) => text[locale];
  const known = (value: string | null) => value ?? t.notConfirmed;
  const named = (name: string, url: string | null) =>
    url ? <ExternalLink href={url} newTabLabel={t.newTab}>{name}</ExternalLink> : name;

  const creditColumns = (["name", "by", "licence", "usedFor", "changed"] as const).map((id) => ({ id, header: t.columns[id] }));
  const partRow = (part: PartCredit): CreditRow => ({
    name: named(part.name, part.url),
    by: known(part.by),
    licence: known(part.licence),
    usedFor: say(part.usedFor),
    changed: say(part.changed),
  });

  const datasetRows: CreditRow[] = DATASETS.map((dataset) => ({
    name: named(dataset.name, dataset.url),
    by: known(dataset.by),
    licence: dataset.condition ? `${dataset.licence}. ${say(dataset.condition)}` : dataset.licence,
    usedFor: say(dataset.usedFor),
    changed: say(dataset.changed),
  }));

  const modelRows = MODEL_RECORDS.flatMap((record) => {
    const data = MODEL_DATA[record.key];
    if (!record.exists || !data) return [];
    const datasets = data.datasets.map((id) => DATASETS.find((dataset) => dataset.id === id)!);
    // The name the Studio's model list shows, in the language of the page.
    const name = record.id ? modelName(record.id, record.name) : record.name;
    return [{
      name: record.version ? `${name} (${t.models.version} ${record.version})` : name,
      data: datasets.length > 0 ? datasets.map((dataset) => `${dataset.name} (${dataset.licence})`).join(", ") : data.unconfirmed ? t.notConfirmed : t.models.none,
      note: data.note ? say(data.note) : "",
    }];
  });
  const modelColumns = (["name", "data", "note"] as const).map((id) => ({ id, header: t.models.columns[id] }));

  const libraryColumns = (["name", "version", "by", "licence"] as const).map((id) => ({ id, header: t.libraries.columns[id] }));
  const libraryRows = libraryList.libraries.map((library) => ({
    name: named(library.name, library.url),
    version: library.version,
    by: known(library.author),
    licence: known(library.licence),
  }));

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />

      <Section spacing="none" className="pb-section" title={t.datasets.title} lead={t.datasets.lead}>
        <InfoTable caption={t.datasets.caption} columns={creditColumns} rows={datasetRows} />
      </Section>

      <Section tone="surface" title={t.models.title} lead={t.models.lead}>
        <InfoTable caption={t.models.caption} columns={modelColumns} rows={modelRows} />
      </Section>

      <Section title={t.otherModels.title} lead={t.otherModels.lead}>
        <InfoTable caption={t.otherModels.caption} columns={creditColumns} rows={OTHER_MODELS.map(partRow)} />
      </Section>

      <Section tone="surface" title={t.fonts.title}>
        <InfoTable caption={t.fonts.caption} columns={creditColumns} rows={FONTS.map(partRow)} />
      </Section>

      <Section title={t.libraries.title} lead={t.libraries.lead}>
        <InfoTable caption={t.libraries.caption} columns={libraryColumns} rows={libraryRows} />
        <p className="mt-8 max-w-reading text-small text-muted">{t.notConfirmedNote}</p>
        {/* The form on About exists only when a feedback service is configured: no service, no promise. */}
        {isApiConfigured ? (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 text-small text-muted">
            {t.mistake} <TextLink href="/about#contact">{t.mistakeLink}</TextLink>
          </p>
        ) : null}
      </Section>
    </>
  );
}
