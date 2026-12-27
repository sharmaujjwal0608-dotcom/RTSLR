import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Container, type ContainerSize } from "./Container";
import { Eyebrow, Heading, Lead, type HeadingSize } from "./Typography";

export type PageHeaderVariant = "page" | "tool" | "document";

const spacings: Record<PageHeaderVariant, string> = {
  page: "pt-section-tight pb-8 md:pb-12",
  tool: "pt-6 pb-5 md:pt-8 md:pb-6",
  document: "pt-section-tight pb-8",
};

const containers: Record<PageHeaderVariant, ContainerSize> = {
  page: "page",
  tool: "wide",
  document: "narrow",
};

export type PageHeaderProps = {
  /** The h1 of the page. */
  title: ReactNode;
  lead?: ReactNode;
  /** Short line above the title. Leave it out when the title already says it. */
  eyebrow?: ReactNode;
  /** State of the page or feature beside the title: a `<Badge>` or `<StatusPill>`. */
  status?: ReactNode;
  /** Buttons. Beside the title on wide screens, under the lead on narrow ones. */
  actions?: ReactNode;
  /** A `<Breadcrumb>`, above everything. */
  breadcrumb?: ReactNode;
  /**
   * page: marketing and learning pages (default). tool: Studio and Call, low so
   * the camera stays in view. document: long text in a narrow column.
   */
  variant?: PageHeaderVariant;
  /** Overrides the size of the title that comes with the variant. */
  titleSize?: HeadingSize;
  /** Overrides the width that comes with the variant. Use the width of the content below. */
  container?: ContainerSize;
  /** Hairline under the header. */
  divider?: boolean;
  /** id of the h1, for `aria-labelledby` elsewhere. */
  titleId?: string;
  className?: string;
  /** What belongs to the whole page and follows the title, usually a `<SubNav>`. */
  children?: ReactNode;
};

/** The top of every page: one h1, always at the same height within a variant. */
export function PageHeader({
  title,
  lead,
  eyebrow,
  status,
  actions,
  breadcrumb,
  variant = "page",
  titleSize,
  container,
  divider = false,
  titleId,
  className,
  children,
}: PageHeaderProps) {
  const tool = variant === "tool";
  return (
    <header className={cn(spacings[variant], divider && "border-b border-line", className)}>
      <Container size={container ?? containers[variant]}>
        {breadcrumb ? <div className={tool ? "mb-2" : "mb-4"}>{breadcrumb}</div> : null}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className={cn("flex min-w-0 max-w-3xl flex-col", tool ? "gap-2" : "gap-4")}>
            {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <Heading as="h1" size={titleSize ?? (tool ? "h2" : "h1")} id={titleId} className="min-w-0 break-words">
                {title}
              </Heading>
              {status ? <div className="flex flex-wrap items-center gap-2">{status}</div> : null}
            </div>
            {lead ? tool ? <p className="max-w-[60ch] text-body text-muted">{lead}</p> : <Lead>{lead}</Lead> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
        </div>
        {children ? <div className={tool ? "mt-5" : "mt-8"}>{children}</div> : null}
      </Container>
    </header>
  );
}
