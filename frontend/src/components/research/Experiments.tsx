"use client";

import { FlaskConical } from "lucide-react";
import { Badge, Disclosure, EmptyState, ExternalLink, ScrollRegion } from "@/components/ui";
import { isHttpUrl, meetsSignerMinimum } from "@/content/research/guards";
import { EXPERIMENT_PLANS, EXPERIMENT_PREREQUISITES, type ExperimentPlan } from "@/content/research/notes";
import type { RtslrExperiment } from "@/content/research/types";
import { defineMessages, useMessages } from "@/i18n";
import { commonMessages } from "./sections";
import {
  DocSection,
  Fact,
  HashLink,
  Mono,
  SubHeading,
  captionClass,
  entryTargetClass,
  lineTargetClass,
  rowHeadClass,
  tableClass,
  tdClass,
  thClass,
} from "./parts";

/** EXPERIMENT_SPECS.md: with fewer than 5 signers a result is a pilot, not a headline claim. */
export const PILOT_SIGNER_THRESHOLD = 5;

/** The records end their notes with what the run does not show, after these words. */
const NOT_SHOWN_MARK = "Not shown: ";

/** Splits a record's notes into the notes and the list of what the run does not show. */
export function splitNotes(notes: string | undefined): { notes: string; notShown: string } {
  const text = notes?.trim() ?? "";
  const at = text.indexOf(NOT_SHOWN_MARK);
  if (at < 0) return { notes: text, notShown: "" };
  return { notes: text.slice(0, at).trim(), notShown: text.slice(at + NOT_SHOWN_MARK.length).trim() };
}

export const experimentMessages = defineMessages({
  en: {
    intro:
      "Only results that RTSLR itself measured belong here. Each one states its dataset, protocol, feature version and seed, how many people in the test were not in the training data, where the saved artefacts are, and what the run does not show.",
    resultsTitle: "RTSLR results",
    emptyTitle: "No run has been recorded here yet",
    empty:
      "This list holds only runs written up in full: dataset, number of signers, protocol, seed and saved artefacts. No run has been written up that way yet. The first test figures of the experimental models are quoted, with their limits, in each model's notes in the model explorer. No latency or frame-rate measurement has been recorded. Figures published by other groups are never shown in their place.",
    emptyCount: "Recorded runs",
    resultCount: (count: number) => (count === 1 ? "1 recorded run" : `${count} recorded runs`),
    pilot: (minimum: number) => `Pilot: fewer than ${minimum} signers`,
    pilotUnknown: "Pilot: number of new signers not known",
    signersUnknown: "Not known",
    notShown: "What this run does not show",
    method: "How it was measured: data, protocol, versions and saved files",
    date: "Date",
    experiment: "Experiment",
    dataset: "Dataset version",
    signers: "Signers not in the training data",
    samples: "Samples",
    protocol: "Protocol",
    featureVersion: "Feature version",
    seed: "Seed",
    commit: "Commit",
    artefacts: "Artefacts",
    openArtefacts: "Open the saved artefacts",
    notes: "Notes",
    metricsCaption: (title: string) => `Measured metrics for ${title}`,
    metric: "Metric",
    value: "Value",
    spread: "Spread across folds",
    noSpread: "Not reported",
    plansTitle: "Planned experiments",
    plansIntro:
      "These are specifications, not results. None of them has been run as written. They say what will be measured and how, so that the protocol is fixed before any data is seen. The experimental models were tested in other ways: those runs are the ones recorded above.",
    plan: "Plan, not run",
    outline: "Outline only, not run",
    hasRuns: "Run recorded above",
    question: "Question",
    measures: "What will be measured",
    scheduled: "Roadmap item",
    prerequisites: "Needed before any of them can start",
    plansLabel: "Planned experiment specifications",
  },
  hi: {
    intro:
      "यहाँ केवल वही नतीजे आते हैं जो RTSLR ने ख़ुद मापे हों। हर नतीजे के साथ उसका डेटासेट, प्रोटोकॉल, फ़ीचर संस्करण और सीड लिखा है, जाँच में कितने लोग प्रशिक्षण डेटा से बाहर के थे, सहेजे गए आर्टिफ़ैक्ट कहाँ हैं, और यह रन क्या नहीं दिखाता।",
    resultsTitle: "RTSLR के नतीजे",
    emptyTitle: "यहाँ अभी तक कोई रन दर्ज नहीं हुआ है",
    empty:
      "इस सूची में केवल वे रन आते हैं जो पूरे ब्योरे के साथ लिखे गए हों: डेटासेट, संकेतकर्ताओं की संख्या, प्रोटोकॉल, सीड और सहेजे गए आर्टिफ़ैक्ट। अभी तक कोई रन इस तरह दर्ज नहीं हुआ है। प्रयोगात्मक मॉडलों की पहली जाँच के आँकड़े, अपनी सीमाओं के साथ, मॉडल एक्सप्लोरर में हर मॉडल की टिप्पणियों में हैं। विलंब या फ़्रेम दर का कोई माप दर्ज नहीं है। दूसरे समूहों के प्रकाशित आँकड़े उनकी जगह कभी नहीं दिखाए जाते।",
    emptyCount: "दर्ज रन",
    resultCount: (count: number) => `${count} दर्ज रन`,
    pilot: (minimum: number) => `पायलट: ${minimum} से कम संकेतकर्ता`,
    pilotUnknown: "पायलट: नए संकेतकर्ताओं की संख्या पता नहीं",
    signersUnknown: "पता नहीं",
    notShown: "यह रन क्या नहीं दिखाता",
    method: "कैसे मापा गया: डेटा, प्रोटोकॉल, संस्करण और सहेजी गई फ़ाइलें",
    date: "तारीख़",
    experiment: "प्रयोग",
    dataset: "डेटासेट संस्करण",
    signers: "प्रशिक्षण डेटा से बाहर के संकेतकर्ता",
    samples: "नमूने",
    protocol: "प्रोटोकॉल",
    featureVersion: "फ़ीचर संस्करण",
    seed: "सीड",
    commit: "कमिट",
    artefacts: "आर्टिफ़ैक्ट",
    openArtefacts: "सहेजे गए आर्टिफ़ैक्ट खोलें",
    notes: "टिप्पणियाँ",
    metricsCaption: (title: string) => `${title} के मापे गए मेट्रिक`,
    metric: "मेट्रिक",
    value: "मान",
    spread: "फ़ोल्ड के बीच फैलाव",
    noSpread: "नहीं बताया गया",
    plansTitle: "नियोजित प्रयोग",
    plansIntro:
      "ये विनिर्देश हैं, नतीजे नहीं। इनमें से कोई भी प्रयोग जैसा लिखा है वैसा किया नहीं गया है। ये बताते हैं कि क्या और कैसे मापा जाएगा, ताकि डेटा देखने से पहले ही प्रोटोकॉल तय रहे। प्रयोगात्मक मॉडलों की जाँच दूसरे तरीक़ों से हुई: वे रन ऊपर दर्ज हैं।",
    plan: "योजना, किया नहीं गया",
    outline: "केवल रूपरेखा, किया नहीं गया",
    hasRuns: "रन ऊपर दर्ज है",
    question: "प्रश्न",
    measures: "क्या मापा जाएगा",
    scheduled: "रोडमैप मद",
    prerequisites: "इनमें से कोई भी शुरू होने से पहले ज़रूरी",
    plansLabel: "नियोजित प्रयोगों के विनिर्देश",
  },
});

