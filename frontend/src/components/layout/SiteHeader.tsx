"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Button, Container } from "@/components/ui";
import { useMessages } from "@/i18n";
import { cn } from "@/lib/cn";
import { BrandMark } from "./BrandMark";
import { LanguageSwitch } from "./LanguageSwitch";
import { LocalisedTitle } from "./LocalisedTitle";
import { MORE_PAGES, NAV_ITEMS, STUDIO_HREF, isActiveRoute, layoutMessages } from "./navigation";
import { ThemeSwitch } from "./ThemeSwitch";
import "./siteHeader.css";

/* The menu, both languages and the button fit in one row from this width.
   Keep it in step with the `lg:` classes below. */
const DESKTOP_QUERY = "(min-width: 64rem)";
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const getDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;
const serverFalse = () => false;

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")).filter(
    (element) => element.getClientRects().length > 0,
  );
}

/* Current page: weight and an underline, no box. */
const currentMark = "font-semibold underline decoration-brand-ink decoration-2 underline-offset-8";

function HeaderView({ pathname }: { pathname: string | null }) {
  const t = useMessages(layoutMessages);
  const sheetId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const menuButtonId = useId();

  const isDesktop = useSyncExternalStore(subscribeDesktop, getDesktop, serverFalse);
  const inStudio = isActiveRoute(pathname, STUDIO_HREF);

  /* The sheet remembers the route it was opened on, so any route change
     (link, back/forward) closes it without an effect. */
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn !== null && openedOn === (pathname ?? "") && !isDesktop;

  const close = useCallback((returnFocus: boolean) => {
    setOpenedOn(null);
    if (returnFocus) document.getElementById(menuButtonId)?.focus();
  }, [menuButtonId]);

  useEffect(() => {
    if (!open) return;

    /* Scroll lock, and everything outside the header becomes inert. */
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const outside = [document.getElementById("main"), document.querySelector<HTMLElement>("[data-site-footer]")].filter(
      (element): element is HTMLElement => element !== null,
    );
    for (const element of outside) element.inert = true;

    /* Move focus into the sheet. */
    const sheet = sheetRef.current;
    if (sheet) focusableIn(sheet)[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key !== "Tab") return;
      const header = headerRef.current;
      if (!header) return;
      /* Trap: the header bar (wordmark, Close) and the sheet form one loop. */
      const items = focusableIn(header);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (!(current instanceof HTMLElement) || !header.contains(current)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && current === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      for (const element of outside) element.inert = false;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  return (
    /* A solid page ground and a hairline: the header reads the same above the
       teal first screen of Home as above a cream page. `site-header` is the
       name page transitions hold still (motion.css). */
    <header
      ref={headerRef}
      data-slim={inStudio ? "" : undefined}
      className="site-header sticky top-0 z-header border-b border-line bg-background"
    >
      <Container size="wide" className="flex h-header items-center gap-3 lg:gap-5">
        <Link
          href="/"
          aria-label={t.brandLabel}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-mark text-h3 font-bold text-ink"
        >
          <BrandMark className={inStudio ? "size-7" : "size-8"} />
          <span>RTSLR</span>
        </Link>

        <nav aria-label={t.primaryNav} className="hidden lg:block">
          <ul className="flex items-center xl:gap-2">
            {NAV_ITEMS.map((item) => {
              const active = isActiveRoute(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-mark px-2.5 text-small whitespace-nowrap text-ink underline-offset-8 transition-colors xl:px-3",
                      active ? currentMark : "font-medium hover:underline hover:decoration-line-strong",
                    )}
                  >
                    {t.nav[item.key]}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:gap-3">
          {/* Below `lg` these two are in the sheet. While the sheet is open
              this copy is hidden for the keyboard as well as for the eye. */}
          <div hidden={open} className="hidden items-center gap-1 lg:flex">
            <LanguageSwitch />
            <ThemeSwitch />
          </div>
          {inStudio ? null : (
            <Button href={STUDIO_HREF} variant="accent" className="max-sm:hidden">
              {t.openStudio}
            </Button>
          )}
          <Button
            id={menuButtonId}
            variant="ghost"
            className="-mr-3 px-3 whitespace-nowrap lg:hidden"
            leadingIcon={open ? <X /> : <Menu />}
            aria-expanded={open}
            aria-controls={sheetId}
            onClick={() => (open ? close(false) : setOpenedOn(pathname ?? ""))}
          >
            {open ? t.close : t.menu}
          </Button>
        </div>
      </Container>

      {/* Phone and tablet menu: a sheet over the whole page below the bar. */}
      <div
        ref={sheetRef}
        id={sheetId}
        hidden={!open}
        className="motion-sheet fixed inset-x-0 top-header bottom-0 z-header overflow-y-auto overscroll-contain bg-background lg:hidden"
      >
        <Container className="flex min-h-full flex-col gap-8 pt-4 pb-8">
          <nav aria-label={t.menuSheet} className="flex flex-col gap-6">
            <ul className="flex flex-col">
              {NAV_ITEMS.map((item) => {
                const active = isActiveRoute(pathname, item.href);
                return (
                  <li key={item.href} className="border-b border-line">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => close(false)}
                      className={cn("flex min-h-14 items-center py-3 text-h2 break-words text-ink", active && currentMark)}
                    >
                      {t.nav[item.key]}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <ul aria-label={t.morePages} className="flex flex-wrap gap-x-6">
              {MORE_PAGES.map((item) => {
                const active = isActiveRoute(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => close(false)}
                      className={cn(
                        "inline-flex min-h-11 items-center text-small text-ink",
                        active ? currentMark : "font-medium",
                      )}
                    >
                      {t.nav[item.key]}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="mt-auto flex items-center justify-between gap-4 border-t border-line pt-4">
            <LanguageSwitch />
            <ThemeSwitch />
          </div>
        </Container>
      </div>
    </header>
  );
}

function HeaderWithPathname() {
  const pathname = usePathname();
  return (
    <>
      <LocalisedTitle pathname={pathname} />
      <HeaderView pathname={pathname} />
    </>
  );
}

/**
 * Sticky site header: wordmark, the menu of five with the current page
 * marked, language and theme, and the "Open Studio" action (not in the
 * Studio itself, where the bar is lower). Below `lg` the menu, the footer
 * pages, language and theme are in a full-height sheet behind "Menu".
 *
 * `usePathname` can suspend on routes with unknown dynamic params (Next 16,
 * cacheComponents), so the route-aware header sits in a Suspense boundary
 * whose fallback is the same header without an active item.
 */
export function SiteHeader() {
  return (
    <Suspense fallback={<HeaderView pathname={null} />}>
      <HeaderWithPathname />
    </Suspense>
  );
}
