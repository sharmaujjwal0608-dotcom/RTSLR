"use client";

import { ArrowUpRight, Camera, ChevronDown, FlaskConical, Hand, PencilLine, Play, ShieldAlert } from "lucide-react";
import Link from "next/link";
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
  const experiences = [
    { icon: Camera, hue: "peach", href: STUDIO_HREF, title: t.cta.primary, detail: t.cta.primaryDetail, tag: t.cta.camera },
    { icon: Play, hue: "teal", href: SIMULATOR_DEMO_HREF, title: t.cta.secondary, detail: t.cta.secondaryDetail, tag: t.cta.cameraFree },
  ] as const;

  return (
    <div className="rtslr-home">
      <section aria-labelledby="home-title" className="home-hero border-b border-line">
        <Container size="wide" className="home-hero-layout">
          <div className="flex min-w-0 flex-col items-start gap-5 lg:gap-6">
            <p className="home-hero-status">{t.hero.status}</p>
            <Heading size="display" id="home-title" className="home-title">
              <span className="block">{t.hero.title}</span>{" "}
              <span className="block text-[color:var(--home-teal-ink)]">{t.hero.emphasis}</span>
            </Heading>
            <Lead className="max-w-[43ch]">{t.hero.lead}</Lead>
            <div className="flex flex-wrap gap-3">
              <Button href={STUDIO_HREF} variant="accent" icon={<ArrowUpRight />}>{t.hero.primary}</Button>
              <Button href={SIMULATOR_DEMO_HREF} variant="secondary" icon={<Play />}>{t.hero.demo}</Button>
            </div>
            <p className="text-small text-muted">{t.hero.demoNote}</p>
          </div>
          <StudioPreview />
        </Container>
      </section>

      <Section id="experience" spacing="tight" title={t.cta.title} className="home-experience">
        <ul className="grid gap-4 md:grid-cols-2">
          {experiences.map(({ icon: Icon, hue, href, title, detail, tag }) => (
            <li key={href}>
              <Link href={href} data-hue={hue} className="home-tone home-hover-card home-entry group">
                <div className="home-entry-preview" aria-hidden="true">
                  <span className="home-entry-frame"><Icon className="size-7" /></span>
                  <span className="home-entry-tracks"><i /><i /><i /></span>
                </div>
                <div className="home-entry-content">
                  <span className="text-caption font-bold text-[color:var(--home-highlight)]">{tag}</span>
                  <Heading as="h3" size="h3">{title}</Heading>
                  <p className="text-small text-muted">{detail}</p>
                  <ArrowUpRight aria-hidden="true" className="home-entry-arrow size-5" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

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
            <Button href={STUDIO_HREF} variant="accent" icon={<ArrowUpRight />}>{t.hero.primary}</Button>
            <Button href={SIMULATOR_DEMO_HREF} variant="secondary" icon={<Play />}>{t.hero.demo}</Button>
          </div>
        </div>
      </Section>
    </div>
  );
}
