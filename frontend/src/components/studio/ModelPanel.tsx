"use client";

import { useState } from "react";
import { Badge, Disclosure, Input, Notice, RadioGroup } from "@/components/ui";
import { MODEL_KEYS, useModelName } from "@/content/models/names";
import { formatMessage } from "@/features/language";
import { MODEL_IDS, UNIFIED_WORDS, choosableModels, type ModelLoadStatus, type RegistryEntry } from "@/features/recognition";
import { useMessages } from "@/i18n";
import type { ModelInfo, RecognitionCandidate } from "@/types/recognition";
import { studioMessages } from "./messages";

type Words = Readonly<Record<string, { en: string; hi: string }>>;
const MODEL_WORDS: Readonly<Record<string, Words>> = {
  [MODEL_IDS.unified]: UNIFIED_WORDS,
};

/** The words a model knows, in English and Hindi, with a search box. */
function WordList({ words }: { words: Words }) {
  const t = useMessages(studioMessages);
  const [query, setQuery] = useState("");
  const all = Object.values(words);
  const wanted = query.trim().toLowerCase();
  const found = wanted ? all.filter((word) => word.en.toLowerCase().includes(wanted) || word.hi.includes(wanted)) : all;
  return (
    <Disclosure summary={t.wordsTitle} aside={formatMessage(t.wordsCount, { count: all.length })}>
      <div className="flex flex-col gap-3">
        <Input
          type="search"
          label={t.wordsSearch}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
          hint={wanted ? formatMessage(t.wordsShown, { count: found.length }) : undefined}
        />
        {found.length === 0 ? (
          <p role="status">{t.wordsNone}</p>
        ) : (
          <ul className="studio-words text-small text-ink">
            {found.map((word) => (
              <li key={word.en}>
                <span>{word.en}</span>
                <span lang="hi" className="text-muted">{word.hi}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-caption">{t.wordsNote}</p>
      </div>
    </Disclosure>
  );
}

export function ModelPanel({
  models,
  modelId,
  onChange,
  status,
  message,
  info,
  candidates,
}: {
  models: RegistryEntry[];
  modelId: string;
  onChange: (id: string) => void;
  status: ModelLoadStatus;
  message: string | null;
  info: ModelInfo | null;
  candidates: RecognitionCandidate[];
}) {
  const t = useMessages(studioMessages);
  const nameOf = useModelName();
  const selected = models.find((m) => m.id === modelId);
  const words = MODEL_WORDS[modelId];

  // While the simulator runs, its own model is the one in use, so it is shown then and only then.
  const shown = selected && !choosableModels(models).includes(selected) ? [selected, ...choosableModels(models)] : choosableModels(models);
  const options = shown.map((model) => {
    const key = MODEL_KEYS[model.id];
    const text = key ? t.models[key] : null;
    const count = Object.keys(MODEL_WORDS[model.id] ?? {}).length;
    const lines: [string, string][] = !text
      ? [[t.modelReads, model.info.description]]
      : key === "validated"
        ? [[t.modelReads, model.info.description]]
        : [[t.modelReads, formatMessage(text.reads, { count })], [t.modelView, text.view], [t.modelLimit, text.limit]];
    // The list stays short: how to sit and the limits are shown for the chosen model.
    if (model.id !== modelId) lines.splice(1);
    return {
      value: model.id,
      label: <span className="font-semibold">{nameOf(model.id, model.info.name)}</span>,
      hint: (
        <span className="flex flex-col gap-0.5">
          {lines.map(([term, line]) => (
            <span key={term}>
              <span className="font-semibold text-ink">{term}:</span> {line}
            </span>
          ))}
        </span>
      ),
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <RadioGroup label={t.modelSelect} options={options} value={modelId} onValueChange={onChange} />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={status === "ready" ? "success" : status === "error" ? "danger" : "neutral"}>
          <span role="status">{t.modelStatus[status]}</span>
        </Badge>
        <Badge tone={info?.validated ? "success" : "warning"}>{info?.validated ? t.validated : t.notValidated}</Badge>
      </div>
      {message && <Notice tone={status === "error" ? "danger" : "info"} compact>{message}</Notice>}

      {words && <WordList key={modelId} words={words} />}

      {selected && (
        <Disclosure summary={t.modelMore}>
          <div className="flex flex-col gap-2" lang="en">
            <p className="text-ink">{selected.info.description}</p>
            <p className="font-semibold text-ink">{t.limitations}</p>
            <ul className="list-disc space-y-1 pl-5">
              {selected.info.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            {info && !words && (
              <p>
                {t.classes}: {info.classes.length > 0 ? info.classes.map((c) => c.label).join(", ") : "—"}
              </p>
            )}
          </div>
        </Disclosure>
      )}

      {candidates.length > 0 && (
        <div>
          <p className="text-small font-semibold text-ink">{t.candidates}</p>
          <ul className="mt-1 flex flex-col gap-1 font-mono text-small text-muted">
            {candidates.slice(0, 3).map((c) => (
              <li key={c.classId} className="flex justify-between">
                <span>{c.label}</span>
                <span>{c.score.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-caption text-muted">{t.scoreNote}</p>
    </div>
  );
}
