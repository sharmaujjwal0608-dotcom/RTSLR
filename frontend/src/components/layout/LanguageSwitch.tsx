"use client";

import { LOCALES, useI18n, useMessages } from "@/i18n";
import { cn } from "@/lib/cn";
import { layoutMessages } from "./navigation";

const shortLabels: Record<string, string> = { en: "EN" };

/**
 * English / हिन्दी interface switch. Two toggle buttons in a group: the
 * pressed one is the current language.
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();
  const t = useMessages(layoutMessages);

  return (
    <div
      role="group"
      aria-label={t.language}
      className={cn("inline-flex shrink-0 items-center gap-0.5 rounded-control border border-line p-0.5", className)}
    >
      {LOCALES.map(({ code, label }) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={active}
            aria-label={code === "en" ? "EN English" : label}
            title={label}
            onClick={() => setLocale(code)}
            className={cn(
              "grid h-9 min-w-10 shrink-0 place-items-center rounded-mark px-2 text-small transition-colors pointer-coarse:h-11 pointer-coarse:min-w-11",
              active ? "bg-brand-soft font-semibold text-brand-ink" : "font-medium text-muted hover:text-ink",
            )}
          >
            {shortLabels[code] ?? label}
          </button>
        );
      })}
    </div>
  );
}
