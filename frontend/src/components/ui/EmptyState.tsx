import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type EmptyStateProps = {
  /** What is not there yet, e.g. "No quiz taken yet". */
  title: ReactNode;
  /** How it fills up. */
  children?: ReactNode;
  /** The next step: usually one Button. */
  action?: ReactNode;
  icon?: ReactNode;
  /** Heading element, when the title belongs in the page outline. */
  titleAs?: "p" | "h2" | "h3" | "h4";
  /** Less space, for panels. */
  compact?: boolean;
  className?: string;
};

/** Stands where a list or table will be. Says what is missing and what to do, in one or two sentences. */
export function EmptyState({
  title,
  children,
  action,
  icon,
  titleAs: Title = "p",
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-start gap-3 border-y border-line", compact ? "py-5" : "py-8", className)}>
      {icon ? (
        <span aria-hidden="true" className="inline-flex text-muted [&>svg]:size-6">
          {icon}
        </span>
      ) : null}
      <div className="flex max-w-reading flex-col gap-1">
        <Title className={cn("text-ink", compact ? "text-small font-semibold" : "text-h4")}>{title}</Title>
        {children ? <div className="text-small text-muted">{children}</div> : null}
      </div>
      {action ? <div className="mt-1 flex flex-wrap gap-3">{action}</div> : null}
    </div>
  );
}
