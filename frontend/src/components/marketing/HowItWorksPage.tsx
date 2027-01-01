"use client";

import { SIMULATOR_DEMO_HREF, STUDIO_HREF } from "@/components/layout/navigation";
import { SignStage } from "@/components/stage/SignStage";
import { Button, Container, Heading, Lead, Notice, RevealGroup, Section, TextLink } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import { getHandModelUrl } from "@/lib/handModelUrl";
import { InfoTable } from "./InfoTable";
import "./marketing.css";

type ModelRow = Record<"model" | "reads" | "how" | "needs" | "limit", string>;
type DataRow = Record<"what" | "where" | "kept", string>;

const messages = defineMessages({
  en: {
    title: "How it works",
    lead: "Your camera sees your hands. The browser finds points on them, a model reads the points as a letter or a word, and the text appears. All of it happens on your device.",
    primary: "Open Studio",
    demo: "Try without a camera",
    stage: {
      figure: "Drawing of the ISL letter {letter}",
      inputLabel: "Spell a word in ISL",
      inputHint: "Letters A to Z",
      skipped: "Numbers and other characters are left out: the drawings cover the letters A to Z only.",
      play: "Show each letter",
      stop: "Stop",
      source: "A drawing, not live recognition. Hand shapes measured from photos in the ISLAN (CC BY 4.0) and RealSign (CC0) datasets.",
      credits: "Who made the datasets",
    },
    legendTitle: "What the drawing shows",
    legend: [
      { term: "Hands", text: "The shape of one letter. Most ISL letters use both hands." },
      { term: "Points", text: "21 on each hand. They are all a model gets: it never sees the picture." },
      { term: "Ring", text: "Fills while the letter is held still. In the Studio that takes about half a second." },
      { term: "Text", text: "A letter is added when the ring is full. A word is added when you lower your hands." },
    ],
    steps: {
      title: "Five steps, all inside your browser",
      lead: "The order matters: each step works only on what the step before it made.",
      items: [
        { title: "The camera starts", text: "Only when you press the button. It pauses when you hide the tab and stops when you leave the page." },
        { title: "Points are found", text: "The browser finds 21 points on each hand. For words it also finds your shoulders and wrists. Then the picture is dropped." },
        { title: "The points are described", text: "They are turned into numbers that say how the hands are shaped and, for words, how they move. Size and place in the picture are taken out." },
        { title: "A model gives scores", text: "Each letter and word the model knows gets a score. A score is not a probability, and the highest one can still be wrong." },
        { title: "A steady result becomes text", text: "A flicker is ignored. A letter must stay the same for a moment; a word is taken when your hands go down. Then you can edit the text, copy it or have it read aloud." },
      ],
    },
    models: {
      title: "What RTSLR can read",
      lead: "The Studio opens with the model for ISL letters and words. You can also choose American Sign Language (ASL) letters, or record your own signs. None of them is validated, so expect mistakes.",
      caption: "Models in the Studio: what each reads, how to sign for it, what it needs and its known limits",
      columns: { model: "Model", reads: "Reads", how: "How to sign", needs: "Needs", limit: "Known limits" },
      rows: [
        {
          model: "ISL letters and 139 words",
          reads: "The 26 letters, and 139 words such as Hello, Thank you, Yes, No and Help.",
          how: "Hold a letter still for about half a second. Sign a word, then lower your hands.",
          needs: "The live camera, with your head, shoulders and both hands in view.",
          limit: "On video clips of two people it had never seen, about 9 in 10 signs were right, for 109 words. Two people are too few to say more, and live use makes more mistakes. 15 other words it knows from one person only. Letters are read less well than words.",
        },
        {
          model: "ASL letters",
          reads: "The 26 letters of American Sign Language. No words, and not ISL.",
          how: "Hold the letter still with one hand for about a second.",
          needs: "One hand in view, upright and facing the camera.",
          limit: "Simple rules from the first version of RTSLR, never tested on real signers. Closed hands such as A, E, M, N, S and T are often mixed up.",
        },
        {
          model: "Your own signs",
          reads: "Still hand shapes that you record yourself, with one hand or two.",
          how: "Record a few samples of a shape, then hold the shape still.",
          needs: "Your hands in view. The samples are saved in this browser only.",
          limit: "It knows only what you recorded, the way you made it. It cannot tell whether a sign is correct, and it does not read movement.",
        },
      ] satisfies ModelRow[],
      simulator: "Without a camera, the simulator plays sample hands so that you can see the Studio work. It is a demo, not recognition, and the letters-and-words model does not run on it.",
      tested: "How the model was tested",
    },
    data: {
      title: "Your camera picture never leaves this device",
      lead: "Recognition has no server. Only the text of a call travels: to everyone who has the room's link or code, through the server that runs RTSLR, and whoever runs that server can read it as it passes.",
      caption: "What happens to each kind of data: where it goes and whether it is kept",
      columns: { what: "What", where: "Where it goes", kept: "Is it kept?" },
      rows: [
        { what: "Camera picture", where: "Nowhere. It is read inside this browser tab.", kept: "No. Each picture is dropped as soon as its points are found. No video is recorded." },
        { what: "Hand points", where: "Nowhere.", kept: "Only inside the samples you record for your own signs." },
        { what: "Transcript", where: "Nowhere, unless you copy or export it yourself.", kept: "Until you close or reload the page. Longer only if you switch on “Keep history on this device”." },
        { what: "Your own signs", where: "Nowhere, unless you export them as a file yourself.", kept: "In this browser, until you delete them." },
        { what: "Your notes in My space", where: "Nowhere, unless you save a copy as files yourself.", kept: "In this browser, until you delete them. Anyone who uses this browser can open them." },
        { what: "Call text", where: "To everyone who has the room's link or code, through the server that runs RTSLR. Whoever runs that server can read it as it passes.", kept: "Not on the server. It is gone when the page is closed." },
        { what: "Speech", where: "Your voice in a call is turned into text on this device. Text is read aloud by a voice on your device; if your browser has only an online voice, you are asked first, because the text then goes to the company that makes the voice.", kept: "No. There is no sound or video in a call." },
      ] satisfies DataRow[],
      incoming: "What comes to your device: the pages and the model files, all from this site.",
      incomingOther: "What comes to your device: the pages and the model files. The hand-tracking file comes from {host}; nothing from your camera is sent with that request.",
      remove: "“Delete my data” in the footer removes everything RTSLR saved in this browser.",
    },
    limits: {
      title: "What it cannot do yet",
      items: [
        { title: "Understand sentences", text: "ISL has its own grammar, and uses the face and the space around the signer. RTSLR reads one letter or one word at a time." },
        { title: "Keep up with fast signing", text: "Quick signs are missed or read as something else. Slow, clear signing works best." },
        { title: "Work the same for everyone", text: "Light, distance, the camera and the person all change the result. The model has not been tested on enough new people." },
        { title: "Turn text into signs", text: "It goes one way only: from signs to text." },
      ],
      warningTitle: "Not for medical, legal or emergency communication",
      warning: "A wrong or missing word can do real harm there. Use a qualified interpreter.",
    },
    more: { useCases: "Where it fits and where it does not", credits: "Data, models and code we built on" },
  },
  hi: {
    title: "यह कैसे काम करता है",
    lead: "आपका कैमरा आपके हाथ देखता है। ब्राउज़र उन पर बिंदु ढूँढता है, मॉडल उन बिंदुओं को अक्षर या शब्द के रूप में पढ़ता है, और पाठ दिखने लगता है। यह सब आपके डिवाइस पर ही होता है।",
    primary: "स्टूडियो खोलें",
    demo: "बिना कैमरे के आज़माएँ",
    stage: {
      figure: "ISL अक्षर {letter} का चित्र",
      inputLabel: "कोई शब्द ISL में देखें",
      inputHint: "अंग्रेज़ी अक्षर A से Z",
      skipped: "संख्याएँ और दूसरे चिह्न छोड़ दिए जाते हैं: चित्र केवल A से Z अक्षरों के हैं।",
      play: "हर अक्षर दिखाएँ",
      stop: "रोकें",
      source: "यह चित्र है, असली पहचान नहीं। हाथों के आकार ISLAN (CC BY 4.0) और RealSign (CC0) डेटासेट की तस्वीरों से मापे गए हैं।",
      credits: "डेटासेट किसने बनाए",
    },
    legendTitle: "चित्र में क्या दिखता है",
    legend: [
      { term: "हाथ", text: "एक अक्षर का आकार। ISL के ज़्यादातर अक्षर दोनों हाथों से बनते हैं।" },
      { term: "बिंदु", text: "हर हाथ पर 21। मॉडल को केवल यही मिलते हैं: वह तस्वीर कभी नहीं देखता।" },
      { term: "घेरा", text: "अक्षर को स्थिर रखने पर भरता है। स्टूडियो में इसमें लगभग आधा सेकंड लगता है।" },
      { term: "पाठ", text: "घेरा भरने पर अक्षर जुड़ता है। हाथ नीचे करने पर शब्द जुड़ता है।" },
    ],
    steps: {
      title: "पाँच चरण, सब आपके ब्राउज़र के भीतर",
      lead: "क्रम ज़रूरी है: हर चरण उसी पर काम करता है जो पिछले चरण ने बनाया।",
      items: [
        { title: "कैमरा शुरू होता है", text: "केवल तब, जब आप बटन दबाते हैं। टैब छिपाने पर यह रुक जाता है और पेज छोड़ने पर बंद हो जाता है।" },
        { title: "बिंदु ढूँढे जाते हैं", text: "ब्राउज़र हर हाथ पर 21 बिंदु ढूँढता है। शब्दों के लिए वह आपके कंधे और कलाइयाँ भी ढूँढता है। फिर तस्वीर छोड़ दी जाती है।" },
        { title: "बिंदुओं का विवरण बनता है", text: "इन्हें ऐसी संख्याओं में बदला जाता है जो बताती हैं कि हाथों का आकार कैसा है और, शब्दों के लिए, वे कैसे हिलते हैं। तस्वीर में हाथ का नाप और जगह हटा दी जाती है।" },
        { title: "मॉडल स्कोर देता है", text: "मॉडल जितने अक्षर और शब्द जानता है, हर एक को स्कोर मिलता है। स्कोर संभावना नहीं है, और सबसे ऊँचा स्कोर भी गलत हो सकता है।" },
        { title: "स्थिर नतीजा पाठ बनता है", text: "पल भर की झलक छोड़ दी जाती है। अक्षर को कुछ देर वही रहना चाहिए; शब्द तब लिया जाता है जब आपके हाथ नीचे जाते हैं। फिर आप पाठ बदल सकते हैं, कॉपी कर सकते हैं या सुन सकते हैं।" },
      ],
    },
    models: {
      title: "RTSLR क्या पढ़ सकता है",
      lead: "स्टूडियो ISL के अक्षरों और शब्दों वाले मॉडल के साथ खुलता है। आप अमेरिकी सांकेतिक भाषा (ASL) के अक्षर भी चुन सकते हैं, या अपने संकेत रिकॉर्ड कर सकते हैं। इनमें से कोई भी प्रमाणित नहीं है, इसलिए गलतियाँ होंगी।",
      caption: "स्टूडियो के मॉडल: हर एक क्या पढ़ता है, उसके लिए संकेत कैसे करें, उसे क्या चाहिए और उसकी ज्ञात सीमाएँ",
      columns: { model: "मॉडल", reads: "क्या पढ़ता है", how: "संकेत कैसे करें", needs: "क्या चाहिए", limit: "ज्ञात सीमाएँ" },
      rows: [
        {
          model: "ISL के अक्षर और 139 शब्द",
          reads: "26 अक्षर, और 139 शब्द, जैसे नमस्ते, धन्यवाद, हाँ, नहीं और मदद।",
          how: "अक्षर को लगभग आधा सेकंड स्थिर रखें। शब्द का संकेत करें, फिर हाथ नीचे कर लें।",
          needs: "चालू कैमरा, जिसमें सिर, कंधे और दोनों हाथ दिखें।",
          limit: "जिन दो लोगों को इसने पहले नहीं देखा था, उनके वीडियो में 109 शब्दों के 10 में से लगभग 9 संकेत सही पढ़े गए। दो लोग इतने कम हैं कि इससे ज़्यादा नहीं कहा जा सकता, और कैमरे के सामने गलतियाँ ज़्यादा होती हैं। 15 और शब्द इसने केवल एक ही व्यक्ति से सीखे हैं। अक्षर यह शब्दों से कम सही पढ़ता है।",
        },
        {
          model: "ASL के अक्षर",
          reads: "अमेरिकी सांकेतिक भाषा के 26 अक्षर। कोई शब्द नहीं, और यह ISL नहीं है।",
          how: "एक हाथ से अक्षर को लगभग एक सेकंड स्थिर रखें।",
          needs: "तस्वीर में एक हाथ, सीधा और कैमरे की ओर।",
          limit: "RTSLR के पहले संस्करण के सरल नियम, जिनकी असली लोगों के संकेतों पर कभी जाँच नहीं हुई। A, E, M, N, S और T जैसे बंद हाथ वाले अक्षर अक्सर आपस में मिल जाते हैं।",
        },
        {
          model: "आपके अपने संकेत",
          reads: "हाथ की स्थिर मुद्राएँ, जो आप खुद रिकॉर्ड करते हैं, एक हाथ या दो हाथों से।",
          how: "किसी मुद्रा के कुछ नमूने रिकॉर्ड करें, फिर मुद्रा को स्थिर रखें।",
          needs: "आपके हाथ दिखने चाहिए। नमूने केवल इसी ब्राउज़र में सहेजे जाते हैं।",
          limit: "यह केवल वही जानता है जो आपने रिकॉर्ड किया, जैसे आपने बनाया। यह नहीं बता सकता कि संकेत सही है या नहीं, और हरकत नहीं पढ़ता।",
        },
      ] satisfies ModelRow[],
      simulator: "कैमरे के बिना, सिम्युलेटर नमूने के हाथ चलाता है, ताकि आप स्टूडियो को काम करते देख सकें। यह डेमो है, पहचान नहीं, और अक्षर और शब्द वाला मॉडल इस पर नहीं चलता।",
      tested: "मॉडल की जाँच कैसे हुई",
    },
    data: {
      title: "आपके कैमरे की तस्वीर इस डिवाइस से बाहर नहीं जाती",
      lead: "पहचान के लिए कोई सर्वर नहीं है। केवल कॉल का पाठ बाहर जाता है: हर उस व्यक्ति तक जिसके पास रूम का लिंक या कोड है, उस सर्वर से होकर जिस पर RTSLR चलता है, और सर्वर चलाने वाला उसे गुज़रते समय पढ़ सकता है।",
      caption: "हर तरह के डेटा का क्या होता है: वह कहाँ जाता है और क्या रखा जाता है",
      columns: { what: "क्या", where: "कहाँ जाता है", kept: "क्या यह रखा जाता है?" },
      rows: [
        { what: "कैमरे की तस्वीर", where: "कहीं नहीं। यह इसी ब्राउज़र टैब के भीतर पढ़ी जाती है।", kept: "नहीं। बिंदु मिलते ही हर तस्वीर छोड़ दी जाती है। कोई वीडियो रिकॉर्ड नहीं होता।" },
        { what: "हाथ के बिंदु", where: "कहीं नहीं।", kept: "केवल उन नमूनों में, जो आप अपने संकेतों के लिए रिकॉर्ड करते हैं।" },
        { what: "ट्रांसक्रिप्ट", where: "कहीं नहीं, जब तक आप खुद उसे कॉपी या निर्यात न करें।", kept: "पेज बंद करने या दोबारा खोलने तक। इससे ज़्यादा तभी, जब आप “इतिहास इस डिवाइस पर रखें” चालू करें।" },
        { what: "आपके अपने संकेत", where: "कहीं नहीं, जब तक आप खुद उन्हें फ़ाइल के रूप में निर्यात न करें।", kept: "इसी ब्राउज़र में, जब तक आप उन्हें हटा न दें।" },
        { what: "“मेरा स्पेस” में आपके नोट", where: "कहीं नहीं, जब तक आप खुद उनकी कॉपी फ़ाइलों में न सहेजें।", kept: "इसी ब्राउज़र में, जब तक आप उन्हें न हटाएँ। जो भी यह ब्राउज़र इस्तेमाल करता है, वह उन्हें खोल सकता है।" },
        { what: "कॉल का पाठ", where: "हर उस व्यक्ति तक जिसके पास रूम का लिंक या कोड है, उस सर्वर से होकर जिस पर RTSLR चलता है। सर्वर चलाने वाला उसे गुज़रते समय पढ़ सकता है।", kept: "सर्वर पर नहीं। पेज बंद होते ही यह चला जाता है।" },
        { what: "बोली", where: "कॉल में आपकी आवाज़ इसी डिवाइस पर पाठ में बदली जाती है। पाठ को आपके डिवाइस की आवाज़ पढ़कर सुनाती है; अगर ब्राउज़र में केवल ऑनलाइन आवाज़ है, तो पहले आपसे पूछा जाता है, क्योंकि तब पाठ आवाज़ बनाने वाली कंपनी के पास जाता है।", kept: "नहीं। कॉल में न आवाज़ जाती है, न वीडियो।" },
      ] satisfies DataRow[],
      incoming: "आपके डिवाइस पर क्या आता है: पेज और मॉडल की फ़ाइलें, सब इसी साइट से।",
      incomingOther: "आपके डिवाइस पर क्या आता है: पेज और मॉडल की फ़ाइलें। हाथ ट्रैक करने वाली फ़ाइल {host} से आती है; उस अनुरोध के साथ आपके कैमरे से कुछ नहीं भेजा जाता।",
      remove: "फ़ुटर में “मेरा डेटा हटाएँ” वह सब हटा देता है जो RTSLR ने इस ब्राउज़र में सहेजा है।",
    },
    limits: {
      title: "यह अभी क्या नहीं कर सकता",
      items: [
        { title: "वाक्य समझना", text: "ISL का अपना व्याकरण है, और उसमें चेहरे और संकेतकर्ता के आसपास की जगह का भी उपयोग होता है। RTSLR एक बार में एक अक्षर या एक शब्द पढ़ता है।" },
        { title: "तेज़ संकेतों के साथ चलना", text: "जल्दी किए गए संकेत छूट जाते हैं या कुछ और पढ़े जाते हैं। धीमे, साफ़ संकेत सबसे अच्छे पढ़े जाते हैं।" },
        { title: "सबके लिए एक जैसा काम करना", text: "रोशनी, दूरी, कैमरा और व्यक्ति, सब नतीजा बदलते हैं। किसी मॉडल की जाँच पर्याप्त नए लोगों पर नहीं हुई है।" },
        { title: "पाठ को संकेतों में बदलना", text: "यह एक ही दिशा में चलता है: संकेतों से पाठ।" },
      ],
      warningTitle: "चिकित्सा, क़ानूनी या आपातकालीन बातचीत के लिए नहीं",
      warning: "वहाँ एक गलत या छूटा हुआ शब्द असली नुक़सान कर सकता है। योग्य दुभाषिए की मदद लें।",
    },
    more: { useCases: "यह कहाँ काम आता है और कहाँ नहीं", credits: "जिस डेटा, मॉडल और कोड पर यह बना है" },
  },
});

