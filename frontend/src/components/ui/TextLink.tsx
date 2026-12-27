import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TextLinkProps = Omit<ComponentPropsWithRef<typeof Link>, "href" | "className" | "children"> & {
  href: string;
  children: ReactNode;
  /** Trailing arrow for "read more"-style links that stand on their own line. */
  arrow?: boolean;
  /** 44 px high, for a link that stands alone (lists, footers). `arrow` does this too. */
  standalone?: boolean;
  className?: string;
};

/** An internal link set in running text or on its own line. For other sites use `ExternalLink`. */
export function TextLink({ children, arrow = false, standalone = false, className, ...rest }: TextLinkProps) {
  return (
    <Link
      {...rest}
      className={cn(
        "group/link inline-flex items-center gap-1.5 rounded-mark font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink active:text-muted",
        (arrow || standalone) && "min-h-11",
        className,
      )}
    >
      <span>{children}</span>
      {arrow ? (
        <ArrowRight
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-hover/link:translate-x-0.5"
        />
      ) : null}
    </Link>
  );
}
