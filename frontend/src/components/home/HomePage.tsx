"use client";

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { SIMULATOR_DEMO_HREF, STUDIO_HREF } from "@/components/layout/navigation";
import { DEMO_LETTERS, handsOf } from "@/components/stage/handShape";
import { HandFigure } from "@/components/stage/HandFigure";
import { SignStage } from "@/components/stage/SignStage";
import { Button, Container, Heading, Lead, RevealGroup, Section, TextLink } from "@/components/ui";
import { signIdFor } from "@/features/learning/signId";
import { useI18n, useMessages } from "@/i18n";
import { homeMessages } from "./homeMessages";
import { WORD_TOPICS, wordText, type WordTopic } from "./words";
import "./home.css";

/** The same sign in all three steps: seen, measured, written. */
const STEP_LETTER = "A";

export function HomePage() {
  const t = useMessages(homeMessages);
  const { locale } = useI18n();

  return (
    <>
      <section data-tone="brand" aria-labelledby="home-title" className="home-hero">
        <Container className="home-hero-layout">
          <div className="home-hero-text">
            <h1 id="home-title" className="home-title text-ink">
              {t.hero.title.map((sentence) => <span key={sentence}>{sentence} </span>)}
            </h1>
            <Lead>{t.hero.lead}</Lead>
            <div className="flex flex-wrap gap-3">
              <Button href={STUDIO_HREF} variant="accent" size="lg">{t.hero.primary}</Button>
              <Button href={SIMULATOR_DEMO_HREF} variant="secondary" size="lg">{t.hero.demo}</Button>
            </div>
            <p className="flex items-center gap-2 text-small text-ink">
              <Lock aria-hidden="true" className="size-4 shrink-0" />
              {t.hero.private}
            </p>
          </div>
          <SignStage word="HI" text={t.stage} />
        </Container>
      </section>

      <Section title={t.how.title} lead={t.how.lead}>
        <RevealGroup as="ol" className="home-steps">
          {t.how.steps.map((step, i) => (
            <li key={i}>
              <div data-tone="brand" className="home-step-picture" data-step={i + 1} aria-hidden="true">
                {i < 2 ? <HandFigure hands={handsOf(STEP_LETTER)} points={i === 1} /> : <span>{STEP_LETTER}</span>}
              </div>
              <Heading size="h3">{step.title}</Heading>
              <p className="text-body text-muted">{step.text}</p>
            </li>
          ))}
        </RevealGroup>
        <TextLink href="/product" arrow className="mt-8">{t.how.link}</TextLink>
      </Section>

      <Section tone="surface" title={t.reads.title}>
        <div className="home-reads">
          <div>
            <Heading size="h3">{t.reads.lettersTitle}</Heading>
            <p className="mt-2 text-body text-muted">{t.reads.lettersLead}</p>
            <ul className="home-letters">
              {DEMO_LETTERS.map((letter) => (
                <li key={letter}>
                  <Link href={`/learn/sign/${signIdFor("alphabet", letter)}`} prefetch={false}>
                    <HandFigure hands={handsOf(letter)} simple />
                    <span>{letter}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <Heading size="h3">{t.reads.wordsTitle}</Heading>
            <p className="mt-2 text-body text-muted">{t.reads.wordsLead}</p>
            <dl className="home-words">
              {(Object.keys(WORD_TOPICS) as WordTopic[]).map((topic) => (
                <div key={topic}>
                  <dt>{t.reads.topics[topic]}</dt>
                  <dd>{WORD_TOPICS[topic].map((key) => wordText(key, locale)).join(", ")}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-small text-muted">{t.reads.more}</p>
            <TextLink href="/research" arrow>{t.reads.moreLink}</TextLink>
          </div>
        </div>
      </Section>

      <Section title={t.limits.title}>
        <dl className="home-limits">
          {t.limits.items.map((item) => (
            <div key={item.title}>
              <dt className="text-h4 text-ink">{item.title}</dt>
              <dd className="text-body text-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <nav aria-label={`${t.doors.learn.title}, ${t.doors.call.title}`} className="home-doors">
        {([["/learn", t.doors.learn], ["/call", t.doors.call]] as const).map(([href, door]) => (
          <Link key={href} href={href}>
            <span className="text-h2 text-ink">{door.title}</span>
            <span className="max-w-[44ch] text-body text-muted">{door.text}</span>
            <span className="mt-2 inline-flex items-center gap-2 text-small font-semibold text-ink">
              {door.go}
              <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          </Link>
        ))}
      </nav>
    </>
  );
}
