"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Camera, ChevronDown, Fingerprint, GraduationCap, MapPin, MessageSquare, ScanFace, ShieldCheck, Store } from "lucide-react";
import { Container } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import "./field-guide.css";

const copy = defineMessages({
  en: {
    learn: "Discover Indian Sign Language.", lead: "ISL has its own vocabulary and grammar. Explore three ways signers build meaning.", learnLink: "Start learning ISL", dictionary: "ISLRTC dictionary",
    concepts: [
      ["Expression", "Watch the whole face", "Facial expression and head movement can help show that someone is asking a question. Watching the hands alone can miss part of the message."],
      ["Space", "Follow a reference", "A signer can establish a person or place in signing space, then refer back to that location as a conversation continues."],
      ["Fingerspelling", "Spell a name", "Fingerspelling represents letters and can be useful for names. ISL and American Sign Language have distinct manual alphabets and vocabularies."],
    ],
    cases: "Where could recognition help?", caseLead: "These scenarios show what someone can try today and where the technology still falls short.", caseLink: "Explore all use cases",
    scenarios: [
      ["In a classroom", "Practise a fingerspelled name", "Learners can try the ASL prototype and correct individual letters in their transcript. A teacher or fluent signer can give feedback on signing technique."],
      ["At an information counter", "Check the spelling together", "Two people could review an editable name on screen. Open-ended enquiries still need a shared language or an interpreter."],
      ["At a workshop", "Explore how recognition works", "A facilitator can use the camera-free simulator to show how a candidate becomes text. Simulator output follows a script."],
    ],
    privacy: "Your camera. Your control.", manage: "Manage local data", privacySteps: [
      ["Start when you choose", "Studio asks for camera access when you start it. You can stop the camera in Studio or use the simulator without one."],
      ["Frames stay in your browser", "The browser tracks landmarks and scores candidates on your device. Studio neither saves nor uploads camera frames."],
      ["Manage saved samples", "Custom training stores landmark features and labels in this browser when storage is available. Use the footer’s local-data deletion control to remove them."],
    ],
  },
  hi: {
    learn: "भारतीय सांकेतिक भाषा को जानें।", lead: "भारतीय सांकेतिक भाषा (ISL) की अपनी शब्दावली और व्याकरण हैं। जानें कि संकेतों से अर्थ कैसे बनता है।", learnLink: "ISL सीखना शुरू करें", dictionary: "ISLRTC शब्दकोश",
    concepts: [
      ["भाव", "चेहरे पर ध्यान दें", "चेहरे के भाव और सिर की हरकत से पता चल सकता है कि कोई सवाल पूछ रहा है। केवल हाथों पर ध्यान देने से संदेश का एक हिस्सा छूट सकता है।"],
      ["स्थान", "पहले दिए संदर्भ को समझें", "बातचीत में किसी व्यक्ति या जगह के लिए अपने सामने एक स्थान तय किया जा सकता है। बाद में उसी स्थान की ओर इशारा करके उसका ज़िक्र किया जा सकता है।"],
      ["उँगलियों से वर्तनी", "एक नाम की वर्तनी बताएँ", "उँगलियों से अक्षर दिखाकर नाम बताए जा सकते हैं। भारतीय और अमेरिकी सांकेतिक भाषाओं की हस्त-वर्णमालाएँ और शब्दावलियाँ अलग हैं।"],
    ],
    cases: "संकेत पहचान कहाँ काम आ सकती है?", caseLead: "इन उदाहरणों में देखें कि आज क्या आज़माया जा सकता है और किन कामों के लिए अभी इंसानी मदद ज़रूरी है।", caseLink: "उपयोग के सभी उदाहरण देखें",
    scenarios: [
      ["कक्षा में", "नाम की वर्तनी का अभ्यास", "विद्यार्थी ASL प्रोटोटाइप में अक्षर आज़मा सकते हैं और लिखे गए अक्षर सुधार सकते हैं। संकेत बनाने की तकनीक पर शिक्षक या भाषा के जानकार से प्रतिक्रिया लें।"],
      ["सूचना काउंटर पर", "साथ में वर्तनी जाँचें", "दो लोग स्क्रीन पर नाम देखकर उसे सुधार सकते हैं। दूसरे सवालों के लिए साझा भाषा या दुभाषिए की ज़रूरत बनी रहती है।"],
      ["कार्यशाला में", "पहचान की प्रक्रिया समझें", "संचालक बिना कैमरा इस्तेमाल किए सिम्युलेटर में दिखा सकते हैं कि एक संभावित अक्षर पाठ में कैसे जुड़ता है। सिम्युलेटर का क्रम पहले से तय है।"],
    ],
    privacy: "आपका कैमरा। आपका नियंत्रण।", manage: "स्थानीय डेटा प्रबंधित करें", privacySteps: [
      ["अपनी सुविधा से शुरू करें", "स्टूडियो में कैमरा शुरू करने पर अनुमति माँगी जाती है। आप कैमरा रोक सकते हैं या बिना कैमरे के सिम्युलेटर चला सकते हैं।"],
      ["फ़्रेम आपके ब्राउज़र में रहते हैं", "ब्राउज़र आपके डिवाइस पर हाथ के बिंदु पहचानता है और संभावित संकेतों के स्कोर निकालता है। स्टूडियो कैमरे के फ़्रेम सहेजता या अपलोड नहीं करता।"],
      ["सहेजे गए नमूने सँभालें", "ब्राउज़र में स्टोरेज उपलब्ध होने पर कस्टम प्रशिक्षण के लिए बिंदुओं की विशेषताएँ और लेबल सहेजे जाते हैं। उन्हें हटाने के लिए पेज के नीचे स्थानीय डेटा मिटाने का विकल्प चुनें।"],
    ],
  },
});

