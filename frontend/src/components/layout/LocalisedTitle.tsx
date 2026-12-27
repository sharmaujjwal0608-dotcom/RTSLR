"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n";
import { hindiTitle, signIdOf } from "./pageTitles";

/**
 * Shows the browser tab title in Hindi while the interface is in Hindi.
 *
 * Next.js owns the `<title>` element and writes the English title into it, on
 * the first load and after every move to another page, sometimes a moment
 * after the page itself. This does not compete with that: it watches the
 * element, and each time a title arrives that it did not write itself, it
 * remembers it as the English one and writes the Hindi one over it. Back in
 * English, the remembered title is put back. The HTML from the server is
 * never changed, so search engines read the English title.
 */
export function LocalisedTitle({ pathname }: { pathname: string | null }) {
  const { locale } = useI18n();
  /** The last title Next.js wrote, and the last one written here. */
  const english = useRef<string | null>(null);
  const written = useRef<string | null>(null);

  useEffect(() => {
    if (locale !== "hi" || pathname === null) return;
    let wanted = hindiTitle(pathname);
    const apply = () => {
      if (document.title !== written.current) english.current = document.title;
      if (wanted !== null && document.title !== wanted) {
        written.current = wanted;
        document.title = wanted;
      }
    };
    apply();

    // A sign page: its Hindi word is in the learning content, fetched only here so other pages do not carry it.
    let current = true;
    const signId = signIdOf(pathname);
    if (signId !== null) {
      void import("@/features/learning/content").then(
        ({ getSign }) => {
          if (!current) return;
          wanted = hindiTitle(pathname, getSign(signId)?.hi ?? null);
          apply();
        },
        () => {
          /* No connection: the English title stays. */
        },
      );
    }

    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      current = false;
      observer.disconnect();
      // Still our title: give the English one back. If Next.js has written a newer one, that one stays.
      if (document.title === written.current && english.current !== null) document.title = english.current;
      written.current = null;
    };
  }, [locale, pathname]);

  return null;
}
