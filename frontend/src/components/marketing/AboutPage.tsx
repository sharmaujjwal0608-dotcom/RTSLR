"use client";

import { Heading, PageHeader, Section, TextLink } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import { isApiConfigured } from "@/lib/api";
import { FeedbackForm } from "./FeedbackForm";
import "./marketing.css";

type Part = { href: string; name: string; text: string };

const messages = defineMessages({
  en: {
    title: "Why we are building RTSLR for Indian Sign Language",
    lead: "We want talking to be easier between people who sign and people who do not. We start small: reading ISL letters and a fixed list of words in a browser, while the camera picture stays on your device.",
    why: {
      title: "ISL is its own language, and most tools were not made for it",
      paragraphs: [
        "Many hand-recognition demos are built around the one-handed alphabet of American Sign Language. ISL is a different language, and most of its letters are made with two hands.",
        "RTSLR itself began as a small demo of American Sign Language letters. It showed that hand tracking works in a browser, and that rules made for ASL cannot be passed off as ISL.",
        "A tool that is only given a new name for India would be wrong in ways its users cannot see. We would rather build less and say exactly what it is.",
      ],
    },
    exists: {
      title: "What exists today",
      lead: "Four parts, all running in your browser. The model is experimental and not validated.",
      parts: [
        { href: "/studio", name: "Studio", text: "Reads the 26 ISL letters and a fixed list of words from your camera, and lets you record your own signs." },
        { href: "/call", name: "Call", text: "One person signs, the other speaks or types, and both read the same text." },
        { href: "/learn", name: "Learn ISL", text: "The 26 letters as drawings, and a word list with practice. It has no pictures or videos of word signs yet." },
        { href: "/research", name: "R&D", text: "The method, the data, the tests and the open problems, written down." },
      ] satisfies Part[],
    },
    next: {
      title: "What is next",
      items: [
        { title: "A model that is tested properly", text: "With a written method, on enough people it has never seen. Until then every model stays labelled experimental." },
        { title: "Data given with consent", text: "From many different signers, so that a model does not work for a few people only." },
        { title: "Deaf signers as reviewers", text: "Decisions about signs, words and what counts as correct belong to people who sign. That work has not happened yet, and the first point depends on it." },
        { title: "Pictures or videos of signs for Learn ISL", text: "Only from a source that allows it and that people who sign trust." },
      ],
    },
    rules: {
      title: "Rules we keep",
      items: [
        { title: "Unknown is better than wrong", text: "When a model is not sure, it should say nothing." },
        { title: "No invented signs", text: "The letter drawings on this site were measured from photos of real signs, and their source is named beside them." },
        { title: "Limits in plain words", text: "A test figure is always shown with the limits of its test. Where something is unfinished, the page says so." },
        { title: "Deaf people are not one group", text: "People communicate in ISL and its regional forms, in speech, in writing or in a mix. No one tool suits everyone, and RTSLR does not claim to." },
      ],
    },
    contact: {
      title: "Tell us what is wrong or missing",
      text: "The form sends your message to the RTSLR feedback service, where it is stored. It has no field for a name or an address, so we cannot reply.",
    },
    credits: "Data, models and code we built on",
  },
  hi: {
    title: "हम भारतीय सांकेतिक भाषा के लिए RTSLR क्यों बना रहे हैं",
    lead: "हम चाहते हैं कि संकेत करने वाले और संकेत न जानने वाले लोगों के बीच बातचीत आसान हो। शुरुआत छोटी है: ब्राउज़र में ISL के अक्षर और तय सूची के शब्द पढ़ना, जबकि कैमरे की तस्वीर आपके डिवाइस पर ही रहती है।",
    why: {
      title: "ISL अपनी अलग भाषा है, और ज़्यादातर उपकरण इसके लिए नहीं बने",
      paragraphs: [
        "हाथ पहचानने वाले कई डेमो अमेरिकी सांकेतिक भाषा की एक हाथ वाली वर्णमाला पर बने हैं। ISL एक अलग भाषा है, और इसके ज़्यादातर अक्षर दो हाथों से बनते हैं।",
        "RTSLR खुद अमेरिकी सांकेतिक भाषा के अक्षरों के एक छोटे डेमो से शुरू हुआ था। उससे पता चला कि ब्राउज़र में हाथों की ट्रैकिंग काम करती है, और यह भी कि ASL के लिए बने नियमों को ISL कहकर नहीं चलाया जा सकता।",
        "जिस उपकरण को भारत के लिए बस नया नाम दे दिया जाए, वह ऐसे गलत होगा कि उपयोग करने वालों को पता भी न चले। हम कम बनाना और साफ़ बताना बेहतर समझते हैं कि वह क्या है।",
      ],
    },
    exists: {
      title: "आज क्या मौजूद है",
      lead: "चार हिस्से, सब आपके ब्राउज़र में चलते हैं। मॉडल प्रयोगात्मक है और प्रमाणित नहीं है।",
      parts: [
        { href: "/studio", name: "स्टूडियो", text: "आपके कैमरे से ISL के 26 अक्षर और तय सूची के शब्द पढ़ता है, और आपको अपने संकेत रिकॉर्ड करने देता है।" },
        { href: "/call", name: "कॉल", text: "एक व्यक्ति संकेत करता है, दूसरा बोलता या टाइप करता है, और दोनों वही पाठ पढ़ते हैं।" },
        { href: "/learn", name: "ISL सीखें", text: "26 अक्षर चित्रों में, और अभ्यास के साथ शब्दों की सूची। इसमें शब्दों के संकेतों की तस्वीरें या वीडियो अभी नहीं हैं।" },
        { href: "/research", name: "शोध", text: "तरीका, डेटा, जाँच और खुली समस्याएँ, लिखित रूप में।" },
      ] satisfies Part[],
    },
    next: {
      title: "आगे क्या है",
      items: [
        { title: "ठीक से जाँचा गया मॉडल", text: "लिखित तरीके से, ऐसे पर्याप्त लोगों पर जिन्हें उसने पहले नहीं देखा। तब तक हर मॉडल पर प्रयोगात्मक ही लिखा रहेगा।" },
        { title: "सहमति से दिया गया डेटा", text: "कई अलग-अलग संकेतकर्ताओं से, ताकि मॉडल केवल कुछ लोगों के लिए काम न करे।" },
        { title: "बधिर संकेतकर्ता समीक्षक के रूप में", text: "संकेतों, शब्दों और सही-गलत के फ़ैसले उन लोगों के हैं जो संकेत करते हैं। यह काम अभी नहीं हुआ है, और पहला बिंदु इसी पर टिका है।" },
        { title: "ISL सीखें के लिए संकेतों की तस्वीरें या वीडियो", text: "केवल ऐसे स्रोत से जो इसकी अनुमति देता हो और जिस पर संकेत करने वाले लोग भरोसा करते हों।" },
      ],
    },
    rules: {
      title: "नियम जिन पर हम चलते हैं",
      items: [
        { title: "गलत होने से बेहतर है कुछ न कहना", text: "जब मॉडल को पक्का पता न हो, तो उसे कुछ नहीं कहना चाहिए।" },
        { title: "कोई गढ़ा हुआ संकेत नहीं", text: "इस साइट पर अक्षरों के चित्र असली संकेतों की तस्वीरों से मापे गए हैं, और उनका स्रोत उनके पास लिखा है।" },
        { title: "सीमाएँ सीधे शब्दों में", text: "जाँच का हर आँकड़ा उस जाँच की सीमाओं के साथ दिखाया जाता है। जहाँ कुछ अधूरा है, पेज यही कहता है।" },
        { title: "बधिर लोग कोई एक समूह नहीं हैं", text: "लोग ISL और उसके क्षेत्रीय रूपों में, बोलकर, लिखकर या इनके मेल से बात करते हैं। कोई एक उपकरण सबके लिए ठीक नहीं बैठता, और RTSLR ऐसा दावा नहीं करता।" },
      ],
    },
    contact: {
      title: "बताएँ कि क्या गलत है या क्या छूट गया है",
      text: "यह फ़ॉर्म आपका संदेश RTSLR की फ़ीडबैक सेवा को भेजता है, जहाँ वह सहेजा जाता है। इसमें नाम या पते का कोई खाना नहीं है, इसलिए हम जवाब नहीं दे सकते।",
    },
    credits: "जिस डेटा, मॉडल और कोड पर यह बना है",
  },
});

