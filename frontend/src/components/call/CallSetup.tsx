"use client";

import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { Badge, Button, Container, Disclosure, Heading, Input, Lead, RadioGroup, type Tone } from "@/components/ui";
import { readRoomCode, stagesFor, type CallRole, type PipelineDirection, type StageStatus } from "@/features/call";
import { useMessages } from "@/i18n";
import { CALL_TITLE_ID, callMessages } from "./messages";

export interface CallSetupProps {
  role: CallRole;
  onRole: (role: CallRole) => void;
  /** Room code from an invite link, or null. */
  invitedTo: string | null;
  onIgnoreInvite: () => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
}

/** Before the call: how will you talk, and in which room. */
export function CallSetup({ role, onRole, invitedTo, onIgnoreInvite, onCreate, onJoin }: CallSetupProps) {
  const t = useMessages(callMessages);
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const code = readRoomCode(input);
    if (code) onJoin(code);
    else setInvalid(true);
  };

  return (
    <Container className="call-setup">
      <div className="flex min-w-0 flex-col gap-10">
        <header className="flex flex-col items-start gap-3">
          <Badge tone="warning">{t.status}</Badge>
          <Heading size="h1" id={CALL_TITLE_ID} tabIndex={-1}>{t.title}</Heading>
          <Lead>{t.lead}</Lead>
        </header>

        <RadioGroup
          label={t.roleLabel}
          name="call-role"
          value={role}
          onValueChange={onRole}
          options={(["signer", "speaker"] as const).map((r) => ({ value: r, label: t.roles[r], hint: t.roleHints[r] }))}
        />

        {invitedTo ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-body text-ink">
              {t.invited} <span className="whitespace-nowrap font-mono text-small text-muted">{invitedTo}</span>
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="accent" size="lg" onClick={() => onJoin(invitedTo)}>{t.joinInvited}</Button>
              <Button variant="ghost" size="lg" onClick={onIgnoreInvite}>{t.otherRoom}</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <Button variant="accent" size="lg" className="self-start" onClick={onCreate}>{t.create}</Button>
            <p className="call-setup-or text-small text-muted">{t.or}</p>
            <form onSubmit={onSubmit} noValidate className="flex flex-wrap items-start gap-3">
              <Input
                label={t.codeLabel}
                hint={t.codeHint}
                error={invalid ? t.codeInvalid : undefined}
                value={input}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => {
                  setInput(event.target.value);
                  setInvalid(false);
                }}
                className="min-w-[14rem] flex-1"
              />
              {/* In line with the field, not with its label or its message. */}
              <Button type="submit" variant="secondary" className="call-setup-join" disabled={input.trim() === ""}>{t.join}</Button>
            </form>
          </div>
        )}

      </div>

      <aside aria-labelledby="call-privacy" className="flex flex-col gap-5 border-t border-line pt-6 lg:mt-14">
        <h2 id="call-privacy" className="flex items-center gap-2 text-h4 text-ink">
          <Lock aria-hidden="true" className="size-4 shrink-0" />
          {t.privacyTitle}
        </h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-small text-muted">
          {t.privacy.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <p className="text-small text-ink">{t.limits}</p>
        <Disclosure summary={t.pipelineTitle}>
          <div className="flex flex-col gap-6">
            <Stages direction="sign_to_speech" title={t.directionSign} />
            <Stages direction="speech_to_text" title={t.directionSpeech} />
          </div>
        </Disclosure>
      </aside>
    </Container>
  );
}

const STAGE_TONE: Record<StageStatus, Tone> = { ready: "success", skeleton: "warning", not_built: "neutral" };

function Stages({ direction, title }: { direction: PipelineDirection; title: string }) {
  const t = useMessages(callMessages);
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-small font-semibold text-ink">{title}</h3>
      <ol className="flex flex-col">
        {stagesFor(direction).map((stage) => (
          <li key={stage.id} className="flex items-center justify-between gap-3 border-b border-line py-2 text-small text-ink last:border-b-0">
            {t.stages[stage.id]}
            <Badge tone={STAGE_TONE[stage.status]}>{t.stageStatus[stage.status]}</Badge>
          </li>
        ))}
      </ol>
    </div>
  );
}