function ExperimentRecord({ record }: { record: RtslrExperiment }) {
  const t = useMessages(experimentMessages);
  const common = useMessages(commonMessages);
  const headingId = `${record.id}-title`;
  const caption = t.metricsCaption(record.title);
  const { notes, notShown } = splitNotes(record.notes);
  return (
    <li>
      <article
        id={record.id}
        aria-labelledby={headingId}
        tabIndex={-1}
        className={`${entryTargetClass} pt-10`}
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-label text-muted">
              {record.experimentId} <span aria-hidden="true">/</span> <time dateTime={record.date}>{record.date}</time>
            </p>
            <h4 id={headingId} lang="en" className="mt-1 text-h4 break-words text-ink">
              {record.title}
            </h4>
          </div>
          {meetsSignerMinimum(record.signers, PILOT_SIGNER_THRESHOLD) ? null : (
            <Badge tone="warning">{record.signers === null ? t.pilotUnknown : t.pilot(PILOT_SIGNER_THRESHOLD)}</Badge>
          )}
        </header>

        <dl className="mt-5 grid max-w-reading gap-x-8 gap-y-4 sm:grid-cols-2">
          <Fact label={t.signers}>
            {record.signers === null ? (
              // The record's own note starts with "Not known" and gives the reason.
              record.signersNote ? <span lang="en">{record.signersNote}</span> : t.signersUnknown
            ) : (
              <Mono>{record.signers}</Mono>
            )}
          </Fact>
          <Fact label={t.samples}>
            <Mono>{record.samples}</Mono>
          </Fact>
        </dl>

        <div className="mt-6">
          <ScrollRegion label={caption}>
            <table className={tableClass}>
              <caption className={captionClass}>{caption}</caption>
              <thead>
                <tr>
                  <th scope="col" className={thClass}>
                    {t.metric}
                  </th>
                  <th scope="col" className={thClass}>
                    {t.value}
                  </th>
                  <th scope="col" className={thClass}>
                    {t.spread}
                  </th>
                </tr>
              </thead>
              <tbody>
                {record.metrics.map((metric) => (
                  <tr key={metric.name}>
                    <th scope="row" lang="en" className={rowHeadClass}>
                      {metric.name}
                    </th>
                    <td className={`${tdClass} font-mono text-label whitespace-nowrap`}>
                      {metric.value}
                      {metric.unit ? ` ${metric.unit}` : ""}
                    </td>
                    <td className={`${tdClass} font-mono text-label whitespace-nowrap`}>
                      {metric.spread === null ? (
                        <span className="font-sans text-small text-muted">{t.noSpread}</span>
                      ) : (
                        `± ${metric.spread}${metric.unit ? ` ${metric.unit}` : ""}`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
          {/* Read with the numbers, never apart from them. */}
          {notShown ? (
            <div className="mt-5 max-w-reading border-l-2 border-line-strong pl-4">
              <p className="text-small font-semibold text-ink">{t.notShown}</p>
              <p lang="en" className="mt-1 text-small text-ink">
                {notShown}
              </p>
            </div>
          ) : null}
        </div>

        <Disclosure summary={t.method} className="mt-4">
          <dl className="grid max-w-reading gap-y-5 pt-1">
            <Fact label={t.dataset}>
              <span lang="en">{record.datasetVersion}</span>
            </Fact>
            <Fact label={t.protocol}>
              <span lang="en">{record.protocol}</span>
            </Fact>
            <Fact label={t.featureVersion}>
              <span lang="en">{record.featureVersion}</span>
            </Fact>
            <Fact label={t.seed}>
              <Mono>{record.seed}</Mono>
            </Fact>
            <Fact label={t.commit}>
              <span lang="en">{record.commit}</span>
            </Fact>
            <Fact label={t.artefacts}>
              {isHttpUrl(record.artefactsUrl) ? (
                <ExternalLink href={record.artefactsUrl} newTabLabel={common.newTab} className="text-small">
                  {t.openArtefacts}
                </ExternalLink>
              ) : (
                <Mono>{record.artefactsUrl}</Mono>
              )}
            </Fact>
            {notes ? (
              <Fact label={t.notes}>
                <span lang="en">{notes}</span>
              </Fact>
            ) : null}
          </dl>
        </Disclosure>
      </article>
    </li>
  );
}

function PlanEntry({ plan, hasRuns }: { plan: ExperimentPlan; hasRuns: boolean }) {
  const t = useMessages(experimentMessages);
  const headingId = `plan-${plan.id}`;
  return (
    <li>
      <article aria-labelledby={headingId} className="border-b border-line py-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <h4 id={headingId} tabIndex={-1} className={`${lineTargetClass} min-w-0 text-h4 break-words text-ink`}>
            <span className="mr-3 font-mono text-label font-medium text-muted">{plan.id}</span>
            <span lang="en">{plan.title}</span>
          </h4>
          {hasRuns ? (
            <Badge tone="info">{t.hasRuns}</Badge>
          ) : (
            <Badge tone="neutral">{plan.outlineOnly ? t.outline : t.plan}</Badge>
          )}
        </header>
        <dl className="mt-4 grid max-w-reading gap-y-4">
          <Fact label={t.question}>
            <span lang="en">{plan.question}</span>
          </Fact>
          {plan.measures.length > 0 ? (
            <Fact label={t.measures}>
              <ul lang="en" className="flex list-disc flex-col gap-1.5 pl-5">
                {plan.measures.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Fact>
          ) : null}
          {plan.roadmapId ? (
            <Fact label={t.scheduled}>
              <HashLink id={plan.roadmapId} mono>
                {plan.roadmapId}
              </HashLink>
            </Fact>
          ) : null}
        </dl>
      </article>
    </li>
  );
}

/**
 * RTSLR's own results, then the planned experiment specifications. With no
 * records it renders an explicit empty state; it never falls back to
 * published figures.
 */
export function Experiments({ experiments }: { experiments: RtslrExperiment[] }) {
  const t = useMessages(experimentMessages);
  const ranIds = new Set(experiments.map((record) => record.experimentId));

  return (
    <DocSection id="experiments" intro={<p>{t.intro}</p>}>
      <div className="flex flex-col gap-14">
        <div>
          <SubHeading id="experiment-results">{t.resultsTitle}</SubHeading>
          {experiments.length === 0 ? (
            <div data-testid="experiments-empty" className="mt-5 max-w-narrow">
              <EmptyState icon={<FlaskConical />} title={t.emptyTitle}>
                <p>{t.empty}</p>
                <p className="mt-2 text-caption">
                  {t.emptyCount}: <span className="font-mono text-ink">0</span>
                </p>
              </EmptyState>
            </div>
          ) : (
            <>
              <p className="mt-3 text-small text-muted">{t.resultCount(experiments.length)}</p>
              <ul aria-labelledby="experiment-results" className="mt-5 flex max-w-narrow flex-col border-t border-line">
                {experiments.map((record) => (
                  <ExperimentRecord key={record.id} record={record} />
                ))}
              </ul>
            </>
          )}
        </div>

        <div>
          <SubHeading id="experiment-plans">{t.plansTitle}</SubHeading>
          <p className="mt-3 max-w-reading text-body text-muted">{t.plansIntro}</p>
          <div className="mt-5 max-w-reading">
            <p className="text-caption font-semibold text-muted">{t.prerequisites}</p>
            <ul lang="en" className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-small text-ink">
              {EXPERIMENT_PREREQUISITES.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <ul aria-label={t.plansLabel} className="mt-6 flex max-w-narrow flex-col border-t border-line">
            {EXPERIMENT_PLANS.map((plan) => (
              <PlanEntry key={plan.id} plan={plan} hasRuns={ranIds.has(plan.id)} />
            ))}
          </ul>
        </div>
      </div>
    </DocSection>
  );
}
