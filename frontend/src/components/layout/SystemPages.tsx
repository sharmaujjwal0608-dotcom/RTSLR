"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button, Container, Heading, Lead, TextLink } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import { cn } from "@/lib/cn";

const messages = defineMessages({
  en: {
    notFoundTitle: "Page not found",
    notFoundLead: "The address may have a typo, or the page has moved. Every page can be reached from the home page.",
    home: "Go to the home page",
    errorTitle: "This page could not be shown",
    errorLead:
      "Something went wrong while loading it. Your camera data is not affected: it never leaves your browser.",
    retry: "Try again",
    reference: "Error reference",
    loading: "Loading the page…",
  },
  hi: {
    notFoundTitle: "पेज नहीं मिला",
    notFoundLead: "हो सकता है पते में गलती हो या पेज हट गया हो। हर पेज होम पेज से मिल जाता है।",
    home: "होम पेज पर जाएँ",
    errorTitle: "यह पेज दिखाया नहीं जा सका",
    errorLead:
      "इसे लोड करते समय कुछ गड़बड़ हुई। आपके कैमरे के डेटा पर इसका कोई असर नहीं है: वह कभी आपके ब्राउज़र से बाहर नहीं जाता।",
    retry: "दोबारा कोशिश करें",
    reference: "त्रुटि संदर्भ",
    loading: "पेज लोड हो रहा है…",
  },
});

/* The pages outside the route list share one look: a short label, the
   heading, one or two sentences and one next step. They start at the same
   left edge as the logo and every other page; the text keeps a readable
   width. */
const frame = "flex flex-1 flex-col items-start justify-center gap-6 py-section [&>*]:max-w-narrow";

export function NotFoundContent() {
  const t = useMessages(messages);

  return (
    <Container className={frame}>
      <p className="font-mono text-small text-muted">404</p>
      <Heading size="h1">{t.notFoundTitle}</Heading>
      <Lead>{t.notFoundLead}</Lead>
      <Button href="/" size="lg" variant="accent" className="mt-2">
        {t.home}
      </Button>
    </Container>
  );
}

export function ErrorContent({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useMessages(messages);
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container className={frame}>
      <div role="alert" className="flex flex-col gap-6">
        <Heading size="h1">{t.errorTitle}</Heading>
        <Lead>{t.errorLead}</Lead>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button size="lg" variant="accent" leadingIcon={<RotateCw />} onClick={() => retry()}>
          {t.retry}
        </Button>
        <TextLink href="/" standalone>
          {t.home}
        </TextLink>
      </div>
      {digest ? (
        <p className="font-mono text-label text-muted">
          {t.reference}: {digest}
        </p>
      ) : null}
    </Container>
  );
}

/** As tall as the screen, so that the footer does not jump when the page replaces it. */
export function LoadingContent() {
  const t = useMessages(messages);
  return (
    <Container className={cn(frame, "min-h-svh")}>
      <p role="status" className="motion-enter text-small font-semibold text-muted">
        {t.loading}
      </p>
    </Container>
  );
}
