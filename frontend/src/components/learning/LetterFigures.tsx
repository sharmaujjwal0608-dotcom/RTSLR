"use client";

import Link from "next/link";
import { useState } from "react";
import { handsOf } from "@/components/stage/handShape";
import { HandFigure } from "@/components/stage/HandFigure";
import { SharedElement, transitionName } from "@/components/ui";
import { TextLink } from "@/components/ui";
import type { DemoLetter } from "@/content/demo/islLetterPoses";
import { SIGNS, signHref } from "@/features/learning/content";
import { LETTER_DATASETS, drawnLetter, letterSource } from "@/features/learning/letters";
import { defineMessages, useMessages } from "@/i18n";
import { fill } from "./shared";
import "./learn.css";

export const letterMessages = defineMessages({
  en: {
    figure: "Drawing of the ISL letter {letter}",
    gridLabel: "The 26 ISL letters",
    letterLink: "Letter {letter}",
    sourceOne: "Hand shape measured from a photo in the {dataset} dataset ({licence}).",
    sourceAll: "Hand shapes measured from photos in the {a} ({aLicence}) and {b} ({bLicence}) datasets.",
    still: "A drawing of one moment, from one signer. Some letters also move when signed, and signers differ.",
    credits: "Who made the datasets",
  },
  hi: {
    figure: "ISL अक्षर {letter} का चित्र",
    gridLabel: "ISL के 26 अक्षर",
    letterLink: "अक्षर {letter}",
    credits: "डेटासेट किसने बनाए",
    sourceOne: "हाथ का आकार {dataset} डेटासेट ({licence}) की एक तस्वीर से मापा गया है।",
    sourceAll: "हाथों के आकार {a} ({aLicence}) और {b} ({bLicence}) डेटासेट की तस्वीरों से मापे गए हैं।",
    still: "यह एक संकेतकर्ता के एक क्षण का चित्र है। कुछ अक्षरों में हाथ चलते भी हैं, और हर संकेतकर्ता का ढंग थोड़ा अलग होता है।",
  },
});

const LETTER_SIGNS = SIGNS.flatMap((sign) => {
  const letter = drawnLetter(sign);
  return letter ? [{ letter, href: signHref(sign.id) }] : [];
});

/** All 26 letters as small drawings, each a link to its page, with the source line under them. */
export function LetterGrid({ wide = false }: { wide?: boolean }) {
  const t = useMessages(letterMessages);
  return (
    <div className="flex flex-col gap-5">
      <ul className="learn-letters" data-wide={wide || undefined} aria-label={t.gridLabel}>
        {LETTER_SIGNS.map(({ letter, href }) => (
          <li key={letter}>
            <LetterTile letter={letter} href={href} label={fill(t.letterLink, { letter })} />
          </li>
        ))}
      </ul>
      <p className="max-w-reading text-caption text-muted">
        {fill(t.sourceAll, {
          a: LETTER_DATASETS.ISLAN.name,
          aLicence: LETTER_DATASETS.ISLAN.licence,
          b: LETTER_DATASETS.RealSign.name,
          bLicence: LETTER_DATASETS.RealSign.licence,
        })}{" "}
        {t.still} <TextLink href="/credits">{t.credits}</TextLink>
      </p>
    </div>
  );
}

/**
 * One tile of the grid. Its drawing travels to the large drawing on the
 * letter's page, which only works when that page is already loaded, so the
 * page is fetched once the pointer or the keyboard reaches the tile, not for
 * all 26 tiles at once.
 */
function LetterTile({ letter, href, label }: { letter: DemoLetter; href: string; label: string }) {
  const [near, setNear] = useState(false);
  return (
    <Link
      href={href}
      prefetch={near}
      aria-label={label}
      onPointerEnter={() => setNear(true)}
      onFocus={() => setNear(true)}
    >
      <SharedElement name={transitionName("letter", letter)}>
        <HandFigure hands={handsOf(letter)} simple />
      </SharedElement>
      <span aria-hidden="true">{letter}</span>
    </Link>
  );
}

/** One letter, large on the teal stage, with the source of its hand shape under it. */
export function LetterStage({ letter, size = "large" }: { letter: DemoLetter; size?: "large" | "small" }) {
  const t = useMessages(letterMessages);
  const source = letterSource(letter);
  const figure = <HandFigure hands={handsOf(letter)} label={fill(t.figure, { letter })} />;
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div data-tone="brand" className="learn-letter-stage" data-size={size}>
        {size === "large" ? (
          /* Only the large drawing of a letter page pairs with a grid tile: a name may be on a page once. */
          <SharedElement name={transitionName("letter", letter)}>{figure}</SharedElement>
        ) : (
          figure
        )}
        <span aria-hidden="true">{letter}</span>
      </div>
      <figcaption className="text-caption text-muted">
        {fill(t.sourceOne, { dataset: source.name, licence: source.licence })} {t.still}{" "}
        <TextLink href="/credits">{t.credits}</TextLink>
      </figcaption>
    </figure>
  );
}
