"use client";

import { useMessages } from "@/i18n";
import { layoutMessages } from "./navigation";

/** First stop for the keyboard on every page: jumps over the header. */
export function SkipLink() {
  const t = useMessages(layoutMessages);
  return (
    <a
      href="#main"
      className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-skip focus-visible:rounded-control focus-visible:bg-ink focus-visible:px-5 focus-visible:py-3 focus-visible:text-small focus-visible:font-semibold focus-visible:text-on-ink"
    >
      {t.skip}
    </a>
  );
}
