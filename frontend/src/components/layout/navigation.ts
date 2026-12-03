import { defineMessages } from "@/i18n";

/** Primary navigation, in display order. Every href is a route that exists. */
export const NAV_ITEMS = [
  { href: "/", key: "home" },
  { href: "/product", key: "product" },
  { href: "/use-cases", key: "useCases" },
  { href: "/learn", key: "learn" },
  { href: "/call", key: "call" },
  { href: "/research", key: "research" },
  { href: "/about", key: "about" },
] as const;

export type NavKey = (typeof NAV_ITEMS)[number]["key"];

export const STUDIO_HREF = "/studio";
/** Opens the Studio with the clearly labelled simulator source selected. */
export const SIMULATOR_DEMO_HREF = "/studio?demo=simulator";

export function isActiveRoute(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const layoutMessages = defineMessages({
  en: {
    nav: {
      home: "Home",
      product: "Product",
      useCases: "Use Cases",
      learn: "Learn ISL",
      call: "Call",
      research: "R&D",
      about: "About",
    } satisfies Record<NavKey, string>,
    brandLabel: "RTSLR home",
    primaryNav: "Primary",
    openStudio: "Open Studio",
    menu: "Menu",
    close: "Close",
    menuSheet: "Site menu",
    language: "Interface language",
    darkMode: "Switch to dark mode",
    lightMode: "Switch to light mode",
    footerNav: "Footer",
    footerExplore: "Explore",
    footerStudio: "Recognition studio",
    footerSimulator: "Simulator",
    footerTagline: "Real-time sign language recognition, built towards Indian Sign Language.",
    capabilityTitle: "What RTSLR is today",
    capability:
      "RTSLR offers an ASL fingerspelling prototype, custom ASL samples you can record, and a camera-free simulator. A validated ISL model is still in development. For high-stakes communication, use a qualified interpreter.",
    privacyTitle: "Privacy",
    privacy:
      "Camera processing stays in your browser. Frames are not uploaded and not recorded.",
  },
  hi: {
    nav: {
      home: "होम",
      product: "उत्पाद",
      useCases: "उपयोग",
      learn: "ISL सीखें",
      call: "कॉल",
      research: "शोध",
      about: "परिचय",
    } satisfies Record<NavKey, string>,
    brandLabel: "RTSLR होम",
    primaryNav: "मुख्य नेविगेशन",
    openStudio: "स्टूडियो खोलें",
    menu: "मेनू",
    close: "बंद करें",
    menuSheet: "साइट मेनू",
    language: "इंटरफ़ेस की भाषा",
    darkMode: "डार्क मोड चालू करें",
    lightMode: "लाइट मोड चालू करें",
    footerNav: "फ़ुटर नेविगेशन",
    footerExplore: "देखें",
    footerStudio: "पहचान स्टूडियो",
    footerSimulator: "सिम्युलेटर",
    footerTagline: "रीयल-टाइम सांकेतिक भाषा पहचान, जो भारतीय सांकेतिक भाषा की दिशा में बन रही है।",
    capabilityTitle: "RTSLR आज क्या है",
    capability:
      "RTSLR में ASL फ़िंगरस्पेलिंग का प्रोटोटाइप, अपने ASL नमूने रिकॉर्ड करने की सुविधा और बिना कैमरे वाला सिम्युलेटर है। मान्य ISL मॉडल पर काम जारी है। गंभीर स्थितियों में योग्य दुभाषिए की मदद लें।",
    privacyTitle: "निजता",
    privacy: "कैमरे की प्रोसेसिंग आपके ब्राउज़र में ही रहती है। फ़्रेम न अपलोड होते हैं, न रिकॉर्ड।",
  },
});