function Points({ items }: { items: readonly { title: string; text: string }[] }) {
  return (
    <dl className="plain-points" data-ruled>
      {items.map((item) => (
        <div key={item.title}>
          <dt className="text-h4 text-ink">{item.title}</dt>
          <dd className="text-body text-muted">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** /about: why ISL, what exists, what is next. People are named here only when the owner supplies the text. */
export function AboutPage() {
  const t = useMessages(messages);

  return (
    <>
      <PageHeader title={t.title} lead={t.lead} />

      <Section spacing="none" className="pb-section" title={t.why.title}>
        <div className="flex max-w-reading flex-col gap-4">
          {t.why.paragraphs.map((paragraph, i) => (
            <p key={paragraph} className={i === 0 ? "text-lead text-ink" : "text-body text-muted"}>{paragraph}</p>
          ))}
        </div>
      </Section>

      <Section tone="surface" title={t.exists.title} lead={t.exists.lead}>
        <ul className="entry-list">
          {t.exists.parts.map((part) => (
            <li key={part.href}>
              <TextLink href={part.href} arrow className="self-start text-h4">{part.name}</TextLink>
              <p className="max-w-reading text-body text-muted">{part.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t.next.title}>
        <ul className="entry-list">
          {t.next.items.map((item) => (
            <li key={item.title}>
              <Heading as="h3" size="h4">{item.title}</Heading>
              <p className="max-w-reading text-body text-muted">{item.text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section tone="surface" title={t.rules.title}>
        <Points items={t.rules.items} />
        <TextLink href="/credits" arrow className="mt-8">{t.credits}</TextLink>
      </Section>

      {/* Shown only when a feedback service is configured. Without one there is no way to reach us yet, so nothing is offered. */}
      {isApiConfigured ? (
        <Section id="contact" title={t.contact.title} lead={t.contact.text}>
          <div className="max-w-reading">
            <FeedbackForm />
          </div>
        </Section>
      ) : null}
    </>
  );
}
