import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

export type ExternalLinkProps = Omit<ComponentPropsWithoutRef<"a">, "target" | "rel" | "className"> & {
  href: string;
  /** Screen-reader suffix. Pass the Hindi string from your messages when localising. */
  newTabLabel?: string;
  className?: string;
};

/**
 * A link to another site. Always opens in a new tab with
 * rel="noopener noreferrer" and says so to screen readers.
 */
export function ExternalLink({
  href,
  newTabLabel = "opens in a new tab",
  className,
  children,
  ...rest
}: ExternalLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-baseline gap-1 rounded-mark font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink active:text-muted",
        className,
      )}
      {...rest}
    >
      <span>{children}</span>
      <span className="sr-only"> ({newTabLabel})</span>
    </a>
  );
}
