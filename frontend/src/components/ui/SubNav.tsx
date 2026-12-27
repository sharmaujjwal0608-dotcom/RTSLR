import Link from "next/link";
import type { ReactNode } from "react";
import { underlineFrame, underlineItemClass, underlineMark } from "./controlStyles";

export type SubNavItem = { href: string; label: ReactNode; icon?: ReactNode };

export type SubNavProps = {
  /** Name of the navigation, e.g. "Learn sections". */
  label: string;
  items: readonly SubNavItem[];
  /** `href` of the page that is open. Leave it out on a page that is not in the list. */
  current?: string;
  className?: string;
};

/**
 * Links between the pages of one section. Looks like underline `<Tabs>`, but
 * these are links: each item has its own address. Wraps to a second row when
 * the labels do not fit.
 */
export function SubNav({ label, items, current, className }: SubNavProps) {
  return (
    <nav aria-label={label} className={className}>
      <ul className={underlineFrame}>
        {items.map((item) => {
          const isCurrent = item.href === current;
          return (
            <li key={item.href} className="flex flex-auto">
              <Link href={item.href} aria-current={isCurrent ? "page" : undefined} className={underlineItemClass(isCurrent)}>
                {item.icon ? (
                  <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-4">
                    {item.icon}
                  </span>
                ) : null}
                {item.label}
                {isCurrent ? <span aria-hidden="true" className={underlineMark} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
