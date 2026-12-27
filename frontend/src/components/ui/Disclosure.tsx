import { ChevronDown } from "lucide-react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type DisclosureProps = Omit<ComponentPropsWithRef<"details">, "className" | "open"> & {
  /** The line that is always visible and opens the rest. */
  summary: ReactNode;
  /** Short note at the end of that line, e.g. a count or a badge. */
  aside?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
};

/**
 * Text that opens in place, on the native `<details>`: it works without
 * scripts and the browser's page search can find what is inside. Put several
 * under each other for a list; give them the same `name` to keep one open.
 */
export function Disclosure({ summary, aside, defaultOpen, className, children, ...rest }: DisclosureProps) {
  return (
    <details {...rest} open={defaultOpen} className={cn("motion-disclosure group/disclosure border-b border-line", className)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-mark py-3 text-small font-semibold text-ink decoration-line-strong underline-offset-4 transition-colors hover:underline active:text-muted [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{summary}</span>
        {aside ? <span className="shrink-0 text-caption font-normal text-muted">{aside}</span> : null}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted transition-transform [details[open]>summary>&]:rotate-180"
        />
      </summary>
      <div className="pb-5 text-small text-muted">{children}</div>
    </details>
  );
}
