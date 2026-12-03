"use client";

import { AudioLines, Camera, FileText, Languages, PencilLine, Timer } from "lucide-react";
import { HandGlyph } from "@/components/marketing/handGeometry";
import { Heading, Section } from "@/components/ui";
import { useMessages } from "@/i18n";
import { homeMessages } from "./homeMessages";

const styles = [
  { icon: Camera, tone: "teal" },
  { icon: Camera, tone: "blue" },
  { icon: PencilLine, tone: "peach" },
  { icon: Timer, tone: "teal" },
  { icon: Languages, tone: "sand" },
  { icon: AudioLines, tone: "peach" },
] as const;

function CapabilityVisual({ index }: { index: number }) {
  if (index < 2) {
    const pair = index === 1;
    return (
      <svg viewBox="0 0 300 118" className="home-capability-hands" aria-hidden="true">
        <rect x="10" y="8" width="280" height="102" rx="9" fill="none" stroke="currentColor" strokeOpacity=".25" />
        <path d="M21 32v-12h12m234 0h12v12M21 86v12h12m234 0h12V86" fill="none" stroke="currentColor" strokeWidth="1.5" />
        {pair ? (
          <>
            <HandGlyph transform="translate(57 6) scale(.4)" bones dots />
            <HandGlyph transform="translate(161 6) scale(.4)" bones dots mirrored />
            <path d="M97 97h104" stroke="currentColor" strokeDasharray="4 5" />
          </>
        ) : <HandGlyph transform="translate(106 3) scale(.46)" bones dots />}
      </svg>
    );
  }

  return (
    <div aria-hidden="true" className="home-capability-strip">
      {index === 2 ? (
        <><span>A</span><span>A</span><span>A</span><span>+</span></>
      ) : index === 3 ? (
        <div className="home-votes"><i /><i /><i /><i /><i /></div>
      ) : index === 4 ? (
        <><span>EN</span><span lang="hi">हिन्दी</span></>
      ) : (
        <><FileText className="size-5" /><i className="home-transcript-line" /><AudioLines className="size-5" /></>
      )}
    </div>
  );
}

export function HomeCapabilities() {
  const t = useMessages(homeMessages);

  return (
    <Section id="capabilities" title={t.features.title} spacing="tight" className="home-capabilities">
      <ul className="home-capability-list">
        {t.features.items.map((item, index) => {
          const { icon: Icon, tone } = styles[index];
          return (
            <li key={index} data-hue={tone} className="home-capability home-tone">
              <CapabilityVisual index={index} />
              <Heading as="h3" size="h4" className="flex items-center gap-2">
                <Icon aria-hidden="true" className="size-5 shrink-0 text-[color:var(--home-highlight)]" />
                {item.title}
              </Heading>
              <p className="mt-2 text-small text-muted">{item.text}</p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
