"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Button, ConfirmAction, EmptyState, Input, Notice, Progress } from "@/components/ui";
import { useMessages } from "@/i18n";
import {
  MODEL_IDS,
  getSampleStore,
  summariseSamples,
  type UseRecognitionResult,
} from "@/features/recognition";
import { formatMessage, vocabulary } from "@/features/language";
import { studioMessages } from "./messages";
import { counted } from "./studioHooks";

const EMPTY_SAMPLES: readonly never[] = [];

function downloadJson(name: string, text: string) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function TrainPanel({
  recognition,
  hasSource,
  modelId,
  onUseUserModel,
}: {
  recognition: UseRecognitionResult;
  hasSource: boolean;
  modelId: string;
  onUseUserModel: () => void;
}) {
  const t = useMessages(studioMessages);
  const store = getSampleStore();
  const samples = useSyncExternalStore(store.subscribe.bind(store), store.getSnapshot.bind(store), () => EMPTY_SAMPLES);
  const classes = summariseSamples(samples);

  const [label, setLabel] = useState("");
  const [hindi, setHindi] = useState("");
  // What was typed stays as typed; it is brought into 5 to 60 when the field is left and when recording starts.
  const [countText, setCountText] = useState("15");
  const limitCount = () => {
    const count = Math.max(5, Math.min(60, Math.round(Number(countText)) || 15));
    setCountText(String(count));
    return count;
  };
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLParagraphElement>(null);
  const totalSamples = classes.reduce((sum, c) => sum + c.count, 0);

  const rec = recognition.recording;
  const busy = rec.status === "waiting" || rec.status === "capturing" || rec.status === "saving";

  const statusNotice =
    rec.status === "done" ? t.recDone
    : rec.status === "cancelled" ? t.recCancelled
    : rec.status === "error" ? (rec.errorCode === "invalid_label" ? t.recErrorLabel : t.recError)
    : null;

  const start = () => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const classId = trimmed.toUpperCase().replace(/\s+/g, "_");
    try {
      // "ASL" is not shown: it is the key under which this model's signs are stored (see ISL_USER_INFO.signLanguage).
      vocabulary.registerCustomClass({ classId, label: trimmed, signLanguage: "ASL", hi: hindi.trim() || null });
    } catch {
      /* label too long etc.: the controller reports invalid_label */
    }
    setNotice(null);
    recognition.startRecording(classId, trimmed, limitCount());
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-muted">{t.trainIntro}</p>
      {!hasSource && <Notice tone="info" compact>{t.needSource}</Notice>}
      <Input label={t.trainLabel} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} disabled={busy} />
      <Input label={t.trainHindi} value={hindi} onChange={(e) => setHindi(e.target.value)} maxLength={60} lang="hi" disabled={busy} />
      {/* No "one hand / two hands" choice: the recorder takes the number from the first steady frame it sees. */}
      <div className="flex flex-col gap-2">
        <Input
          label={t.trainCount}
          hint={t.trainCountHint}
          type="number"
          inputMode="numeric"
          min={5}
          max={60}
          value={countText}
          onChange={(e) => setCountText(e.target.value)}
          onBlur={limitCount}
          disabled={busy}
        />
        <p className="text-caption text-muted">{t.trainHandsNote}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {busy ? (
          <Button variant="secondary" onClick={recognition.cancelRecording}>
            {t.cancel}
          </Button>
        ) : (
          <Button variant="primary" onClick={start} disabled={!hasSource || !label.trim()}>
            {t.record}
          </Button>
        )}
      </div>
      {busy && (
        <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-3 text-small">
          <Progress
            label={<span className="wrap-anywhere">{t.recording} “{rec.label}”</span>}
            value={rec.captured}
            max={Math.max(1, rec.target)}
            valueText={formatMessage(t.recProgress, { captured: rec.captured, target: rec.target })}
            showValue
            tone="success"
            size="sm"
          />
          {/* The element stays, so each new hint is announced once. */}
          <p role="status" className="text-muted">{rec.hint ? t.hint[rec.hint] : ""}</p>
        </div>
      )}
      {notice ? (
        <Notice tone={notice.failed ? "danger" : "success"} compact live="polite">{notice.text}</Notice>
      ) : statusNotice ? (
        <Notice tone={rec.status === "error" ? "danger" : "success"} compact live="polite">{statusNotice}</Notice>
      ) : null}

      {modelId !== MODEL_IDS.islUser && classes.length > 0 && (
        <Notice
          tone="info"
          compact
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onUseUserModel();
                // This notice goes away with the press: go to the signs that will now be read.
                listRef.current?.focus();
              }}
            >
              {t.switchToUser}
            </Button>
          }
        >
          {t.trainUsesUserModel}
        </Notice>
      )}

      <div className="flex flex-col gap-2">
        <p ref={listRef} tabIndex={-1} className="text-small font-semibold text-ink">{t.recorded}</p>
        {classes.length === 0 ? (
          <EmptyState compact title={t.noClasses}>{t.noClassesBody}</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {classes.map((c) => (
              <li key={c.classId} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-small">
                <span className="min-w-0 wrap-anywhere text-ink">
                  <span className="font-semibold">{c.label}</span> · {c.hands === 2 ? t.twoHandsOpt : t.oneHand} · {counted(c.count, t.samplesOne, t.samplesMany)}
                </span>
                <ConfirmAction
                  label={<>{t.deleteClass}<span className="sr-only"> “{c.label}”</span></>}
                  title={formatMessage(t.deleteClassTitle, { label: c.label })}
                  description={formatMessage(t.deleteClassBody, { samples: counted(c.count, t.samplesOne, t.samplesMany) })}
                  confirmLabel={t.deleteClassConfirm}
                  cancelLabel={t.keep}
                  failedLabel={t.deleteFailed}
                  onConfirm={() => store.removeClass(c.classId)}
                  focusAfterConfirm={listRef}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={classes.length === 0}
          onClick={async () => downloadJson("rtslr-samples.json", await store.exportJson())}
        >
          {t.exportSamples}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
          {t.importSamples}
        </Button>
        {/* Opened by the button above; `hidden` keeps it out of the tab order and away from screen readers. */}
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const input = e.target;
            const file = input.files?.[0];
            if (!file) return;
            try {
              const r = await store.importJson(await file.text(), "merge");
              setNotice({ text: formatMessage(t.importDone, { signs: counted(r.classes, t.signsOne, t.signsMany), samples: counted(r.samples, t.samplesOne, t.samplesMany) }), failed: false });
            } catch {
              setNotice({ text: t.importFailed, failed: true });
            }
            input.value = "";
          }}
        />
      </div>
      {classes.length > 0 && (
        <ConfirmAction
          label={t.clearAll}
          title={t.clearAllTitle}
          description={formatMessage(t.clearAllBody, { signs: counted(classes.length, t.signsOne, t.signsMany), samples: counted(totalSamples, t.samplesOne, t.samplesMany) })}
          confirmLabel={t.clearAll}
          cancelLabel={t.keep}
          failedLabel={t.deleteFailed}
          onConfirm={() => {
            // "Samples saved." must not stay when they are gone.
            recognition.clearRecordingStatus();
            setNotice(null);
            return store.clearAll();
          }}
          focusAfterConfirm={listRef}
        />
      )}
    </div>
  );
}
