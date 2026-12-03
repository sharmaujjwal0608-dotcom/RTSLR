import { defineMessages } from "@/i18n";

export const homeMessages = defineMessages({
  en: {
    hero: {
      title: "Turn signs into",
      emphasis: "text and speech.",
      lead: "Practice Indian Sign Language fingerspelling with your camera, or try the simulator without one.",
      primary: "Open Studio",
      demo: "Try the simulator",
    },
    today: {
      title: "What Studio supports",
      lead: "Compare recognition modes and see where their limits are.",
      items: [
        {
          badge: "Rule-based demo",
          title: "ASL fingerspelling",
          text: "The original demo uses hand-written rules to recognize American Sign Language letters.",
        },
        {
          badge: "Custom samples",
          title: "Custom ASL samples",
          text: "Record one-hand or two-hand poses in the custom ASL mode. The Studio compares new poses with the samples you provide.",
        },
        {
          badge: "Available",
          title: "Simulator",
          text: "Explore Studio with simulated hand movements. The simulator uses sample data and leaves your camera off.",
        },
        {
          badge: "Not available yet",
          title: "A validated ISL model",
          text: "No trained ISL model with a documented evaluation across different signers exists yet. It is the next milestone.",
        },
      ],
      research: "Read the research notes",
      noticeTitle: "Research preview limits",
      notice:
        "Validated ISL translation is still in development. Use a qualified interpreter for medical, legal, emergency, and other high-stakes communication.",
    },
    pipeline: {
      title: "How a sign becomes text",
      lead: "Select a step to follow a hand movement from camera to transcript.",
      link: "See how Studio works",
    },
    features: {
      title: "Studio features",
      items: [
        {
          title: "Runs in your browser",
          text: "Your device tracks your hands and recognizes signs locally. Video stays on your device.",
        },
        {
          title: "Two hands, read together",
          text: "Studio tracks both hands and their positions for supported two-hand signs.",
        },
        {
          title: "Teach it your signs",
          text: "Record samples in the studio and try them straight away. They are kept in this browser only.",
        },
        {
          title: "Steady before it types",
          text: "Hold a pose briefly so Studio can check it before adding a letter.",
        },
        {
          title: "English and Hindi interface",
          text: "Switch menus and controls between English and Hindi.",
        },
        {
          title: "Text, speech and export",
          text: "Read your transcript, listen to it aloud or save it as text.",
        },
      ],
    },
    cta: {
      closingTitle: "Try your first letter",
      closingLead: "Allow camera access in Studio or start with a simulated hand.",
    },
  },
  hi: {
    hero: {
      title: "संकेतों को",
      emphasis: "पाठ और वाणी में बदलें।",
      lead: "कैमरे से भारतीय सांकेतिक भाषा के अक्षरों का अभ्यास करें या बिना कैमरे के सिम्युलेटर आज़माएँ।",
      primary: "स्टूडियो खोलें",
      demo: "सिम्युलेटर आज़माएँ",
    },
    today: {
      title: "स्टूडियो में क्या उपलब्ध है",
      lead: "पहचान के अलग-अलग मोड और उनकी सीमाएँ जानें।",
      items: [
        {
          badge: "नियमों पर आधारित डेमो",
          title: "ASL फ़िंगरस्पेलिंग",
          text: "मूल डेमो तय नियमों से अमेरिकी सांकेतिक भाषा के अक्षर पहचानता है।",
        },
        {
          badge: "अपने नमूने",
          title: "अपने ASL नमूने",
          text: "ASL मोड में एक या दो हाथ वाली मुद्राएँ रिकॉर्ड करें। स्टूडियो नई मुद्राओं का मिलान आपके दिए नमूनों से करता है।",
        },
        {
          badge: "उपलब्ध",
          title: "सिम्युलेटर",
          text: "कृत्रिम हस्त-डेटा, जो बिना कैमरे के पूरा स्टूडियो चलाता है ताकि आप उसका व्यवहार देख सकें। इसका आउटपुट पहचान नहीं है।",
        },
        {
          badge: "अभी उपलब्ध नहीं",
          title: "प्रमाणित ISL मॉडल",
          text: "ऐसा कोई प्रशिक्षित ISL मॉडल अभी नहीं है जिसका अलग-अलग संकेतकर्ताओं पर दर्ज किया गया मूल्यांकन हो। यही अगला पड़ाव है।",
        },
      ],
      research: "शोध नोट्स पढ़ें",
      noticeTitle: "शोध पूर्वावलोकन की सीमाएँ",
      notice:
        "मान्य ISL अनुवाद पर काम जारी है। चिकित्सा, क़ानूनी, आपातकालीन या दूसरी गंभीर स्थितियों में योग्य दुभाषिए की मदद लें।",
    },
    pipeline: {
      title: "संकेत से अक्षर कैसे बनता है",
      lead: "कोई चरण चुनें और देखें कि कैमरे से पहचाना गया संकेत पाठ में कैसे जुड़ता है।",
      link: "जानें कि स्टूडियो कैसे काम करता है",
    },
    features: {
      title: "स्टूडियो की सुविधाएँ",
      items: [
        {
          title: "आपके ब्राउज़र में चलता है",
          text: "हाथों की ट्रैकिंग और पहचान आपके डिवाइस पर चलती है। वीडियो भेजने के लिए कोई पहचान सर्वर है ही नहीं।",
        },
        {
          title: "दोनों हाथ, एक साथ पढ़े जाते हैं",
          text: "अधिकतम दो हाथ और उनकी आपसी स्थिति ट्रैक होती है। पहचान चुने गए मोड और उसकी समर्थित मुद्राओं पर निर्भर करती है।",
        },
        {
          title: "इसे अपने संकेत सिखाएँ",
          text: "स्टूडियो में नमूने रिकॉर्ड करें और तुरंत आज़माएँ। वे केवल इसी ब्राउज़र में रहते हैं।",
        },
        {
          title: "लिखने से पहले स्थिरता",
          text: "मतदान, होल्ड टाइमर और विराम के कारण डगमगाते अनुमान ट्रांसक्रिप्ट में नहीं पहुँचते।",
        },
        {
          title: "अंग्रेज़ी और हिन्दी इंटरफ़ेस",
          text: "मेनू और कंट्रोल के लिए अंग्रेज़ी या हिन्दी चुनें। यह सेटिंग इंटरफ़ेस की भाषा बदलती है।",
        },
        {
          title: "पाठ, वाणी और निर्यात",
          text: "ट्रांसक्रिप्ट स्क्रीन पर पढ़ी जा सकती है, ब्राउज़र की आवाज़ में सुनी जा सकती है या पाठ के रूप में निर्यात की जा सकती है।",
        },
      ],
    },
    cta: {
      closingTitle: "अपना पहला अक्षर आज़माएँ",
      closingLead: "स्टूडियो में कैमरे की अनुमति दें या हाथ की कृत्रिम मुद्रा से शुरुआत करें।",
    },
  },
});
