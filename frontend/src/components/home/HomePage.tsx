"use client";

import { ChevronDown, FlaskConical, Hand, PencilLine, Play, ShieldAlert } from "lucide-react";
import { SIMULATOR_DEMO_HREF, STUDIO_HREF } from "@/components/layout/navigation";
import { TextLink } from "@/components/marketing/TextLink";
import { Button, Container, Heading, Lead, Notice, Section } from "@/components/ui";
import { useMessages } from "@/i18n";
import { HomeCapabilities } from "./HomeCapabilities";
import { HomeEducation, HomeApplications, HomePrivacy } from "./HomeFieldGuide";
import { homeMessages } from "./homeMessages";
import { PipelineDemo } from "./PipelineDemo";
import { StudioPreview } from "./StudioPreview";
import "./home.css";

const modes = [
  { icon: Hand, hue: "blue", href: STUDIO_HREF },
  { icon: PencilLine, hue: "peach", href: STUDIO_HREF },
  { icon: Play, hue: "teal", href: SIMULATOR_DEMO_HREF },
  { icon: FlaskConical, hue: "violet", href: "/research" },
] as const;

export function HomePage() {
  const t = useMessages(homeMessages);

  return (
    <div className="rtslr-home">
      <section aria-labelledby="home-title" className="home-hero border-b border-line">
        <StudioPreview />
        <Container size="wide" className="home-hero-layout">
          <div className="home-hero-content flex min-w-0 flex-col items-center text-center">
            <Heading size="display" id="home-title" className="home-title">
              <span className="block">{t.hero.title}</span>{" "}
              <span className="block text-[color:var(--home-teal-ink)]">{t.hero.emphasis}</span>
            </Heading>
            <Lead className="max-w-[48ch] text-balance">{t.hero.lead}</Lead>
            <div id="experience" className="home-hero-actions">
              <Button href={STUDIO_HREF} variant="accent" className="hero-studio-button">{t.hero.primary}</Button>
              <Button href={SIMULATOR_DEMO_HREF} variant="secondary" className="hero-demo-button" icon={<Play />}>{t.hero.demo}</Button>
            </div>
          </div>
        </Container>
      </section>

      <Section id="pipeline" tone="surface" spacing="tight" title={t.pipeline.title} lead={t.pipeline.lead}
        aside={<TextLink href="/product" arrow>{t.pipeline.link}</TextLink>} className="home-pipeline border-y border-line">
        <PipelineDemo />
      </Section>

      <HomeCapabilities />

      <Section id="today" title={t.today.title} lead={t.today.lead} spacing="tight" className="home-status border-y border-line">
        <div className="grid items-start gap-3 sm:grid-cols-2">
          {t.today.items.map((item, index) => {
            const { icon: Icon, hue, href } = modes[index];
            const action = [t.hero.primary, t.hero.primary, t.hero.demo, t.today.research][index];
            return (
              <details key={index} data-hue={hue} className="home-tone home-mode home-hover-card group rounded-card bg-surface">
                <summary className="flex cursor-pointer list-none items-center gap-3 rounded-card p-4 text-left sm:p-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-field bg-[var(--home-tint)] text-[color:var(--home-highlight)]">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-caption font-semibold text-[color:var(--home-highlight)]">{item.badge}</span>
                    <span className="text-h4 text-ink">{item.title}</span>
                  </span>
                  <ChevronDown aria-hidden="true" className="size-5 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
                </summary>
                <div className="mx-4 border-t border-line pb-5 pt-3 sm:mx-5">
                  <p className="mb-3 text-small text-ink">{item.text}</p>
                  <TextLink href={href} arrow>{action}</TextLink>
                </div>
              </details>
            );
          })}
        </div>
        <Notice tone="warning" icon={<ShieldAlert />} title={t.today.noticeTitle}
          className="home-research-notice mt-5 border border-warning-ink/25 border-l-4 border-l-warning-ink">
          {t.today.notice}
        </Notice>
      </Section>

      <HomeEducation />
      <HomeApplications />
      <HomePrivacy />

      <Section spacing="tight" className="home-launch border-b border-line" aria-labelledby="launch-title">
        <div className="home-launch-panel">
          <Heading id="launch-title" size="h1" as="h2" className="text-balance">{t.cta.closingTitle}</Heading>
          <p className="max-w-[50ch] text-pretty text-body text-muted">{t.cta.closingLead}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button href={STUDIO_HREF} variant="accent">{t.hero.primary}</Button>
            <Button href={SIMULATOR_DEMO_HREF} variant="secondary" icon={<Play />}>{t.hero.demo}</Button>
          </div>
        </div>
      </Section>
    </div>
  );
}
