"use client";

import Link from "next/link";
import { Container } from "@/components/ui";
import { useMessages } from "@/i18n";
import { BrandMark } from "./BrandMark";
import { DeleteLocalData } from "./DeleteLocalData";
import { FOOTER_GROUPS, layoutMessages } from "./navigation";

const linkClass =
  "inline-flex min-h-11 items-center text-small font-semibold text-ink underline decoration-transparent underline-offset-4 transition-colors hover:decoration-ink";

/**
 * Site footer, the one teal band besides a page's stage: what RTSLR can do
 * today in one statement, then every page in three groups. It links only to
 * routes that exist and carries no invented contact details.
 */
export function SiteFooter() {
  const t = useMessages(layoutMessages);

  return (
    <footer data-site-footer="" data-tone="brand" className="bg-background text-ink">
      <Container className="grid gap-x-gutter gap-y-10 py-section-tight lg:grid-cols-12">
        <div className="flex flex-col items-start gap-4 lg:col-span-5">
          <Link
            href="/"
            aria-label={t.brandLabel}
            className="inline-flex min-h-11 items-center gap-2 rounded-mark text-h3 font-bold text-ink"
          >
            <BrandMark className="size-8" />
            <span>RTSLR</span>
          </Link>
          <p className="max-w-[52ch] text-small text-muted">{t.capability}</p>
        </div>

        <nav aria-label={t.footerNav} className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:col-span-7">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.key}>
              <h2 className="text-small text-muted">{t.footerGroups[group.key]}</h2>
              <ul className="mt-1 flex flex-col">
                {group.links.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      {t.nav[item.key]}
                    </Link>
                  </li>
                ))}
                {group.key === "project" ? (
                  /* Other pages link here as #local-data. */
                  <li id="local-data">
                    <DeleteLocalData />
                  </li>
                ) : null}
              </ul>
            </div>
          ))}
        </nav>
      </Container>
    </footer>
  );
}
