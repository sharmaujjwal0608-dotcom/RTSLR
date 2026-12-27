"use client";

/**
 * What the unified ISL model (letters and words) sees right now: hands, body (standing or sitting), hand height,
 * whether the hand is moving, the sign in progress, the top letter guesses, and the last word check with its top
 * words. Reads the model's in-memory live state a few times a second; nothing is stored or uploaded.
 *
 * Nothing here is announced: the one status line on the stage speaks for the Studio. The two word settings are in
 * the Settings tab.
 */
import { useEffect, useState } from "react";
import { DataRow, DefinitionList } from "@/components/ui";
import { formatMessage } from "@/features/language";
import { unifiedLive, type UnifiedLive } from "@/features/recognition";
import { useMessages } from "@/i18n";
import { studioMessages } from "./messages";
import { counted } from "./studioHooks";

type Props = {
  /** The live camera is the source. */
  running: boolean;
  /** False while the readout is closed: it then reads nothing and redraws nothing. */
  active?: boolean;
};

const seconds = (ms: number) => (ms / 1000).toFixed(1);

export function UnifiedDiagnostics({ running, active = true }: Props) {
  const t = useMessages(studioMessages);
  const [live, setLive] = useState<UnifiedLive | null>(null);
  const reading = running && active;

  useEffect(() => {
    if (!reading) return;
    const id = window.setInterval(() => setLive(unifiedLive.current ? { ...unifiedLive.current } : null), 150);
    return () => window.clearInterval(id);
  }, [reading]);

  const shown = reading ? live : null;
  const check = shown?.lastCheck ?? null;
  const ago = check && shown ? (Math.max(0, Math.round((shown.t - check.t) / 100)) / 10).toFixed(1) : null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-caption text-muted">{t.seesIntro}</p>

      {!shown && <p className="text-small text-ink">{t.seesStart}</p>}

      {shown && (
        <>
          <DefinitionList>
            <DataRow label={t.seesHands} value={shown.hands} mono />
            <DataRow label={t.seesBody} value={t.seesBodyText[shown.body]} />
            <DataRow
              label={t.seesHandHeight}
              value={`${shown.handHeight === null ? "–" : shown.handHeight.toFixed(2)} (${shown.raised ? t.seesRaised : t.seesDown})`}
            />
            <DataRow label={t.seesHand} value={shown.moving ? t.seesMoving : t.seesStill} />
          </DefinitionList>

          <p className="text-small font-semibold text-ink">
            {shown.segment
              ? `${formatMessage(t.seesSign, { seconds: seconds(shown.segment.ms) })}${shown.segment.letterRuns ? `, ${counted(shown.segment.letterRuns, t.seesHeldLetterOne, t.seesHeldLetters)}` : ""}`
              : t.seesWaiting}
          </p>

          <div className="flex flex-col gap-1">
            <p className="text-caption text-muted">
              {t.seesLetters}
              {shown.moving ? ` ${t.seesLettersHidden}` : ""}
            </p>
            <ol className="studio-guesses">
              {shown.letters.length === 0 && <li>–</li>}
              {shown.letters.map((c, i) => (
                <li key={c.name}>
                  {i + 1}. {c.name} <span className="text-muted">{c.score.toFixed(2)}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-caption text-muted">
              {t.seesLastCheck}
              {check
                ? ` (${formatMessage(t.seesCheckWhen, { ago: ago ?? "0.0", seconds: seconds(check.ms) })}): ${t.seesOutcome[check.outcome]}${check.outcome === "no_word" ? ` (${formatMessage(t.seesNeeds, { score: check.needed.toFixed(2) })})` : ""}`
                : `: ${t.seesNone}`}
            </p>
            {check && check.words.length > 0 && (
              <ol className="studio-guesses">
                {check.words.map((w, i) => (
                  <li key={w.name}>
                    {i + 1}. {w.label} <span className="text-muted">{w.score.toFixed(2)}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}
    </div>
  );
}
