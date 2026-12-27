"use client";

import { ExternalLink } from "@/components/ui";
import type { SignItem } from "@/features/learning/content";
import { drawnLetter } from "@/features/learning/letters";
import { defineMessages, useMessages } from "@/i18n";
import { LetterStage } from "./LetterFigures";
import { SignMedia } from "./SignMedia";

const messages = defineMessages({
  en: {
    none: "RTSLR has no picture or video of this sign yet. To see it, look it up in the official dictionary on the",
    link: "ISLRTC website",
    newTab: "opens in a new tab",
  },
  hi: {
    none: "RTSLR के पास इस संकेत की तस्वीर या वीडियो अभी नहीं है। इसे देखने के लिए आधिकारिक शब्दकोश में खोजें:",
    link: "ISLRTC वेबसाइट",
    newTab: "नए टैब में खुलता है",
  },
});

/**
 * What can be shown of a sign inside a lesson or a practice card: the drawing for a letter, licensed media when a sign
 * has some, and otherwise one line that says there is none and where to look.
 */
export function SignPicture({ sign }: { sign: SignItem }) {
  const t = useMessages(messages);
  if (sign.media) return <SignMedia sign={sign} showWord={false} headingAs="h4" />;
  const letter = drawnLetter(sign);
  if (letter) return <div className="max-w-sm"><LetterStage letter={letter} size="small" /></div>;
  return (
    <p className="max-w-reading text-small text-muted">
      {t.none}{" "}
      <ExternalLink href={sign.source.url} newTabLabel={t.newTab}>
        {t.link}
      </ExternalLink>
    </p>
  );
}
