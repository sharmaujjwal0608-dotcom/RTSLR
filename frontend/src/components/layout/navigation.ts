import { defineMessages } from "@/i18n";

/** The menu, in display order. Home is the wordmark. Every href is a route that exists. */
export const NAV_ITEMS = [
  { href: "/studio", key: "studio" },
  { href: "/my-space", key: "mySpace" },
  { href: "/learn", key: "learn" },
  { href: "/call", key: "call" },
  { href: "/product", key: "product" },
  { href: "/about", key: "about" },
] as const;

/** Pages reached from the footer and from the end of the phone menu. */
export const MORE_PAGES = [
  { href: "/use-cases", key: "useCases" },
  { href: "/research", key: "research" },
  { href: "/credits", key: "credits" },
] as const;

export type NavKey = (typeof NAV_ITEMS)[number]["key"] | (typeof MORE_PAGES)[number]["key"];
export type NavLink = { href: string; key: NavKey };

const link = (key: NavKey): NavLink => [...NAV_ITEMS, ...MORE_PAGES].find((item) => item.key === key)!;

/** The footer: every page of the menu and of MORE_PAGES, once. */
export const FOOTER_GROUPS: { key: "use" | "learnAbout" | "project"; links: NavLink[] }[] = [
  { key: "use", links: [link("studio"), link("mySpace"), link("learn"), link("call")] },
  { key: "learnAbout", links: [link("product"), link("useCases"), link("research")] },
  { key: "project", links: [link("about"), link("credits")] },
];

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
      studio: "Studio",
      mySpace: "My space",
      learn: "Learn ISL",
      call: "Call",
      product: "How it works",
      about: "About",
      useCases: "Use cases",
      research: "R&D",
      credits: "Credits",
    } satisfies Record<NavKey, string>,
    brandLabel: "RTSLR home",
    skip: "Skip to main content",
    primaryNav: "Main menu",
    openStudio: "Open Studio",
    menu: "Menu",
    close: "Close",
    menuSheet: "Site menu",
    morePages: "More pages",
    language: "Interface language",
    darkMode: "Switch to dark mode",
    lightMode: "Switch to light mode",
    footerNav: "Footer",
    footerGroups: { use: "Use", learnAbout: "Learn about it", project: "Project" },
    capability:
      "RTSLR reads the letters of Indian Sign Language (ISL) and a fixed list of word signs from your camera. It runs in your browser. The model is experimental and not validated, so expect mistakes. For medical, legal or emergency communication, use a qualified interpreter.",
  },
  hi: {
    nav: {
      studio: "स्टूडियो",
      mySpace: "मेरा स्पेस",
      learn: "ISL सीखें",
      call: "कॉल",
      product: "यह कैसे काम करता है",
      about: "परिचय",
      useCases: "उपयोग",
      research: "शोध",
      credits: "श्रेय",
    } satisfies Record<NavKey, string>,
    brandLabel: "RTSLR होम",
    skip: "सीधे मुख्य सामग्री पर जाएँ",
    primaryNav: "मुख्य मेनू",
    openStudio: "स्टूडियो खोलें",
    menu: "मेनू",
    close: "बंद करें",
    menuSheet: "साइट मेनू",
    morePages: "और पेज",
    language: "इंटरफ़ेस की भाषा",
    darkMode: "डार्क मोड चालू करें",
    lightMode: "लाइट मोड चालू करें",
    footerNav: "फ़ुटर नेविगेशन",
    footerGroups: { use: "इस्तेमाल करें", learnAbout: "इसके बारे में जानें", project: "प्रोजेक्ट" },
    capability:
      "RTSLR आपके कैमरे से भारतीय सांकेतिक भाषा (ISL) के अक्षर और एक तय सूची के शब्द पढ़ता है। यह आपके ब्राउज़र में ही चलता है। मॉडल प्रयोगात्मक है और प्रमाणित नहीं है, इसलिए गलतियाँ होंगी। चिकित्सा, क़ानूनी या आपातकालीन बातचीत के लिए योग्य दुभाषिए की मदद लें।",
  },
});
