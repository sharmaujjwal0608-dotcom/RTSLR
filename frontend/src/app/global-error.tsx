"use client";

import { ErrorContent } from "@/components/layout/SystemPages";
import { I18nProvider } from "@/i18n";
import "./globals.css";
import "./dark.css";

/**
 * Shown when the root layout itself fails, so it brings its own document:
 * no header, no footer, the fonts of the device. Same words and the same one
 * next step as error.tsx.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col bg-background text-ink">
        <title>RTSLR</title>
        <I18nProvider>
          <main className="flex flex-1 flex-col">
            <ErrorContent error={error} retry={retry} />
          </main>
        </I18nProvider>
      </body>
    </html>
  );
}
