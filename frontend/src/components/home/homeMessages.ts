import { defineMessages } from "@/i18n";

export const homeMessages = defineMessages({
  en: {
    hero: {
      title: "Turn signs into",
      emphasis: "text and speech.",
      lead: "Try experimental Indian Sign Language fingerspelling in your browser. Studio turns supported one- and two-hand A–Z poses into editable text.",
      primary: "Open Recognition Studio",
      demo: "Try the simulator",
      status: "ISL alphabet available",
      demoNote: "The simulator runs without a camera.",
    },
    today: {
      title: "What works today",
      lead: "Explore the modes you can try today and what’s still in development.",
      items: [
        {
          badge: "Available prototype",
          title: "ASL fingerspelling prototype",
          text: "The original demo for American Sign Language letters, kept for reference. It uses hand-written rules rather than a trained model, and it is not ISL.",
        },
        {
          badge: "Experimental",
          title: "Custom ASL samples",
          text: "Record one-hand or two-hand poses in the experimental ASL mode. The Studio compares new poses with the samples you provide.",
        },
        {
          badge: "Available",
          title: "Simulator",
          text: "Synthetic hand data that drives the whole studio without a camera, so you can see how it behaves. Its output is not recognition.",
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
      title: "From movement to meaning",
      lead: "Choose a stage to see how a camera frame can become an entry in the Studio transcript.",
      link: "Explore the product",
    },
    features: {
      title: "Built for a clearer way to communicate",
      items: [
        {
          title: "Runs in your browser",
          text: "Hand tracking and recognition run on your device. There is no recognition server to send video to.",
        },
        {
          title: "Two hands, read together",
          text: "Tracks up to two hands and their relative positions. Recognition depends on the selected mode and the poses it supports.",
        },
        {
          title: "Teach it your signs",
          text: "Record samples in the studio and try them straight away. They are kept in this browser only.",
        },
        {
          title: "Steady before it types",
          text: "Voting, a hold timer and a cooldown keep flickering guesses out of the transcript.",
        },
        {
          title: "English and Hindi interface",
          text: "Choose English or Hindi for menus and controls. This setting changes the interface language.",
        },
        {
          title: "Text, speech and export",
          text: "The transcript can be read on screen, spoken by your browser's voice or exported as text.",
        },
      ],
    },
    cta: {
      title: "Try RTSLR your way",
      camera: "Camera permission required",
      cameraFree: "No camera needed",
      closingTitle: "Ready to see signs become text?",
      closingLead: "Try experimental fingerspelling in the Studio or explore the same controls with simulated input.",
      primary: "Open Recognition Studio",
      primaryDetail: "Start the camera when you’re ready to try fingerspelling.",
      secondary: "Open the simulator",
      secondaryDetail: "Explore the controls with a synthetic hand pose. No camera needed.",
    },
  },
  hi: {
    hero: {
      title: "संकेतों को",
      emphasis: "पाठ और वाणी में बदलें।",
      lead: "अपने ब्राउज़र में प्रयोगात्मक भारतीय सांकेतिक भाषा फ़िंगरस्पेलिंग आज़माएँ। स्टूडियो एक या दोनों हाथों से बने समर्थित A–Z संकेतों को संपादन योग्य पाठ में बदलता है।",
      primary: "पहचान स्टूडियो खोलें",
      demo: "सिम्युलेटर आज़माएँ",
      status: "ISL वर्णमाला उपलब्ध",
      demoNote: "सिम्युलेटर बिना कैमरे के चलता है।",
    },
    today: {
      title: "आज क्या काम करता है",
      lead: "देखें कि आप अभी कौन-से मोड आज़मा सकते हैं और किन पर काम जारी है।",
      items: [
        {
          badge: "प्रोटोटाइप उपलब्ध",
          title: "ASL फ़िंगरस्पेलिंग प्रोटोटाइप",
          text: "अमेरिकी सांकेतिक भाषा के अक्षरों का मूल डेमो, जो संदर्भ के लिए रखा गया है। यह प्रशिक्षित मॉडल नहीं, हाथ से लिखे नियमों पर चलता है, और यह ISL नहीं है।",
        },
        {
          badge: "प्रयोगात्मक",
          title: "अपने ASL नमूने",
          text: "प्रयोगात्मक ASL मोड में एक या दो हाथ वाली मुद्राएँ रिकॉर्ड करें। स्टूडियो नई मुद्राओं का मिलान आपके दिए नमूनों से करता है।",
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
      title: "हरकत से अर्थ तक",
      lead: "कोई चरण चुनें और देखें कि कैमरा फ़्रेम से स्टूडियो की ट्रांसक्रिप्ट में प्रविष्टि कैसे जुड़ती है।",
      link: "उत्पाद देखें",
    },
    features: {
      title: "बातचीत को आसान बनाने के लिए",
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
      title: "अपने तरीके से RTSLR आज़माएँ",
      camera: "कैमरे की अनुमति ज़रूरी",
      cameraFree: "बिना कैमरे के",
      closingTitle: "संकेतों को पाठ बनते देखना चाहते हैं?",
      closingLead: "स्टूडियो में प्रयोगात्मक फ़िंगरस्पेलिंग आज़माएँ या कृत्रिम इनपुट से वही कंट्रोल देखें।",
      primary: "पहचान स्टूडियो खोलें",
      primaryDetail: "फ़िंगरस्पेलिंग आज़माने के लिए तैयार हों, तब कैमरा शुरू करें।",
      secondary: "सिम्युलेटर खोलें",
      secondaryDetail: "हाथ की कृत्रिम मुद्रा से कंट्रोल देखें। कैमरे की ज़रूरत नहीं है।",
    },
  },
});
