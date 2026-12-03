"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/ui";
import { useMessages } from "@/i18n";
import { NAV_ITEMS, SIMULATOR_DEMO_HREF, STUDIO_HREF, layoutMessages } from "./navigation";
import { BrandMark } from "./BrandMark";
import { DeleteLocalData } from "./DeleteLocalData";

const linkClass =
  "inline-flex min-h-11 items-center text-small font-semibold text-ink underline decoration-transparent underline-offset-4 transition-colors duration-200 ease-calm hover:decoration-[#90cbbb]";

/**
 * Site footer: navigation, an honest capability statement and the privacy
 * line. It links only to routes that exist and carries no invented contact
 * details.
 */
export function SiteFooter() {
  const t = useMessages(layoutMessages);

  return (
    <footer data-site-footer="" data-tone="ink" className="border-t border-[#527972] bg-[#123a33]">
      <Container className="grid gap-7 py-10 md:grid-cols-2 md:gap-x-9 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.1fr)_minmax(0,1.55fr)] lg:gap-x-12 lg:py-12">
        <div className="flex flex-col items-start gap-3">
          <Link href="/" aria-label={t.brandLabel} className="inline-flex w-fit items-center gap-3 rounded-field text-ink">
            <BrandMark className="size-12 ring-1 ring-[#6e9c90]" />
            <span className="text-h2 font-extrabold tracking-[-0.06em]">RTSLR</span>
          </Link>
          <p className="max-w-[32ch] text-small text-[#c3dfd6]">{t.footerTagline}</p>
        </div>

        <nav aria-label={t.footerNav} className="border-t border-[#527972] pt-4 md:border-0 md:pt-0">
          <h2 className="mb-2 text-small font-bold text-[#b9e4d4]">{t.footerExplore}</h2>
          <ul className="grid grid-cols-2 gap-x-4">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={linkClass}>
                  {t.nav[item.key]}
                </Link>
              </li>
            ))}
            <li>
              <Link href={STUDIO_HREF} className={linkClass}>
                {t.footerStudio}
              </Link>
            </li>
            <li><Link href={SIMULATOR_DEMO_HREF} className={linkClass}>{t.footerSimulator}</Link></li>
          </ul>
        </nav>

        <div className="flex flex-col gap-4 md:col-span-2 lg:col-span-1">
          <div className="flex flex-col gap-2">
            <h2 className="text-small font-bold text-[#b9e4d4]">{t.capabilityTitle}</h2>
            <p className="max-w-[55ch] text-small text-[#cfe6de]">{t.capability}</p>
          </div>
          <div id="local-data" className="scroll-mt-[calc(var(--header-height)+1rem)] rounded-card border border-[#527972] bg-[#1b463d] px-4 pb-1 pt-3">
            <div className="flex items-start gap-3">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#b9e4d4]" />
              <div>
                <h2 className="text-small font-bold text-[#b9e4d4]">{t.privacyTitle}</h2>
                <p className="mt-1 text-small text-[#cfe6de]">{t.privacy}</p>
                <DeleteLocalData />
              </div>
            </div>
          </div>
        </div>
      </Container>
    </footer>
  );
}
