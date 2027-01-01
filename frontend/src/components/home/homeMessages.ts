import { defineMessages } from "@/i18n";
import type { WordTopic } from "./words";

export const homeMessages = defineMessages({
  en: {
    hero: {
      title: ["Sign to your camera.", "Read it as text."],
      lead: "RTSLR reads the letters of Indian Sign Language (ISL) and 139 words. It is experimental, so expect mistakes.",
      primary: "Open Studio",
      demo: "Try without a camera",
      private: "Your camera picture stays in this browser.",
    },
    stage: {
      figure: "Drawing of the ISL letter {letter}",
      inputLabel: "Spell your name in ISL",
      inputHint: "Letters A to Z",
      skipped: "Numbers and other characters are left out: the drawings cover the letters A to Z only.",
      play: "Show each letter",
      stop: "Stop",
      source: "A drawing, not live recognition. Hand shapes measured from photos in the ISLAN (CC BY 4.0) and RealSign (CC0) datasets.",
      credits: "Who made the datasets",
    },
    how: {
      title: "From hands to text in three steps",
      lead: "All three happen on your device.",
      steps: [
        { title: "The camera sees your hands", text: "It starts when you press the button, and stops when you leave the page or hide the tab." },
        { title: "The browser finds points on them", text: "21 points on each hand, and your shoulders for words. The picture itself is not kept." },
        { title: "The sign becomes text", text: "Hold a letter still for half a second. Finish a word by lowering your hands. Then edit, copy or play the text." },
      ],
      link: "How it works, in detail",
    },
    reads: {
      title: "What it reads today",
      lettersTitle: "26 letters",
      lettersLead: "Most ISL letters use both hands. Choose one to study it.",
      wordsTitle: "139 words",
      wordsLead: "Single words, not sentences. Slow, clear signing works best.",
      topics: {
        talking: "Greetings and talking",
        people: "People",
        places: "Places",
        doing: "Things to do",
        things: "Things",
        describing: "Feelings and describing",
        time: "Time and questions",
        work: "Work",
      } satisfies Record<WordTopic, string>,
      more: "In the Studio you can also choose the letters of American Sign Language (ASL), or record your own signs. Yours are saved in this browser only.",
      moreLink: "How the model was tested",
    },
    limits: {
      title: "What it cannot do yet",
      items: [
        { title: "Understand sentences", text: "ISL has its own grammar, and uses the face and the space around the signer. RTSLR reads neither." },
        { title: "Keep up with fast signing", text: "Quick signs are missed or read as something else." },
        { title: "Promise a correct result", text: "The model has not been tested on enough new people yet, so it is not validated." },
        { title: "Replace an interpreter", text: "For medical, legal or emergency communication, use a qualified interpreter." },
      ],
    },
    doors: {
      learn: { title: "Learn ISL", text: "Practise the letters and quiz yourself on what words mean.", go: "Start learning" },
      call: { title: "Call", text: "One person signs, the other speaks or types. Send a link and both read along.", go: "Start a call" },
    },
  },
  hi: {
    hero: {
      title: ["कैमरे के सामने संकेत करें।", "पाठ में पढ़ें।"],
      lead: "RTSLR भारतीय सांकेतिक भाषा (ISL) के अक्षर और 139 शब्द पढ़ता है। यह प्रयोगात्मक है, इसलिए गलतियाँ होंगी।",
      primary: "स्टूडियो खोलें",
      demo: "बिना कैमरे के आज़माएँ",
      private: "आपके कैमरे की तस्वीर इसी ब्राउज़र में रहती है।",
    },
    stage: {
      figure: "ISL अक्षर {letter} का चित्र",
      inputLabel: "अपना नाम ISL में देखें",
      inputHint: "अंग्रेज़ी अक्षर A से Z",
      skipped: "संख्याएँ और दूसरे चिह्न छोड़ दिए जाते हैं: चित्र केवल A से Z अक्षरों के हैं।",
      play: "हर अक्षर दिखाएँ",
      stop: "रोकें",
      source: "यह चित्र है, असली पहचान नहीं। हाथों के आकार ISLAN (CC BY 4.0) और RealSign (CC0) डेटासेट की तस्वीरों से मापे गए हैं।",
      credits: "डेटासेट किसने बनाए",
    },
    how: {
      title: "हाथों से पाठ तक तीन चरण",
      lead: "तीनों आपके डिवाइस पर ही होते हैं।",
      steps: [
        { title: "कैमरा आपके हाथ देखता है", text: "यह बटन दबाने पर शुरू होता है और पेज छोड़ने या टैब छिपाने पर रुक जाता है।" },
        { title: "ब्राउज़र उन पर बिंदु खोजता है", text: "हर हाथ पर 21 बिंदु, और शब्दों के लिए आपके कंधे भी। तस्वीर सहेजी नहीं जाती।" },
        { title: "संकेत पाठ बन जाता है", text: "अक्षर को आधे सेकंड स्थिर रखें। शब्द पूरा होने पर हाथ नीचे करें। फिर पाठ को सुधारें, कॉपी करें या सुनें।" },
      ],
      link: "यह कैसे काम करता है, विस्तार से",
    },
    reads: {
      title: "यह आज क्या पढ़ता है",
      lettersTitle: "26 अक्षर",
      lettersLead: "ISL के ज़्यादातर अक्षर दोनों हाथों से बनते हैं। किसी अक्षर को चुनकर देखें।",
      wordsTitle: "139 शब्द",
      wordsLead: "अकेले शब्द, वाक्य नहीं। धीरे और साफ़ संकेत करने पर सबसे अच्छा काम करता है।",
      topics: {
        talking: "अभिवादन और बातचीत",
        people: "लोग",
        places: "जगहें",
        doing: "करने की बातें",
        things: "चीज़ें",
        describing: "भावनाएँ और विशेषताएँ",
        time: "समय और सवाल",
        work: "काम",
      } satisfies Record<WordTopic, string>,
      more: "स्टूडियो में आप अमेरिकी सांकेतिक भाषा (ASL) के अक्षर भी चुन सकते हैं, या अपने संकेत रिकॉर्ड कर सकते हैं। आपके संकेत केवल इसी ब्राउज़र में सहेजे जाते हैं।",
      moreLink: "मॉडल कैसे जाँचा गया",
    },
    limits: {
      title: "यह अभी क्या नहीं कर सकता",
      items: [
        { title: "वाक्य समझना", text: "ISL का अपना व्याकरण है, और उसमें चेहरे और आसपास की जगह का भी उपयोग होता है। RTSLR इन्हें नहीं पढ़ता।" },
        { title: "तेज़ संकेत पढ़ना", text: "जल्दी किए गए संकेत छूट जाते हैं या कुछ और पढ़े जाते हैं।" },
        { title: "सही नतीजे का वादा करना", text: "किसी मॉडल को अभी पर्याप्त नए लोगों पर नहीं जाँचा गया है, इसलिए कोई भी प्रमाणित नहीं है।" },
        { title: "दुभाषिए की जगह लेना", text: "चिकित्सा, क़ानूनी या आपातकालीन बातचीत के लिए योग्य दुभाषिए की मदद लें।" },
      ],
    },
    doors: {
      learn: { title: "ISL सीखें", text: "अक्षरों का अभ्यास करें और शब्दों के अर्थ पर ख़ुद को परखें।", go: "सीखना शुरू करें" },
      call: { title: "कॉल", text: "एक व्यक्ति संकेत करता है, दूसरा बोलता या टाइप करता है। लिंक भेजें और दोनों साथ पढ़ें।", go: "कॉल शुरू करें" },
    },
  },
});
