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
      className={cn("inline-flex shrink-0 items-center rounded-control border border-[#aac4b6] bg-[#f6faf7] p-0.5", className)}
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
              "relative grid size-11 shrink-0 place-items-center rounded-control text-small font-semibold transition-colors duration-200 ease-calm",
              active
                ? "bg-[#dceee4] text-[#174c40] after:absolute after:bottom-1.5 after:left-1/2 after:h-0.5 after:w-3 after:-translate-x-1/2 after:rounded-full after:bg-[#2b7a66]"
                : "text-[#325d50] hover:bg-[#edf6f1]",
            )}
          >
            {shortLabels[code] ?? label}
          </button>
        );
      })}
    </div>
  );
}
