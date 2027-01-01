"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button, Slider, Switch } from "@/components/ui";
import { formatMessage } from "@/features/language";
import {
  MODEL_WORDS,
  WORD_DELAY_RANGE,
  WORD_SCORE_RANGE,
} from "@/features/recognition";
import { useMessages } from "@/i18n";
import { studioMessages } from "./messages";

export type StudioSettings = {
  holdSeconds: number;
  minScore: number;
  repeatWhileHeld: boolean;
  mirror: boolean;
  skeleton: boolean;
  bbox: boolean;
  labels: boolean;
  smoothing: boolean;
};

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  holdSeconds: 1.2,
  minScore: 0.75,
  repeatWhileHeld: false,
  mirror: true,
  skeleton: true,
  bbox: false,
  labels: true,
  smoothing: true,
};

export interface SettingsPanelProps {
  /** The model in use: only the settings it reads are shown. */
  modelId: string;
  settings: StudioSettings;
  onChange: (patch: Partial<StudioSettings>) => void;
  /** The letters-and-words model: seconds from lowering the hands to the word being written, and the score a word needs. */
  wordDelay: number;
  onWordDelayChange: (seconds: number) => void;
  wordScore: number;
  onWordScoreChange: (score: number) => void;
}

const secondsText = (v: number) => `${v.toFixed(1)} s`;
const scoreText = (v: number) => v.toFixed(2);

/**
 * Settings of the model in use, then of the picture. A control that the model does not read is not shown.
 * One Reset puts back the defaults of everything shown here.
 */
export function SettingsPanel(props: SettingsPanelProps) {
  const t = useMessages(studioMessages);
  const { modelId, settings, onChange } = props;
  const unified = Object.hasOwn(MODEL_WORDS, modelId);
  const [wasReset, setWasReset] = useState(false);

  const hint = (text: string, value: string) => `${text} ${formatMessage(t.defaultValue, { value })}`;
  /** Any change after a reset takes the "back to defaults" line away again. */
  const changed = <Args extends unknown[]>(update: (...args: Args) => void) => (...args: Args) => {
    setWasReset(false);
    update(...args);
  };
  const change = changed(onChange);

  const reset = () => {
    const d = DEFAULT_STUDIO_SETTINGS;
    const picture = { mirror: d.mirror, skeleton: d.skeleton, bbox: d.bbox, labels: d.labels, smoothing: d.smoothing };
    if (unified) {
      onChange(picture);
      props.onWordDelayChange(WORD_DELAY_RANGE.default);
      props.onWordScoreChange(WORD_SCORE_RANGE.default);
    } else {
      onChange(d);
    }
    setWasReset(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="studio-settings-writing" className="flex flex-col gap-5">
        <h2 id="studio-settings-writing" className="text-small font-semibold text-ink">{t.settingsWriting}</h2>

        {unified && (
          <>
            <Slider
              label={t.wordDelay}
              hint={hint(t.wordDelayHint, secondsText(WORD_DELAY_RANGE.default))}
              min={WORD_DELAY_RANGE.min}
              max={WORD_DELAY_RANGE.max}
              step={WORD_DELAY_RANGE.step}
              value={props.wordDelay}
              onValueChange={changed(props.onWordDelayChange)}
              formatValue={secondsText}
            />
            <Slider
              label={t.wordScore}
              hint={hint(t.wordScoreHint, scoreText(WORD_SCORE_RANGE.default))}
              min={WORD_SCORE_RANGE.min}
              max={WORD_SCORE_RANGE.max}
              step={WORD_SCORE_RANGE.step}
              value={props.wordScore}
              onValueChange={changed(props.onWordScoreChange)}
              formatValue={scoreText}
            />
            <p className="text-caption text-muted">{t.wordsOnly}</p>
          </>
        )}

        {!unified && (
          <>
            <Slider
              label={t.holdSeconds}
              hint={hint(t.holdSecondsHint, secondsText(DEFAULT_STUDIO_SETTINGS.holdSeconds))}
              min={0.5}
              max={2.5}
              step={0.1}
              value={settings.holdSeconds}
              onValueChange={(v) => change({ holdSeconds: v })}
              formatValue={secondsText}
            />
            <Slider
              label={t.minScore}
              hint={hint(t.minScoreHint, scoreText(DEFAULT_STUDIO_SETTINGS.minScore))}
              min={0.5}
              max={0.95}
              step={0.05}
              value={settings.minScore}
              onValueChange={(v) => change({ minScore: v })}
              formatValue={scoreText}
            />
            <Switch
              label={t.repeatWhileHeld}
              hint={t.repeatWhileHeldHint}
              checked={settings.repeatWhileHeld}
              onChange={(e) => change({ repeatWhileHeld: e.target.checked })}
            />
          </>
        )}
      </section>

      <section aria-labelledby="studio-settings-picture" className="flex flex-col gap-5 border-t border-line pt-5">
        <h2 id="studio-settings-picture" className="text-small font-semibold text-ink">{t.settingsPicture}</h2>
        <Switch label={t.mirror} hint={t.mirrorHint} checked={settings.mirror} onChange={(e) => change({ mirror: e.target.checked })} />
        <Switch label={t.skeleton} checked={settings.skeleton} onChange={(e) => change({ skeleton: e.target.checked })} />
        <Switch label={t.bbox} checked={settings.bbox} onChange={(e) => change({ bbox: e.target.checked })} />
        <Switch label={t.labels} checked={settings.labels} onChange={(e) => change({ labels: e.target.checked })} />
        <Switch label={t.smoothing} hint={t.smoothingHint} checked={settings.smoothing} onChange={(e) => change({ smoothing: e.target.checked })} />
      </section>

      <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
        <Button variant="secondary" size="sm" leadingIcon={<RotateCcw />} onClick={reset}>{t.resetSettings}</Button>
        <p role="status" className="text-small text-ink">{wasReset ? t.settingsReset : ""}</p>
        <p className="text-caption text-muted">{t.settingsNote}</p>
      </div>
    </div>
  );
}
