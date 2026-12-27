"use client";

import { Button, Notice, Select, Switch } from "@/components/ui";
import { formatMessage } from "@/features/language";
import type { SimulatorPose } from "@/features/tracking";
import { useMessages } from "@/i18n";
import { studioMessages } from "./messages";
import { OFFERED_SIMULATOR_POSES } from "./simulatorPoses";
import { useModelName } from "@/content/models/names";
import { SIMULATOR_MODEL, type Studio } from "./useStudio";

export interface StudioControlsProps {
  studio: Studio;
  onChooseModel: () => void;
  onTypeInstead: () => void;
}

/** Under the stage: a sign model that did not load, and the simulator's own controls while it runs. */
export function StudioControls({ studio, onChooseModel, onTypeInstead }: StudioControlsProps) {
  const t = useMessages(studioMessages);
  const nameOf = useModelName();
  const {
    isSim, recognition, ownModelId, usesSimulatorModel, setSimulatorOptions,
    simPose, setSimPose, simTwoHands, setSimTwoHands, simPaused, setSimPaused,
  } = studio;
  const failed = recognition.modelStatus === "error";
  const running = failed && recognition.modelInfo && recognition.activeModelId ? recognition.activeModelId : null;

  return (
    <>
      {failed && (
        <Notice
          tone="danger"
          live="assertive"
          title={t.modelFailed}
          actions={
            <>
              <Button size="sm" onClick={recognition.reload}>{t.reloadModel}</Button>
              <Button size="sm" variant="secondary" onClick={onChooseModel}>{t.chooseModel}</Button>
              <Button size="sm" variant="secondary" onClick={onTypeInstead}>{t.typeInstead}</Button>
            </>
          }
        >
          {recognition.modelMessage}
          {running ? ` ${formatMessage(t.modelStillInUse, { name: nameOf(running, recognition.modelInfo?.name) })}` : ""}
        </Notice>
      )}

      {isSim && (
        <section aria-label={t.simulatorControls} className="flex flex-col gap-4 border-b border-line pb-5">
          {usesSimulatorModel && (
            <Notice tone="info" live="polite" compact>
              {formatMessage(t.simSwitched, { simulatorModel: nameOf(SIMULATOR_MODEL), yourModel: nameOf(ownModelId) })}
            </Notice>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <Select
              label={t.simulatorPose}
              hint={t.simulatorPoseHint}
              value={simPose}
              onChange={(e) => {
                const pose = e.target.value as SimulatorPose;
                setSimPose(pose);
                setSimulatorOptions({ pose, paused: false });
                setSimPaused(false);
              }}
              options={OFFERED_SIMULATOR_POSES.map((p) => ({ value: p, label: p }))}
            />
            <Switch
              label={t.twoHands}
              checked={simTwoHands}
              onChange={(e) => {
                setSimTwoHands(e.target.checked);
                setSimulatorOptions({ twoHands: e.target.checked });
              }}
            />
            <Switch
              label={t.pauseSim}
              checked={simPaused}
              onChange={(e) => {
                setSimPaused(e.target.checked);
                setSimulatorOptions({ paused: e.target.checked });
              }}
            />
          </div>
        </section>
      )}
    </>
  );
}
