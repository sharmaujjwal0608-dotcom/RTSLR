import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type BreadcrumbItem = {
  label: ReactNode;
  /** Leave it out for the current page (the last item). */
  href?: string;
};

export type BreadcrumbProps = {
  /** Name of the navigation, e.g. "You are here". */
  label: string;
  /** From the top of the site down to the current page. */
  items: readonly BreadcrumbItem[];
  className?: string;
};

/** The way back up, for pages more than one level deep. Goes in the `breadcrumb` slot of `<PageHeader>`. */
export function Breadcrumb({ label, items, className }: BreadcrumbProps) {
  return (
    <nav aria-label={label} className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 text-small">
        {items.map((item, index) => (
          <li key={item.href ?? index} className="inline-flex min-w-0 items-center gap-2">
            {index > 0 ? <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" /> : null}
            {item.href ? (
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-mark text-muted underline decoration-transparent underline-offset-4 transition-colors hover:text-ink hover:decoration-ink active:text-ink"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current={index === items.length - 1 ? "page" : undefined} className="min-w-0 font-semibold break-words text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