/** Where the hand-tracking file comes from when a deployment does not serve it itself. */
function otherHandModelHost(): string | null {
  const url = getHandModelUrl();
  if (url.startsWith("/")) return null;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** /product: how a sign becomes text, what each model reads, and what leaves the device. */
export function HowItWorksPage() {
  const t = useMessages(messages);
  const otherHost = otherHandModelHost();
  const modelColumns = (["model", "reads", "how", "needs", "limit"] as const).map((id) => ({ id, header: t.models.columns[id] }));
  const dataColumns = (["what", "where", "kept"] as const).map((id) => ({ id, header: t.data.columns[id] }));

  return (
    <>
      <section data-tone="brand" aria-labelledby="how-title" className="how-hero">
        <Container className="how-hero-layout">
          <div className="how-hero-text">
            <Heading as="h1" size="h1" id="how-title">{t.title}</Heading>
            <Lead>{t.lead}</Lead>
          </div>
          <SignStage word="ISL" text={t.stage} className="how-hero-stage" />
          <div className="how-hero-legend">
            <div>
              <Heading as="h2" size="h4">{t.legendTitle}</Heading>
              <dl className="how-legend mt-3">
                {t.legend.map((item) => (
                  <div key={item.term}>
                    <dt>{item.term}</dt>
                    <dd>{item.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button href={STUDIO_HREF} variant="accent" size="lg">{t.primary}</Button>
              <Button href={SIMULATOR_DEMO_HREF} variant="secondary" size="lg">{t.demo}</Button>
            </div>
          </div>
        </Container>
      </section>

      <Section title={t.steps.title} lead={t.steps.lead}>
        <RevealGroup as="ol" className="how-steps">
          {t.steps.items.map((step) => (
            <li key={step.title}>
              <Heading as="h3" size="h4">{step.title}</Heading>
              <p className="text-body text-muted">{step.text}</p>
            </li>
          ))}
        </RevealGroup>
      </Section>

      <Section tone="surface" title={t.models.title} lead={t.models.lead}>
        <InfoTable caption={t.models.caption} columns={modelColumns} rows={t.models.rows} />
        <div className="mt-8 flex max-w-reading flex-col gap-3 text-small text-muted">
          <p>{t.models.simulator}</p>
        </div>
        <TextLink href="/research" arrow className="mt-4">{t.models.tested}</TextLink>
      </Section>

      <Section title={t.data.title} lead={t.data.lead}>
        <InfoTable caption={t.data.caption} columns={dataColumns} rows={t.data.rows} />
        <div className="mt-8 flex max-w-reading flex-col gap-3 text-small text-muted">
          <p>{otherHost ? t.data.incomingOther.replace("{host}", otherHost) : t.data.incoming}</p>
          <p>{t.data.remove}</p>
        </div>
      </Section>

      <Section tone="surface" title={t.limits.title}>
        <dl className="plain-points">
          {t.limits.items.map((item) => (
            <div key={item.title}>
              <dt className="text-h4 text-ink">{item.title}</dt>
              <dd className="text-body text-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
        <Notice tone="warning" title={t.limits.warningTitle} className="mt-10 max-w-3xl">{t.limits.warning}</Notice>
        <div className="mt-8 flex flex-col items-start">
          <TextLink href="/use-cases" arrow>{t.more.useCases}</TextLink>
          <TextLink href="/credits" arrow>{t.more.credits}</TextLink>
        </div>
      </Section>
    </>
  );
}
