"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Heading } from "@/components/ui";
import { useMessages } from "@/i18n";
import { cn } from "@/lib/cn";
import { SECTION_IDS, commonMessages, sectionTitles, type SectionId } from "./sections";

/**
 * Where a link to `#id` lands. The page's scroll padding clears the site
 * header; under `lg` the margin also clears the sticky section bar.
 */
export const anchorClass = "scroll-mt-16 lg:scroll-mt-2";

/* The tint of a link's target is drawn on a pseudo-element that reaches past
   the text on both sides, so the text keeps its place on the page grid and
   never touches the edge of the tint. `isolate` keeps it behind the text only. */
const targetTint =
  "relative isolate outline-none target:before:absolute target:before:-inset-x-3 target:before:-z-10 target:before:rounded-field target:before:bg-background-secondary";

/** A record that a link can point to: focusable from script, tinted while it is the target. It has its own vertical padding. */
export const entryTargetClass = `${anchorClass} ${targetTint} target:before:inset-y-0`;

/** The same for a target without padding of its own, such as a heading. */
export const lineTargetClass = `${anchorClass} ${targetTint} target:before:-inset-y-2`;

/**
 * One section of the R&D document, closed until asked for (the first one
 * starts open). It is a native `<details>`, like `<Disclosure>`, so the page
 * search of the browser finds the text inside and the page works without
 * scripts. It does not animate its height: a section is thousands of pixels
 * tall, and a link to a place deep inside must land at once. `navigation.ts`
 * opens it for links and for printing.
 */
export function DocSection({
  id,
  intro,
  children,
}: {
  id: SectionId;
  /** Paragraph(s) under the heading, capped at reading width. */
  intro?: ReactNode;
  children: ReactNode;
}) {
  const titles = useMessages(sectionTitles);
  const headingId = `${id}-title`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      tabIndex={-1}
      data-doc-section=""
      className={cn(anchorClass, "border-b border-line outline-none")}
    >
      {/* The browser or a link may open it before React takes over. */}
      <details open={id === SECTION_IDS[0]} suppressHydrationWarning className="group/section">
        <summary className="group/summary flex cursor-pointer list-none items-center gap-4 rounded-mark py-5 [&::-webkit-details-marker]:hidden">
          <Heading id={headingId} size="h2" className="min-w-0 flex-1 break-words">
            {titles[id]}
          </Heading>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 text-muted transition-transform group-hover/summary:text-ink group-open/section:rotate-180"
          />
        </summary>
        <div className="pt-2 pb-14">
          {intro ? <div className="mb-10 flex max-w-reading flex-col gap-4 text-body text-muted">{intro}</div> : null}
          {children}
        </div>
      </details>
    </section>
  );
}

/** Sub-heading inside a section. With an `id` it is a place the search can link to. */
export function SubHeading({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <Heading
      as="h3"
      size="h3"
      id={id}
      tabIndex={id ? -1 : undefined}
      className={cn("break-words", id && `${anchorClass} outline-none`, className)}
    >
      {children}
    </Heading>
  );
}

/**
 * A link to a place on this page. A plain `<a>` on purpose: the browser
 * changes the address and `navigation.ts` opens the section around the place.
 */
export function HashLink({
  id,
  mono = false,
  className,
  children,
}: {
  id: string;
  /** For a record id shown as the link text. */
  mono?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={`#${id}`}
      className={cn(
        "rounded-mark text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink",
        mono
          ? "inline-flex min-h-8 items-center font-mono text-label break-all pointer-coarse:min-h-11"
          : "font-semibold",
        className,
      )}
    >
      {children}
    </a>
  );
}

/** Shared table styling: hairline rows, top-aligned cells, sentence-case headers. */
export const tableClass = "w-full border-collapse text-left text-small";
export const captionClass = "border-b border-line px-4 py-3 text-left text-caption text-muted";
export const thClass = "border-b border-line-strong px-4 py-3 align-bottom text-caption font-semibold text-ink";
export const tdClass = "border-b border-line px-4 py-3 align-top text-ink";
export const rowHeadClass = "border-b border-line px-4 py-3 align-top text-left font-semibold text-ink";

/** Verified / unverified, as words plus an icon dot (never colour alone). */
export function VerifiedBadge({ verified }: { verified: boolean }) {
  const common = useMessages(commonMessages);
  return <Badge tone={verified ? "success" : "warning"}>{verified ? common.verified : common.unverified}</Badge>;
}

/** Mono id that links to an entry in the reference list on the same page. */
export function ReferenceLink({ id }: { id: string }) {
  return (
    <HashLink id={id} mono>
      {id}
    </HashLink>
  );
}

/** A label/value pair inside a `<dl>`. */
export function Fact({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <dt className="text-caption font-semibold text-muted">{label}</dt>
      <dd className="text-small break-words text-ink">{children}</dd>
    </div>
  );
}

/** Machine identifiers: paths, ids, versions. */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-mono text-label break-all text-ink", className)}>{children}</span>;
}
