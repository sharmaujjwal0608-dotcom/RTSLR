"use client";

import { Tabs } from "@/components/ui";
import { MODEL_IDS } from "@/features/recognition";
import { useMessages } from "@/i18n";
import { HistoryPanel } from "./HistoryPanel";
import { studioMessages } from "./messages";
import { ModelPanel } from "./ModelPanel";
import { SettingsPanel } from "./SettingsPanel";
import { TrainPanel } from "./TrainPanel";
import type { Studio } from "./useStudio";

export type StudioTab = "model" | "settings" | "train" | "history";

/** Model, Settings, Train and History. Every panel stays mounted, so what was set in one survives a visit to another. */
export function StudioPanel({ studio, tab, onTabChange }: { studio: Studio; tab: StudioTab; onTabChange: (tab: StudioTab) => void }) {
  const t = useMessages(studioMessages);
  const { transcript, models, modelId, chooseModel, recognition, hasSource, settings, updateSettings } = studio;

  const tabs = [
    {
      id: "model",
      label: t.tabs.model,
      content: (
        <ModelPanel
          models={models}
          modelId={modelId}
          onChange={chooseModel}
          status={recognition.modelStatus}
          message={recognition.modelMessage}
          info={recognition.modelInfo}
          candidates={recognition.state.latest?.candidates ?? []}
        />
      ),
    },
    {
      id: "settings",
      label: t.tabs.settings,
      content: (
        <SettingsPanel
          modelId={modelId}
          settings={settings}
          onChange={updateSettings}
          wordDelay={studio.wordDelay}
          onWordDelayChange={studio.updateWordDelay}
          wordScore={studio.wordScore}
          onWordScoreChange={studio.updateWordScore}
        />
      ),
    },
    {
      id: "train",
      label: t.tabs.train,
      content: (
        <TrainPanel
          recognition={recognition}
          hasSource={hasSource}
          modelId={modelId}
          onUseUserModel={() => chooseModel(MODEL_IDS.islUser)}
        />
      ),
    },
    {
      id: "history",
      label: t.tabs.history,
      content: <HistoryPanel transcript={transcript} />,
    },
  ];

  return <Tabs items={tabs} label={t.panelLabel} value={tab} onValueChange={(id) => onTabChange(id as StudioTab)} variant="pill" />;
}
