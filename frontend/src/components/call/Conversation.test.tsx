import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createCaption, type Caption, type UseCallSessionResult } from "@/features/call";
import { I18nProvider } from "@/i18n";
import nextConfig from "../../../next.config";
import { Conversation } from "./Conversation";
import { callMessages } from "./messages";

/** What the screen shows for the findings of the security review of Call (F2, F3, F6). */

const own = createCaption("signer", "typed", "said before you came", 1, "own-1")!;
const sameRole: Caption = { ...createCaption("signer", "typed", "I sign too", 2, "other-1")!, sender: "bbbbbbbb" };

function show(overrides: Partial<UseCallSessionResult>) {
  const call: UseCallSessionResult = {
    room: "room1", status: "connected", peerPresent: false, people: 1,
    captions: [own, sameRole], unsent: new Set(), waiting: new Set(), queued: new Set(), clears: 0,
    join: () => true, leave: () => {}, send: () => null, clearCaptions: () => {},
    ...overrides,
  };
  render(
    <I18nProvider>
      <Conversation call={call} role="signer" disabled={false} />
    </I18nProvider>,
  );
  const lines = within(screen.getByRole("log")).getAllByRole("listitem");
  return { mine: lines[0], theirs: lines[1] };
}

afterEach(cleanup);

describe("conversation", () => {
  it("says a line nobody could read yet is waiting for the other person, not that it was not sent", () => {
    const { mine, theirs } = show({ waiting: new Set([own.id]) });
    expect(mine.textContent).toContain("Waiting for the other person");
    expect(mine.textContent).not.toContain("Not sent");
    expect(within(mine).queryByRole("button")).toBeNull();
    expect(theirs.textContent).not.toContain("Waiting for the other person");
  });

  it("keeps Not sent, with Send again, for a line the server did not take", () => {
    const { mine } = show({ unsent: new Set([own.id]), waiting: new Set([own.id]) });
    expect(mine.textContent).toContain("Not sent");
    expect(mine.textContent).not.toContain("Waiting for the other person");
    expect(within(mine).getByRole("button", { name: "Send again" })).toBeTruthy();
  });

  it("calls only our own lines You, also when the other person has the same role", () => {
    const { mine, theirs } = show({});
    expect(mine.textContent).toContain("You");
    expect(theirs.textContent).not.toContain("You");
    expect(theirs.textContent).toContain("Signer");
  });
});

describe("what people are told about the server", () => {
  it("says in both languages that whoever runs it can read the text in passing", () => {
    expect(callMessages.en.privacy.join(" ")).toMatch(/whoever runs that server can read it/);
    expect(callMessages.en.privacy.join(" ")).toMatch(/not encrypted/);
    expect(callMessages.hi.privacy.join(" ")).toContain("सर्वर चलाने वाला उसे गुज़रते समय पढ़ सकता है");
    expect(callMessages.hi.privacy).toHaveLength(callMessages.en.privacy.length);
    expect(callMessages.hi.waitingForReader).toMatch(/\S/);
  });

  it("keeps call addresses, which hold the room code and the client id, out of the development log", () => {
    const logging = nextConfig.logging;
    const ignore = (logging && typeof logging === "object" && typeof logging.incomingRequests === "object" && logging.incomingRequests.ignore) || [];
    const hidden = (url: string) => ignore.some((pattern) => pattern.test(url));
    expect(hidden("/api/call/abcd-efgh2-jkmn3?client=5f0c1c0e-aaaa")).toBe(true);
    expect(hidden("/api/call/abcd-efgh2-jkmn3")).toBe(true);
    expect(hidden("/call")).toBe(false);
    expect(hidden("/studio")).toBe(false);
  });
});
