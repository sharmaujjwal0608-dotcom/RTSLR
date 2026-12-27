"use client";

import { useState } from "react";
import { Copy, Share2, UserPlus } from "lucide-react";
import { Badge, Button, Container, Heading, Notice } from "@/components/ui";
import { roomLink, type CallRole, type TransportStatus, type UseCallSessionResult } from "@/features/call";
import { useMessages } from "@/i18n";
import { Conversation } from "./Conversation";
import { CALL_TITLE_ID, callMessages, type RoomProblem } from "./messages";
import { SignerStage } from "./SignerStage";
import { SpeakerStage } from "./SpeakerStage";

export interface CallRoomProps {
  call: UseCallSessionResult;
  role: CallRole;
  onRetry: () => void;
  onNewRoom: () => void;
  onLeave: () => void;
}

const PROBLEMS: readonly TransportStatus[] = ["full", "failed", "closed", "unsupported"];
const problemOf = (status: TransportStatus): RoomProblem | null => (PROBLEMS.includes(status) ? (status as RoomProblem) : null);

export function CallRoom({ call, role, onRetry, onNewRoom, onLeave }: CallRoomProps) {
  const t = useMessages(callMessages);
  const [inviteOpen, setInviteOpen] = useState(false);
  const problem = problemOf(call.status);
  // No way to take part here any more: no camera or microphone either. "failed" can be tried again, so it stays.
  const shut = problem !== null && problem !== "failed";
  const together = call.peerPresent;
  const state = call.status === "connecting" || call.status === "reconnecting" ? call.status : together ? "together" : "waiting";
  const showInvite = !problem && (inviteOpen || !together);

  return (
    <Container className="call-room">
      <div className="call-bar">
        <Heading size="h3" as="h1" id={CALL_TITLE_ID} tabIndex={-1}>{t.title}</Heading>
        <Badge tone={problem ? "danger" : state === "together" ? "success" : state === "reconnecting" ? "warning" : "neutral"}>
          <span role="status">{problem ? t.problems[problem].title : t.states[state]}</span>
        </Badge>
        {call.people !== null && !problem && (
          <span className="text-small text-muted">{t.people.replace("{count}", String(call.people))}</span>
        )}
        <div className="ml-auto flex gap-2">
          {together && !problem && (
            <Button variant="ghost" size="sm" leadingIcon={<UserPlus />} aria-expanded={inviteOpen} onClick={() => setInviteOpen((open) => !open)}>
              {t.invite}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onLeave}>{t.leave}</Button>
        </div>
      </div>

      {problem && (
        <Notice
          tone="danger"
          live="assertive"
          title={t.problems[problem].title}
          actions={
            problem === "unsupported" ? null : (
              <>
                {problem === "failed" && <Button size="sm" onClick={onRetry}>{t.tryAgain}</Button>}
                <Button size="sm" variant={problem === "failed" ? "secondary" : "primary"} onClick={onNewRoom}>{t.newRoom}</Button>
              </>
            )
          }
        >
          {t.problems[problem].text}
        </Notice>
      )}
      {call.status === "reconnecting" && <Notice tone="warning" compact>{t.reconnectingNote}</Notice>}
      {!problem && call.people !== null && call.people > 2 && (
        <Notice tone="warning" live="polite" title={t.crowdTitle}>{t.crowd}</Notice>
      )}

      {showInvite && call.room && <Invite code={call.room} />}

      <div className="call-main" data-alone={shut || undefined}>
        {!shut && (
          <section className="call-stage" aria-label={role === "signer" ? t.signerTitle : t.speakerTitle}>
            {role === "signer" ? <SignerStage call={call} /> : <SpeakerStage call={call} />}
          </section>
        )}
        <Conversation call={call} role={role} disabled={problem !== null} />
      </div>
      {!problem && <p className="text-caption text-muted">{t.stayNote}</p>}
    </Container>
  );
}

function Invite({ code }: { code: string }) {
  const t = useMessages(callMessages);
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const link = roomLink(window.location.origin, code);
  const canShare = typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: t.shareText, url: link });
    } catch {
      /* Closed without sharing, or not allowed: the link and the code are still on screen. */
    }
  };

  return (
    <section aria-labelledby="call-invite" className="call-invite">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="call-invite" className="text-h4 text-ink">{t.inviteTitle}</h2>
        <p className="text-small text-muted">{t.inviteLead}</p>
        <p className="select-all break-all text-small text-ink">{link}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button leadingIcon={<Copy />} onClick={() => void copy()}>{t.copyLink}</Button>
        {canShare && <Button variant="secondary" leadingIcon={<Share2 />} onClick={() => void share()}>{t.share}</Button>}
        <span role="status" className="text-small text-ink">
          {result === "copied" ? t.copied : result === "failed" ? t.copyFailed : ""}
        </span>
      </div>
      <p className="call-invite-code text-small text-muted">
        {t.codeAloud}
        <span className="select-all whitespace-nowrap font-mono text-h4 text-ink">{code}</span>
      </p>
    </section>
  );
}