const conceptIcons = [ScanFace, MapPin, BookOpen];
const caseIcons = [GraduationCap, Store, MessageSquare];
const privacyIcons = [Camera, ShieldCheck, Fingerprint];

/** Concept diagrams illustrate where to look. They do not depict vocabulary signs. */
function ConceptIllustration({ index }: { index: number }) {
  return <svg className="field-illustration" viewBox="0 0 250 80" aria-hidden="true">
    {index === 0 && <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M93 24q2-14 19-16 20-1 25 14l-3 25q-4 16-20 18-16-2-19-19z"/>
      <path d="M101 28q6-5 10-3m7-1q6-6 12-5m-26 17h4m13-1h4m-11-3-2 11 4 1m-9 7q7 5 15-1"/>
      <path d="m143 23 23-10h26m-53 35 27 12h26" strokeDasharray="3 4"/>
    </g>}
    {index === 1 && <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M25 66q95-79 199 0" strokeDasharray="4 6"/>
      <circle cx="57" cy="39" r="10"/><path d="M40 63q1-16 17-16t17 16"/>
      <circle cx="190" cy="39" r="10"/><path d="M173 63q1-16 17-16t17 16"/>
      <path d="M89 46q35-19 69 0m-8-11 9 12-15 2"/>
    </g>}
    {index === 2 && <g fill="none" stroke="currentColor" strokeWidth="1.5">
      {["M","I","R","A"].map((letter, i) => <g key={letter} transform={`translate(${20+i*55} 16)`}>
        <rect width="43" height="48" rx="7"/><text x="21.5" y="32" textAnchor="middle" fontSize="22" fill="currentColor" stroke="none">{letter}</text>
      </g>)}
    </g>}
  </svg>;
}

export function HomeEducation() {
  const t = useMessages(copy);
  return <section className="field-guide" aria-labelledby="isl-title">
    <Container size="wide">
      <div className="field-layout">
        <div>
          <h2 id="isl-title">{t.learn}</h2><p>{t.lead}</p>
          <div className="flex flex-wrap items-center gap-x-5">
            <Link href="/learn">{t.learnLink}<ArrowUpRight aria-hidden="true" size={18}/></Link>
            <a href="https://islrtc.nic.in/isl-dictionary/" className="text-small">{t.dictionary}<ArrowUpRight aria-hidden="true" size={16}/></a>
          </div>
        </div>
        <div className="field-concepts">{t.concepts.map(([label, title, body], i) => {
          const Icon = conceptIcons[i];
          return <details key={i} name="isl-concept" open={i === 0}><summary><span className="field-symbol"><Icon aria-hidden="true" size={29}/></span><span><small>{label}</small>{title}</span><ChevronDown aria-hidden="true" size={18}/></summary><ConceptIllustration index={i}/><p>{body}</p></details>;
        })}</div>
      </div>
    </Container>
  </section>;
}

export function HomeApplications() {
  const t = useMessages(copy);
  return <section className="field-guide field-use" aria-labelledby="cases-title">
    <Container size="wide"><h2 id="cases-title">{t.cases}</h2><p>{t.caseLead}</p>
      <ol>{t.scenarios.map(([setting, title, body], i) => {
        const Icon = caseIcons[i];
        return <li key={i}><span className="field-setting"><Icon aria-hidden="true" size={22}/>{setting}</span><div><h3>{title}</h3><p>{body}</p></div></li>;
      })}</ol>
      <Link href="/use-cases">{t.caseLink}<ArrowUpRight aria-hidden="true" size={18}/></Link>
    </Container>
  </section>;
}

export function HomePrivacy() {
  const t = useMessages(copy);
  return <section id="privacy" className="field-guide field-private" aria-labelledby="privacy-title">
    <Container size="wide"><div className="field-layout"><div><h2 id="privacy-title">{t.privacy}</h2><a href="#local-data">{t.manage}<ArrowUpRight aria-hidden="true" size={18}/></a></div><dl>{t.privacySteps.map(([title, body], i) => {
      const Icon = privacyIcons[i];
      return <div key={i}><dt><Icon aria-hidden="true" size={19}/>{title}</dt><dd>{body}</dd></div>;
    })}</dl></div></Container>
  </section>;
}
