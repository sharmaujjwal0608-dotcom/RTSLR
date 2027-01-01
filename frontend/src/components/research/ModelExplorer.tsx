"use client";

import { Badge } from "@/components/ui";
import { MODEL_RECORDS, type ModelInputId, type ModelRecord, type ModelRecordKey } from "@/content/research/system";
import { defineMessages, useMessages } from "@/i18n";
import { commonMessages } from "./sections";
import { DocSection, Fact, Mono, lineTargetClass } from "./parts";

export const modelMessages = defineMessages({
  en: {
    intro:
      "Everything the Studio can run, with the description and limits the Studio itself shows for it. Both ISL models here are experimental. One slot, a validated ISL model, is empty and stays visible so that nothing else is mistaken for it.",
    titles: {
      isl_unified_a: "ISL letters and 52 words (Stage A)",
      isl_unified_trial: "ISL letters and 139 words (trial)",
      own_signs: "Your own signs",
      legacy_asl: "ASL letters (American Sign Language)",
      simulator: "Simulator",
      validated_isl: "Validated ISL model — none yet",
    } satisfies Record<ModelRecordKey, string>,
    available: "Runs today",
    missing: "Does not exist",
    kind: "Kind",
    modelId: "Model id",
    version: "Version",
    signLanguage: "Sign language",
    input: "Input type",
    scoreType: "Score type",
    validated: "Validated",
    notValidated: "No",
    module: "Module",
    none: "None",
    noVersion: "None: there is no model file",
    inputs: {
      single_hand_static: "One hand, static pose (63-D vector)",
      single_or_dual_static: "One hand (63-D) or two hands together (156-D), static pose",
      sequence: "A short window of raw hand and body landmarks over time",
      synthetic_frames: "None: it produces synthetic hand frames in place of the camera",
    } satisfies Record<ModelInputId, string>,
    classifierScore: "Classifier score, not a probability",
    simulatorScore: "None of its own: the selected model scores the synthetic frames",
    noScore: "Not applicable: there is no model",
    requires: "What a validated ISL model requires",
    listLabel: "Models",
  },
  hi: {
    intro:
      "स्टूडियो जो कुछ चला सकता है, वह सब यहाँ है — उसी विवरण और उन्हीं सीमाओं के साथ जो स्टूडियो ख़ुद दिखाता है। यहाँ के दोनों ISL मॉडल प्रयोगात्मक हैं। एक स्थान — प्रमाणित ISL मॉडल — ख़ाली है और दिखता रहता है, ताकि किसी और चीज़ को वह न समझ लिया जाए।",
    titles: {
      isl_unified_a: "ISL के अक्षर और 52 शब्द (स्टेज A)",
      isl_unified_trial: "ISL के अक्षर और 139 शब्द (परीक्षण)",
      own_signs: "आपके अपने संकेत",
      legacy_asl: "ASL के अक्षर (अमेरिकी सांकेतिक भाषा)",
      simulator: "सिम्युलेटर",
      validated_isl: "प्रमाणित ISL मॉडल — अभी कोई नहीं",
    } satisfies Record<ModelRecordKey, string>,
    available: "आज चलता है",
    missing: "मौजूद नहीं है",
    kind: "प्रकार",
    modelId: "मॉडल आईडी",
    version: "संस्करण",
    signLanguage: "सांकेतिक भाषा",
    input: "इनपुट का प्रकार",
    scoreType: "स्कोर का प्रकार",
    validated: "प्रमाणित",
    notValidated: "नहीं",
    module: "मॉड्यूल",
    none: "कोई नहीं",
    noVersion: "कोई नहीं: मॉडल फ़ाइल मौजूद नहीं है",
    inputs: {
      single_hand_static: "एक हाथ, स्थिर मुद्रा (63-D वेक्टर)",
      single_or_dual_static: "एक हाथ (63-D) या दोनों हाथ एक साथ (156-D), स्थिर मुद्रा",
      sequence: "हाथों और शरीर के लैंडमार्क की थोड़ी देर की कड़ी",
      synthetic_frames: "कोई नहीं: यह कैमरे की जगह कृत्रिम हाथ-फ़्रेम बनाता है",
    } satisfies Record<ModelInputId, string>,
    classifierScore: "क्लासिफ़ायर स्कोर, प्रायिकता नहीं",
    simulatorScore: "अपना कोई नहीं: चुना हुआ मॉडल कृत्रिम फ़्रेमों को स्कोर देता है",
    noScore: "लागू नहीं: कोई मॉडल नहीं है",
    requires: "प्रमाणित ISL मॉडल के लिए क्या चाहिए",
    listLabel: "मॉडल",
  },
});

function ModelEntry({ model }: { model: ModelRecord }) {
  const t = useMessages(modelMessages);
  const common = useMessages(commonMessages);
  const headingId = `model-${model.key}`;

  const score =
    model.scoreType === "classifier_score"
      ? t.classifierScore
      : model.kind === "simulator"
        ? t.simulatorScore
        : t.noScore;

  return (
    <li>
      <article aria-labelledby={headingId} className="border-b border-line py-8">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <h3 id={headingId} tabIndex={-1} className={`${lineTargetClass} min-w-0 text-h3 break-words text-ink`}>
            {t.titles[model.key]}
          </h3>
          <Badge tone={model.exists ? "neutral" : "warning"}>{model.exists ? t.available : t.missing}</Badge>
        </header>

        <p lang="en" className="mt-3 max-w-reading text-body text-ink">
          {model.description}
        </p>

        <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <Fact label={t.kind}>
            <Mono>{model.kind}</Mono>
          </Fact>
          <Fact label={t.modelId}>{model.id ? <Mono>{model.id}</Mono> : t.none}</Fact>
          <Fact label={t.version}>
            {model.version ? <Mono>{model.version}</Mono> : model.exists ? t.none : t.noVersion}
          </Fact>
          <Fact label={t.signLanguage}>{model.signLanguage ?? t.none}</Fact>
          <Fact label={t.input}>{model.input && model.exists ? t.inputs[model.input] : t.noScore}</Fact>
          <Fact label={t.scoreType}>{score}</Fact>
          <Fact label={t.validated}>
            <Badge tone="warning">{t.notValidated}</Badge>
          </Fact>
          <Fact label={t.module}>
            <Mono>{model.module}</Mono>
          </Fact>
        </dl>

        {model.requires.length > 0 ? (
          <div className="mt-8">
            <h4 className="text-h4 text-ink">{t.requires}</h4>
            <ul lang="en" className="mt-3 flex max-w-reading list-disc flex-col gap-2 pl-5 text-small text-ink">
              {model.requires.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-8">
          <h4 className="text-h4 text-ink">{common.limitations}</h4>
          <ul lang="en" className="mt-3 flex max-w-reading list-disc flex-col gap-2 pl-5 text-small text-ink">
            {model.limitations.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </article>
    </li>
  );
}

export function ModelExplorer() {
  const t = useMessages(modelMessages);
  return (
    <DocSection id="models" intro={<p>{t.intro}</p>}>
      <ul aria-label={t.listLabel} className="flex max-w-narrow flex-col border-t border-line">
        {MODEL_RECORDS.map((model) => (
          <ModelEntry key={model.key} model={model} />
        ))}
      </ul>
    </DocSection>
  );
}
