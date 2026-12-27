"use client";

import { useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Badge, Button, Container, Dialog, Disclosure, Heading, PageHeader, TextLink } from "@/components/ui";
import { useMessages } from "@/i18n";
import { studioMessages } from "./messages";
import { useModelName } from "@/content/models/names";
import { StudioBar } from "./StudioBar";
import { StudioControls } from "./StudioControls";
import { counted, useTranscriptOutput, useWideScreen } from "./studioHooks";
import { StudioPanel, type StudioTab } from "./StudioPanel";
import { StudioStage } from "./StudioStage";
import { TranscriptOptions, TranscriptPanel } from "./TranscriptPanel";
import { UnifiedDiagnostics } from "./UnifiedDiagnostics";
import { isUnified, useStudio } from "./useStudio";
import "./studio.css";

/**
 * The Studio screen. What it does is in `useStudio`; this file and its parts only place and show it.
 *
 * From 1024 px: a camera card and a transcript card beside each other, and under them a full-width card that opens to
 * models, settings, training and history (the layout of the first Studio). Below that: the stage,
 * the transcript, a bar with the four most used actions at the bottom, and the panel in a sheet.
 */
export function StudioClient() {
  const t = useMessages(studioMessages);
  const studio = useStudio();
  const wide = useWideScreen();
  const output = useTranscriptOutput(studio.transcript);
  const nameOf = useModelName();
  const { st, modelId, recognition, transcript, lastCommit, isRunning, isSim } = studio;

  const [tab, setTab] = useState<StudioTab>("model");
  const [sheetOpen, setSheetOpen] = useState(false);
  // The readout under the stage reads and redraws only while it is open.
  const [seesOpen, setSeesOpen] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const typeInstead = () => textRef.current?.focus();
  const toolsRef = useRef<HTMLDetailsElement>(null);
  const chooseModel = () => {
    setTab("model");
    if (!wide) return setSheetOpen(true);
    if (!toolsRef.current) return;
    toolsRef.current.open = true;
    toolsRef.current.querySelector("summary")?.focus();
  };

  const modelName = nameOf(modelId, recognition.modelInfo?.name);
  const panel = <StudioPanel studio={studio} tab={tab} onTabChange={setTab} />;
  const controls = <StudioControls studio={studio} onChooseModel={chooseModel} onTypeInstead={typeInstead} />;
  const options = <TranscriptOptions transcript={transcript} output={output} />;
  const sees = isUnified(modelId) && (
    <Disclosure summary={t.seesTitle} defaultOpen={seesOpen} onToggle={(event) => setSeesOpen(event.currentTarget.open)}>
      <UnifiedDiagnostics running={isRunning && !isSim} active={seesOpen} />
    </Disclosure>
  );

  return (
    <div className="studio-page">
      <PageHeader variant="tool" titleSize={wide ? "h2" : "h3"} title={t.title} lead={wide ? t.lead : undefined} />

      <Container size="wide" className="studio-layout">
        <div className="studio-main">
          {/* On a phone the two cards are one teal block and their boxes do not exist (display: contents). */}
          <div className="studio-block" data-tone={wide ? undefined : "brand"} role="group" aria-label={t.stageLabel}>
            <section className="studio-card" aria-label={t.cameraTitle}>
              {wide && (
                <div>
                  <Heading size="h3">{t.cameraTitle}</Heading>
                  <p className="mt-1 text-small text-muted">{t.privacy}</p>
                </div>
              )}
              <StudioStage studio={studio} wide={wide} onTypeInstead={typeInstead} />
              {wide && controls}
              {wide && (
                <p className="flex flex-wrap items-center gap-2 text-caption text-muted">
                  <Badge tone={recognition.modelInfo?.validated ? "success" : "warning"}>
                    {recognition.modelInfo?.validated ? t.validated : t.notValidated}
                  </Badge>
                  {modelName}
                </p>
              )}
              {wide && sees}
            </section>
            <section className="studio-card" aria-label={t.tabs.transcript}>
              {wide && <Heading size="h3">{t.tabs.transcript}</Heading>}
              <TranscriptPanel transcript={transcript} output={output} compact={!wide} textRef={textRef} />
              {wide && options}
            </section>
          </div>

          <p className="sr-only" aria-live="polite">
            {lastCommit ? `${t.added}: ${lastCommit.label}` : ""}
          </p>

          {wide ? (
            <section className="studio-card studio-tools" aria-label={t.panelLabel}>
              <Disclosure ref={toolsRef} summary={t.toolsTitle} aside={modelName}>{panel}</Disclosure>
            </section>
          ) : (
            <>
              {sees}
              <div className="studio-model-bar">
                <p className="min-w-0 text-small text-ink">
                  <span className="block text-caption text-muted">{t.modelNow}</span>
                  {modelName}
                </p>
                <Button variant="secondary" size="sm" leadingIcon={<SlidersHorizontal />} onClick={() => setSheetOpen(true)}>
                  {t.panelLabel}
                </Button>
              </div>
              {controls}
              {options}
            </>
          )}

          <p className="max-w-reading text-caption text-muted">
            {t.statement} <TextLink href="/research">{t.rndLink}</TextLink>
            {!wide && isRunning && <span className="studio-readouts"> · {counted(st.handCount, t.handsOne, t.handsMany)} · {st.fps} {t.fps}</span>}
          </p>
        </div>

        {!wide && (
          <Dialog open={sheetOpen} onClose={() => setSheetOpen(false)} title={t.panelLabel} closeLabel={t.close} size="lg" dismissOnOutsidePress>
            {panel}
          </Dialog>
        )}
      </Container>

      {!wide && <StudioBar studio={studio} output={output} />}
    </div>
  );
}
